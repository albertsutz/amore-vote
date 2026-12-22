import { Pool, type QueryResultRow } from 'pg';
import { SCHEMA_SQL } from './schema.mjs';

declare global {
  // eslint-disable-next-line no-var
  var __amorePool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __amoreSchema: Promise<void> | undefined;
}

export function getDatabaseUrl(): string {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_URL_NON_POOLING;
  if (!url) {
    throw new Error('Missing DATABASE_URL (or POSTGRES_URL) environment variable.');
  }
  return url;
}

export function getPool(): Pool {
  if (!global.__amorePool) {
    global.__amorePool = new Pool({
      connectionString: getDatabaseUrl(),
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    });
  }
  return global.__amorePool;
}

export async function ensureSchema(): Promise<void> {
  if (!global.__amoreSchema) {
    global.__amoreSchema = (async () => {
      const client = await getPool().connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(918273645)');
        await client.query(SCHEMA_SQL);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    })().catch((err) => {
      global.__amoreSchema = undefined;
      throw err;
    });
  }
  await global.__amoreSchema;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<T[]> {
  await ensureSchema();
  const result = await getPool().query<T>(text, params);
  return result.rows;
}
