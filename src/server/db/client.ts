import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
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

const globalForDb = globalThis as unknown as {
  __hospitalosPg?: PGlite;
  __hospitalosPool?: Pool;
  __hospitalosInitPromise?: Promise<void>;
};

function resolveWritableDataDir(): string | null {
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
      return dir;
    } catch {
      // Read-only or inaccessible directory; try next candidate
    }
  }
  return null;
}

async function getRawClient(): Promise<{ kind: "pglite"; client: PGlite } | { kind: "pool"; client: Pool }> {
  if (process.env.DATABASE_URL && process.env.USE_EXTERNAL_PG !== "false") {
    if (!globalForDb.__hospitalosPool) {
      const isLocal =
        process.env.DATABASE_URL.includes("localhost") ||
        process.env.DATABASE_URL.includes("127.0.0.1");
      globalForDb.__hospitalosPool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: isLocal ? undefined : { rejectUnauthorized: false },
      });
    }
    return { kind: "pool", client: globalForDb.__hospitalosPool };
  }

  if (!globalForDb.__hospitalosPg) {
    const dataDir = resolveWritableDataDir();
    globalForDb.__hospitalosPg = dataDir ? new PGlite(dataDir) : new PGlite();
    await globalForDb.__hospitalosPg.waitReady;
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
      const schemaPath = path.join(process.cwd(), "db", "migrations", "001_initial_schema.sql");
      const sql = fs.existsSync(schemaPath)
        ? fs.readFileSync(schemaPath, "utf8")
        : INITIAL_SCHEMA_SQL;
      await db.exec(sql);
      const existing = await db.query<{ count: string }>("SELECT COUNT(*)::text AS count FROM hospitals");
      if (Number(existing.rows[0]?.count ?? 0) === 0) {
        const { seedDatabase } = await import("./seed");
        await seedDatabase(db);
      }
    })().catch((err) => {
      globalForDb.__hospitalosInitPromise = undefined;
      throw err;
    });
  }
  await globalForDb.__hospitalosInitPromise;
  return db;
}
