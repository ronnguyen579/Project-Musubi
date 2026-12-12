import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

import pg from 'pg';
import type { SeerReviewInput } from '../packages/engine/src/seer.js';

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const BATCH_SIZE = 12;

function parseArg(name: string, fallback: string): string {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

const limit = Math.max(10, Math.min(8000, Number(parseArg('limit', '1200')) || 1200));
const jikanFallback = parseArg('jikan-fallback', 'true') !== 'false';
const refresh = parseArg('refresh', 'false') === 'true';
const dryRun = parseArg('dry-run', 'false') === 'true';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchAniListBatch(malIds: number[], attempt = 0): Promise<Map<number, SeerReviewInput[]>> {
  const query = `query ($ids: [Int]) {
    Page(page: 1, perPage: ${malIds.length}) {
      media(idMal_in: $ids, type: ANIME) {
        idMal
        reviews(sort: RATING_DESC, perPage: 8) {
          nodes {
            id
            summary
            body(asHtml: false)
            score
            rating
            ratingAmount
            user { name }
          }
        }
      }
    }
  }`;

  const res = await fetch(ANILIST_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables: { ids: malIds } }),
    signal: AbortSignal.timeout(15000),
  });

  if (res.status === 429 && attempt < 3) {
    const retryAfter = Number(res.headers.get('retry-after') || '45');
    const waitMs = Math.min(70000, Math.max(15000, retryAfter * 1000));
    console.log(`[AniList 429] Waiting ${Math.round(waitMs / 1000)}s before retry #${attempt + 1}...`);
    await sleep(waitMs);
    return fetchAniListBatch(malIds, attempt + 1);
  }

  if (!res.ok) {
    throw new Error(`AniList HTTP ${res.status}`);
  }

  const json = (await res.json()) as any;
  const mediaList = json?.data?.Page?.media;
  const out = new Map<number, SeerReviewInput[]>();
  if (!Array.isArray(mediaList)) return out;

  for (const m of mediaList) {
    const malId = Number(m?.idMal);
    if (!Number.isInteger(malId) || malId <= 0) continue;
    const nodes = m?.reviews?.nodes;
    if (!Array.isArray(nodes) || !nodes.length) continue;
    const reviews: SeerReviewInput[] = nodes
      .filter((n: any) => n && (n.body || n.summary))
      .map((n: any): SeerReviewInput => ({
        id: Number(n.id) || String(n.user?.name || 'anon'),
        author: String(n.user?.name || 'AniList Reviewer'),
        score: Number.isFinite(Number(n.score)) ? Number(n.score) : null,
        rating: Number.isFinite(Number(n.rating)) ? Number(n.rating) : 0,
        ratingAmount: Number.isFinite(Number(n.ratingAmount)) ? Number(n.ratingAmount) : 0,
        summary: String(n.summary || '').slice(0, 400),
        body: String(n.body || '').slice(0, 4500),
        source: 'AniList',
      }));
    if (reviews.length > 0) out.set(malId, reviews);
  }
  return out;
}

async function fetchJikanReviews(malId: number): Promise<SeerReviewInput[]> {
  const res = await fetch(`https://api.jikan.moe/v4/anime/${malId}/reviews?preliminary=false&spoiler=false`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
  });
  if (res.status === 429) {
    await sleep(2200);
    return [];
  }
  if (!res.ok) return [];
  const json = (await res.json()) as any;
  const rows = json?.data;
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((r: any) => r && !r.is_spoiler && typeof r.review === 'string' && r.review.length >= 60)
    .slice(0, 8)
    .map((r: any, idx: number): SeerReviewInput => {
      const malScore = Number(r.score);
      const reactions = Number(r.reactions?.overall ?? 0);
      return {
        id: Number(r.mal_id) || `jikan-${malId}-${idx}`,
        author: String(r.user?.username || 'MAL Reviewer'),
        score: Number.isFinite(malScore) && malScore > 0 ? Math.min(100, malScore * 10) : null,
        rating: reactions,
        ratingAmount: Math.max(reactions, 1),
        summary: '',
        body: String(r.review || '').slice(0, 4500),
        source: 'Jikan',
      };
    });
}

async function main() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error('Missing DATABASE_URL environment variable.');
    process.exit(1);
  }

  const pool = new pg.Pool({ connectionString: dbUrl });
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS anime_reviews_cache (
        anime_id INTEGER PRIMARY KEY REFERENCES anime(id) ON DELETE CASCADE,
        reviews JSONB NOT NULL DEFAULT '[]'::jsonb,
        source TEXT NOT NULL DEFAULT 'AniList',
        fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    const whereClause = refresh
      ? ''
      : `AND NOT EXISTS (
           SELECT 1 FROM anime_reviews_cache c
           WHERE c.anime_id = a.id AND jsonb_array_length(c.reviews) > 0
         )`;

    const targetRes = await pool.query(
      `SELECT a.id, a.title
       FROM anime a
       WHERE NOT ('Hentai' = ANY(a.genres) OR 'Erotica' = ANY(a.genres))
         ${whereClause}
       ORDER BY COALESCE(a.scored_by, 0) DESC, COALESCE(a.score, 0) DESC, COALESCE(a.popularity, 999999) ASC
       LIMIT $1`,
      [limit]
    );

    const targets: Array<{ id: number; title: string }> = targetRes.rows;
    console.log(`[SEER Reviews Import] Found ${targets.length} anime to fetch (limit=${limit}, jikanFallback=${jikanFallback}, dryRun=${dryRun})`);
    if (!targets.length) return;

    let anilistSaved = 0;
    let jikanSaved = 0;
    let totalReviews = 0;
    let jikanFallbackCount = 0;

    for (let i = 0; i < targets.length; i += BATCH_SIZE) {
      const batch = targets.slice(i, i + BATCH_SIZE);
      const ids = batch.map((b) => b.id);
      let map = new Map<number, SeerReviewInput[]>();

      try {
        map = await fetchAniListBatch(ids);
      } catch (err) {
        console.warn(`[Batch ${i / BATCH_SIZE + 1}] AniList error:`, err instanceof Error ? err.message : String(err));
      }

      for (const item of batch) {
        let revs = map.get(item.id) ?? [];
        let source = 'AniList';

        // Cap Jikan fallback calls per batch so the workflow stays fast and respects Jikan rate limits
        if (revs.length === 0 && jikanFallback && jikanFallbackCount < 250) {
          jikanFallbackCount++;
          await sleep(420);
          try {
            revs = await fetchJikanReviews(item.id);
            if (revs.length > 0) source = 'Jikan';
          } catch {
            // Skip silently
          }
        }

        if (revs.length > 0) {
          if (!dryRun) {
            await pool.query(
              `INSERT INTO anime_reviews_cache (anime_id, reviews, source, fetched_at)
               VALUES ($1, $2::jsonb, $3, now())
               ON CONFLICT (anime_id) DO UPDATE SET reviews = excluded.reviews, source = excluded.source, fetched_at = excluded.fetched_at`,
              [item.id, JSON.stringify(revs), source]
            );
          }
          if (source === 'AniList') anilistSaved++;
          else jikanSaved++;
          totalReviews += revs.length;
        }
      }

      if ((i / BATCH_SIZE + 1) % 10 === 0 || i + BATCH_SIZE >= targets.length) {
        console.log(
          `[Progress] ${Math.min(i + BATCH_SIZE, targets.length)}/${targets.length} anime scanned · saved: ${anilistSaved} AniList + ${jikanSaved} Jikan (${totalReviews} reviews)`
        );
      }

      // Polite spacing for AniList (~30 req/min burst safe)
      await sleep(1400);
    }

    const totalCached = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM anime_reviews_cache WHERE jsonb_array_length(reviews) > 0`
    );
    console.log(
      `[Done] Imported ${anilistSaved + jikanSaved} anime (${totalReviews} real reviews). Total anime with SEER reviews in PostgreSQL: ${totalCached.rows[0]?.cnt ?? 0}`
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('[SEER Reviews Import] Fatal error:', err);
  process.exit(1);
});
