/**
 * One LLM wrapper for the whole app (server-side only).
 * - Gemini, OpenRouter and Groq all speak the OpenAI API, so one SDK covers them.
 * - Each provider can have several API keys (comma-separated *_API_KEYS, or the
 *   singular *_API_KEY). A key that hits 429/401/403/quota is rotated out for a while.
 * - Tries providers/models in order; hard cap on requests per call chain (default 4)
 *   so one user message can never burn the whole quota.
 * - structured() gives you validated JSON via zod, with one automatic repair retry
 *   (the retry shares the same request budget).
 * - Optional in-memory cache so repeated demo inputs never burn quota.
 */
import OpenAI from "openai";
import type { ZodType } from "zod";

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};
export type ChatOptions = {
  json?: boolean;
  temperature?: number;
  maxTokens?: number;
  cache?: boolean;
  timeoutMs?: number;
  /** Shared request budget; decremented per upstream request. Created if absent. */
  budget?: { remaining: number };
};
export type ChatResult = {
  text: string;
  provider: string;
  model: string;
  cached?: boolean;
};

type Provider = {
  name: string;
  baseURL: string;
  apiKeys: string[];
  models: string[];
  /** First key (kept for callers that only check "is it configured"). */
  apiKey?: string;
};

const list = (v: string | undefined, fallback: string[]) => {
  const items = (v ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length ? items : fallback;
};

/** Plural list first, then the singular name; de-duplicated. */
function keysFor(prefix: string): string[] {
  const out = [
    ...list(process.env[`${prefix}_API_KEYS`], []),
    ...list(process.env[`${prefix}_API_KEY`], []),
  ];
  return [...new Set(out)];
}

export const MAX_REQUESTS_PER_CALL = Math.max(
  1,
  Number(process.env.LLM_MAX_REQUESTS) || 4,
);

export function getProviders(): Provider[] {
  const mk = (
    name: string,
    baseURL: string,
    prefix: string,
    defaults: string[],
  ): Provider => {
    const apiKeys = keysFor(prefix);
    return {
      name,
      baseURL,
      apiKeys,
      apiKey: apiKeys[0],
      models: list(process.env[`${prefix}_MODELS`], defaults),
    };
  };
  const all: Record<string, Provider> = {
    gemini: mk(
      "gemini",
      "https://generativelanguage.googleapis.com/v1beta/openai/",
      "GEMINI",
      ["gemini-2.5-flash"],
    ),
    openrouter: mk("openrouter", "https://openrouter.ai/api/v1", "OPENROUTER", [
      "meta-llama/llama-3.3-70b-instruct:free",
    ]),
    groq: mk("groq", "https://api.groq.com/openai/v1", "GROQ", [
      "llama-3.3-70b-versatile",
    ]),
  };
  return list(process.env.LLM_PROVIDER_ORDER, ["openrouter", "gemini"])
    .map((n) => all[n])
    .filter((p): p is Provider => !!p && p.apiKeys.length > 0);
}

/** For /api/health: provider names, key counts and models. Never returns key values. */
export function getProviderSummary() {
  return getProviders().map((p) => ({
    name: p.name,
    keys: p.apiKeys.length,
    models: p.models,
  }));
}

const cache = new Map<string, ChatResult>();
/** key -> epoch ms until which the key is skipped (rate limited / invalid). */
const cooldown = new Map<string, number>();
const COOLDOWN_MS = 60_000;
const rotation = new Map<string, number>();

function keyId(p: Provider, key: string) {
  return `${p.name}:${key.slice(-6)}:${key.length}`;
}

/** Errors that mean "this key is exhausted or bad": rotate to the next key. */
function isKeyError(e: unknown): boolean {
  const status = (e as { status?: number })?.status;
  if (status === 429 || status === 401 || status === 403) return true;
  const msg = e instanceof Error ? e.message : String(e);
  return /quota|rate.?limit|resource.?exhausted|too many requests|invalid api key|api key not valid/i.test(
    msg,
  );
}

const clients = new Map<string, OpenAI>();

function getClient(baseURL: string, apiKey: string, timeoutMs: number): OpenAI {
  const key = `${baseURL}|${apiKey}|${timeoutMs}`;
  let client = clients.get(key);
  if (!client) {
    client = new OpenAI({
      apiKey,
      baseURL,
      maxRetries: 0,
      timeout: timeoutMs,
    });
    clients.set(key, client);
  }
  return client;
}

async function callOne(
  p: Provider,
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  o: ChatOptions,
): Promise<string> {
  const client = getClient(p.baseURL, apiKey, o.timeoutMs ?? 30_000);
  const base = {
    model,
    messages,
    temperature: o.temperature ?? 0.4,
    max_tokens: o.maxTokens ?? 1500,
  };
  const res = await client.chat.completions.create(
    o.json
      ? { ...base, response_format: { type: "json_object" as const } }
      : base,
  );
  return res.choices[0]?.message?.content ?? "";
}

export async function chat(
  messages: ChatMessage[],
  o: ChatOptions = {},
): Promise<ChatResult> {
  const key = o.cache ? JSON.stringify([messages, o.json, o.temperature]) : "";
  if (key && cache.has(key)) return { ...cache.get(key)!, cached: true };

  const providers = getProviders();
  if (!providers.length) {
    throw new Error(
      "No LLM API key found. Copy .env.example to .env.local and add a key.",
    );
  }
  const budget = o.budget ?? { remaining: MAX_REQUESTS_PER_CALL };
  // Share the budget fairly: with several providers each gets at most half (min 1).
  const perProvider = Math.max(
    providers.length > 1 ? 2 : budget.remaining,
    1,
  );

  const errors: string[] = [];
  for (const p of providers) {
    let keyIdx = rotation.get(p.name) ?? 0;
    let modelIdx = 0;
    let tried = 0;
    while (tried < perProvider && budget.remaining > 0) {
      // pick a key that is not cooling down (fall back to any key)
      const now = Date.now();
      let apiKey: string | undefined;
      for (let i = 0; i < p.apiKeys.length; i++) {
        const k = p.apiKeys[(keyIdx + i) % p.apiKeys.length];
        if ((cooldown.get(keyId(p, k)) ?? 0) <= now) {
          apiKey = k;
          keyIdx = (keyIdx + i) % p.apiKeys.length;
          break;
        }
      }
      if (!apiKey) {
        errors.push(`${p.name}: all keys cooling down`);
        break;
      }
      const model = p.models[modelIdx % p.models.length];
      budget.remaining--;
      tried++;
      try {
        const text = await callOne(p, apiKey, model, messages, o);
        if (!text.trim()) throw new Error("empty response");
        rotation.set(p.name, keyIdx);
        const result = { text, provider: p.name, model };
        if (key) cache.set(key, result);
        return result;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        errors.push(`${p.name}/${model}: ${msg.slice(0, 200)}`);
        if (isKeyError(e)) {
          cooldown.set(keyId(p, apiKey), Date.now() + COOLDOWN_MS);
          keyIdx = (keyIdx + 1) % p.apiKeys.length;
          // with a single key there is nothing to rotate to: next provider
          if (p.apiKeys.length === 1) break;
        } else {
          modelIdx++;
        }
      }
    }
    if (budget.remaining <= 0) break;
  }
  throw new Error("All LLM providers failed:\n" + errors.join("\n"));
}

/** Pull a JSON object out of a model reply (handles ```json fences and chatter). */
export function extractJson(text: string): unknown {
  const t = text.replace(/```json|```/g, "").trim();
  try {
    return JSON.parse(t);
  } catch {
    const s = t.indexOf("{");
    const e = t.lastIndexOf("}");
    if (s >= 0 && e > s) return JSON.parse(t.slice(s, e + 1));
    throw new Error("No JSON found in model reply");
  }
}

/** Ask for JSON that matches a zod schema, returning provider/model metadata. Retries once with the validation error. */
export async function structuredWithMeta<T>(
  schema: ZodType<T>,
  messages: ChatMessage[],
  o: Omit<ChatOptions, "json"> = {},
): Promise<{ data: T & {}; provider: string; model: string; cached?: boolean }> {
  let msgs = messages;
  let lastErr = "";
  const budget = o.budget ?? { remaining: MAX_REQUESTS_PER_CALL };
  for (let attempt = 0; attempt < 2; attempt++) {
    if (budget.remaining <= 0) break;
    const r = await chat(msgs, { ...o, json: true, budget });
    try {
      const parsed = schema.safeParse(extractJson(r.text));
      if (parsed.success) {
        return {
          data: parsed.data as T & {},
          provider: r.provider,
          model: r.model,
          cached: r.cached,
        };
      }
      lastErr = parsed.error.message;
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
    }
    msgs = [
      ...messages,
      { role: "assistant", content: r.text },
      {
        role: "user",
        content: `That was invalid: ${lastErr}\nReturn ONLY corrected JSON that matches the schema.`,
      },
    ];
  }
  throw new Error("Model did not return valid JSON: " + lastErr);
}

/** Ask for JSON that matches a zod schema. Retries once with the validation error. */
export async function structured<T>(
  schema: ZodType<T>,
  messages: ChatMessage[],
  o: Omit<ChatOptions, "json"> = {},
): Promise<T & {}> {
  const res = await structuredWithMeta(schema, messages, o);
  return res.data;
}
