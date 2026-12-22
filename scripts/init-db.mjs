import { Pool } from 'pg';
import { SCHEMA_SQL } from '../lib/schema.mjs';

const url =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_URL_NON_POOLING;

if (!url) {
  console.error('Missing DATABASE_URL (or POSTGRES_URL). Set it in .env.local or the environment.');
  process.exit(1);
}

const pool = new Pool({ connectionString: url });
const client = await pool.connect();
try {
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(918273645)');
  await client.query(SCHEMA_SQL);
  await client.query('COMMIT');
  console.log('Database schema is ready.');
} catch (err) {
  await client.query('ROLLBACK').catch(() => {});
  console.error(err);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
