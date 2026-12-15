import { publicRoute } from "@/server/http";
import { query } from "@/server/db";
import { getProviderSummary } from "@/lib/llm";

export const dynamic = "force-dynamic";

/** Open /api/health to check the database and which AI providers are configured (no key values). */
export const GET = publicRoute({}, async () => {
  let db = "ok";
  try {
    await query("SELECT 1");
  } catch {
    db = "error";
  }
  const providers = getProviderSummary();
  return {
    db,
    aiProviders: providers.map((p) => p.name),
    providers: providers.map((p) => ({
      name: p.name,
      keys: p.keys,
      models: p.models.length,
    })),
  };
});
