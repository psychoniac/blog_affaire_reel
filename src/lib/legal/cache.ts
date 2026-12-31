import { Pool } from "pg";

const connectionString =
  import.meta.env.DATABASE_URL ?? process.env.DATABASE_URL;

// Pool singleton pour éviter de multiplier les connexions en dev (HMR) / SSR
const globalForPg = globalThis as unknown as { __pgCachePool?: Pool };

const pool =
  globalForPg.__pgCachePool ??
  (connectionString
    ? new Pool({
        connectionString,
        max: 5,
        idleTimeoutMillis: 30_000,
      })
    : null);

if (pool && process.env.NODE_ENV !== "production") {
  globalForPg.__pgCachePool = pool;
}

export async function getCached<T>(key: string): Promise<T | null> {
  if (!pool) return null;

  try {
    const result = await pool.query<{ payload: T }>(
      `SELECT payload
       FROM api_cache
       WHERE key = $1 AND expires_at > NOW()
       LIMIT 1`,
      [key]
    );

    if (result.rowCount === 0) return null;
    return result.rows[0].payload;
  } catch (err) {
    // En cas de panne temporaire de la BDD, on laisse passer vers l'API source
    console.warn(`[cache:get] Erreur PostgreSQL pour "${key}"`, err);
    return null;
  }
}

export async function setCached<T>(
  key: string,
  value: T,
  ttlMs: number
): Promise<void> {
  if (!pool) return;

  const expiresAt = new Date(Date.now() + ttlMs);

  try {
    await pool.query(
      `INSERT INTO api_cache (key, payload, expires_at, updated_at)
       VALUES ($1, $2::jsonb, $3, NOW())
       ON CONFLICT (key) DO UPDATE
         SET payload = EXCLUDED.payload,
             expires_at = EXCLUDED.expires_at,
             updated_at = NOW()`,
      [key, JSON.stringify(value), expiresAt.toISOString()]
    );
  } catch (err) {
    console.warn(`[cache:set] Erreur PostgreSQL pour "${key}"`, err);
  }
}

/**
 * Purge manuelle ou planifiée (cron) des entrées expirées.
 */
export async function purgeExpiredCache(): Promise<number> {
  if (!pool) return 0;

  const result = await pool.query(
    `DELETE FROM api_cache WHERE expires_at <= NOW()`
  );
  return result.rowCount ?? 0;
}