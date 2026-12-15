import "server-only";
import { Pool, types, type PoolClient, type QueryResultRow } from "pg";

// Keep DATE as 'YYYY-MM-DD' strings (no timezone shifting) and numbers as numbers.
types.setTypeParser(1082, (v) => v);
types.setTypeParser(1700, (v) => parseFloat(v));
types.setTypeParser(20, (v) => parseInt(v, 10));

const g = globalThis as unknown as {
  __pgPool?: Pool;
  __pgPoolKey?: string;
  __pgDbConfigKey?: string;
  __pgDbConfig?: { connectionString: string; useSsl: boolean };
};

/** Single database: DATABASE_URL (+ DATABASE_SSL=true for TLS). No fallback databases. */
function resolveDbConfig(): { connectionString: string; useSsl: boolean } {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local");
  }
  const cacheKey = `${raw}|${process.env.DATABASE_SSL ?? ""}`;
  if (g.__pgDbConfig && g.__pgDbConfigKey === cacheKey) {
    return g.__pgDbConfig;
  }
  const url = new URL(raw);
  const sslParam = url.searchParams.get("sslmode");
  url.searchParams.delete("sslmode");
  const useSsl =
    process.env.DATABASE_SSL === "true" ||
    sslParam === "require" ||
    sslParam === "verify-full";
  const cfg = { connectionString: url.toString(), useSsl };
  g.__pgDbConfig = cfg;
  g.__pgDbConfigKey = cacheKey;
  return cfg;
}

function resolvePoolMax(): number {
  const envMax = Number(process.env.DATABASE_POOL_MAX);
  if (Number.isInteger(envMax) && envMax > 0) return envMax;
  return process.env.VERCEL === "1" ? 3 : 10;
}

function createPool(): Pool {
  const { connectionString, useSsl } = resolveDbConfig();
  return new Pool({
    connectionString,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    max: resolvePoolMax(),
    options: process.env.DATABASE_SCHEMA ? `-c search_path=${process.env.DATABASE_SCHEMA}` : undefined,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 5_000,
  });
}

// Cache survives dev hot reloads; rebuild it if the DB config changed.
export const pool = () => {
  const { connectionString, useSsl } = resolveDbConfig();
  const key = `${connectionString}|${useSsl}|${resolvePoolMax()}|${process.env.DATABASE_SCHEMA ?? ""}`;
  if (!g.__pgPool || g.__pgPoolKey !== key) {
    void g.__pgPool?.end().catch(() => {});
    g.__pgPool = createPool();
    g.__pgPoolKey = key;
  }
  return g.__pgPool;
};

export async function query<T extends QueryResultRow>(
  text: string,
  params: unknown[] = [],
) {
  return (await pool().query<T>(text, params)).rows;
}

/** Run several statements atomically. Rolls back if the callback throws. */
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

