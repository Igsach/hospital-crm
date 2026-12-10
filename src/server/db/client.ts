import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { Pool, type PoolConfig } from "pg";
import { INITIAL_SCHEMA_SQL } from "./initialSchemaSql";

export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
}

export interface DbClient {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<QueryResult<T>>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
}

export interface DbRuntimeInfo {
  mode: "external-postgres" | "local-pglite" | "temp-serverless-pglite" | "memory-pglite";
  persistent: boolean;
  label: string;
}

const globalForDb = globalThis as unknown as {
  __hospitalosPg?: PGlite;
  __hospitalosPool?: Pool;
  __hospitalosInitPromise?: Promise<void>;
  __hospitalosDbInfo?: DbRuntimeInfo;
};

function isExternalPostgresEnabled(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.USE_EXTERNAL_PG !== "false");
}

function buildPgPoolConfig(rawUrl: string): PoolConfig {
  const isLocal = rawUrl.includes("localhost") || rawUrl.includes("127.0.0.1");
  let sanitizedUrl = rawUrl.trim();
  try {
    const parsed = new URL(sanitizedUrl);
    // Avoid pg-connection-string overriding explicit ssl.rejectUnauthorized=false on Supabase/Neon poolers
    if (!isLocal && parsed.searchParams.has("sslmode")) {
      parsed.searchParams.delete("sslmode");
      sanitizedUrl = parsed.toString();
    }
  } catch {
    // keep raw string if URL parsing fails
  }

  return {
    connectionString: sanitizedUrl,
    max: 5,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  };
}

function resolveWritableDataDir(): { dir: string | null; isServerless: boolean } {
  const isServerless = Boolean(
    process.env.VERCEL ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.NETLIFY
  );
  const candidates = isServerless
    ? [path.join(os.tmpdir(), "hospitalos-pg")]
    : [path.join(process.cwd(), ".data", "hospitalos-pg"), path.join(os.tmpdir(), "hospitalos-pg")];

  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const probe = path.join(dir, ".write-probe");
      fs.writeFileSync(probe, "ok");
      fs.unlinkSync(probe);
      return { dir, isServerless };
    } catch {
      // Read-only or inaccessible directory; try next candidate
    }
  }
  return { dir: null, isServerless };
}

export function getDbRuntimeInfo(): DbRuntimeInfo {
  if (globalForDb.__hospitalosDbInfo) return globalForDb.__hospitalosDbInfo;
  if (isExternalPostgresEnabled()) {
    return {
      mode: "external-postgres",
      persistent: true,
      label: "Connected to External PostgreSQL (Persistent)",
    };
  }
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY);
  return {
    mode: isServerless ? "temp-serverless-pglite" : "local-pglite",
    persistent: !isServerless,
    label: isServerless
      ? "Temporary Serverless Storage (/tmp) — Add DATABASE_URL for Supabase persistence"
      : "Local Persistent PostgreSQL (.data/hospitalos-pg)",
  };
}

async function getRawClient(): Promise<{ kind: "pglite"; client: PGlite } | { kind: "pool"; client: Pool }> {
  if (isExternalPostgresEnabled()) {
    if (!globalForDb.__hospitalosPool) {
      globalForDb.__hospitalosPool = new Pool(buildPgPoolConfig(process.env.DATABASE_URL!));
      globalForDb.__hospitalosDbInfo = {
        mode: "external-postgres",
        persistent: true,
        label: "Connected to External PostgreSQL (Persistent)",
      };
    }
    return { kind: "pool", client: globalForDb.__hospitalosPool };
  }

  if (!globalForDb.__hospitalosPg) {
    const { dir, isServerless } = resolveWritableDataDir();
    globalForDb.__hospitalosPg = dir ? new PGlite(dir) : new PGlite();
    await globalForDb.__hospitalosPg.waitReady;
    globalForDb.__hospitalosDbInfo = !dir
      ? {
          mode: "memory-pglite",
          persistent: false,
          label: "In-Memory Temporary Storage — Add DATABASE_URL for Supabase persistence",
        }
      : isServerless
      ? {
          mode: "temp-serverless-pglite",
          persistent: false,
          label: "Temporary Serverless Storage (/tmp) — Add DATABASE_URL for Supabase persistence",
        }
      : {
          mode: "local-pglite",
          persistent: true,
          label: "Local Persistent PostgreSQL (.data/hospitalos-pg)",
        };
  }
  return { kind: "pglite", client: globalForDb.__hospitalosPg };
}

function makeWrapper(raw: { kind: "pglite"; client: PGlite } | { kind: "pool"; client: Pool }): DbClient {
  return {
    async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
      if (raw.kind === "pglite") {
        const res = await raw.client.query<T>(sql, params);
        return {
          rows: res.rows ?? [],
          rowCount: res.affectedRows ?? res.rows?.length ?? 0,
        };
      }
      const res = await raw.client.query(sql, params);
      return {
        rows: (res.rows ?? []) as T[],
        rowCount: res.rowCount ?? res.rows?.length ?? 0,
      };
    },
    async exec(sql: string): Promise<void> {
      if (raw.kind === "pglite") {
        await raw.client.exec(sql);
      } else {
        await raw.client.query(sql);
      }
    },
    async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
      if (raw.kind === "pglite") {
        return raw.client.transaction(async (pgTx) => {
          const txClient: DbClient = {
            async query<R = Record<string, unknown>>(sql: string, params: unknown[] = []) {
              const res = await pgTx.query(sql, params);
              return {
                rows: (res.rows ?? []) as R[],
                rowCount: res.affectedRows ?? res.rows?.length ?? 0,
              };
            },
            async exec(sql: string) {
              await pgTx.exec(sql);
            },
            async transaction<U>(inner: (t: DbClient) => Promise<U>) {
              return inner(txClient);
            },
          };
          return fn(txClient);
        });
      }
      const client = await raw.client.connect();
      try {
        await client.query("BEGIN");
        const txClient: DbClient = {
          async query<R = Record<string, unknown>>(sql: string, params: unknown[] = []) {
            const res = await client.query(sql, params);
            return { rows: res.rows as R[], rowCount: res.rowCount ?? res.rows.length };
          },
          async exec(sql: string) {
            await client.query(sql);
          },
          async transaction<U>(inner: (t: DbClient) => Promise<U>) {
            return inner(txClient);
          },
        };
        const out = await fn(txClient);
        await client.query("COMMIT");
        return out;
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

export async function getDb(): Promise<DbClient> {
  const raw = await getRawClient();
  const db = makeWrapper(raw);
  if (!globalForDb.__hospitalosInitPromise) {
    globalForDb.__hospitalosInitPromise = (async () => {
      const tblCheck = await db.query<{ tbl: string | null }>(
        "SELECT to_regclass('public.hospitals')::text AS tbl"
      );

      if (!tblCheck.rows[0]?.tbl) {
        const schemaPath = path.join(process.cwd(), "db", "migrations", "001_initial_schema.sql");
        const sql = fs.existsSync(schemaPath)
          ? fs.readFileSync(schemaPath, "utf8")
          : INITIAL_SCHEMA_SQL;
        await db.exec(sql);
      }

      const existing = await db.query<{ count: string }>("SELECT COUNT(*)::text AS count FROM hospitals");
      if (Number(existing.rows[0]?.count ?? 0) === 0) {
        try {
          const { seedDatabase } = await import("./seed");
          await seedDatabase(db);
        } catch (seedErr: unknown) {
          // Handle concurrent cold-start seeding gracefully if another lambda seeded simultaneously
          const code = typeof seedErr === "object" && seedErr !== null && "code" in seedErr ? String((seedErr as { code: unknown }).code) : "";
          const checkAfter = await db.query<{ count: string }>("SELECT COUNT(*)::text AS count FROM hospitals");
          if (code === "23505" && Number(checkAfter.rows[0]?.count ?? 0) > 0) {
            return;
          }
          throw seedErr;
        }
      }
    })().catch((err) => {
      globalForDb.__hospitalosInitPromise = undefined;
      throw err;
    });
  }
  await globalForDb.__hospitalosInitPromise;
  return db;
}
