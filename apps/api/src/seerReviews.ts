import type { Pool } from 'pg';
import type { SeerReviewInput } from '@animatch/engine';

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const REVIEW_MEM_CACHE = new Map<number, { reviews: SeerReviewInput[]; source: string; fetchedAt: number }>();
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const EMPTY_CACHE_TTL_MS = 5 * 60 * 1000;

async function fetchFromAniList(malId: number): Promise<SeerReviewInput[]> {
  const query = `query ($idMal: Int) {
    Media(idMal: $idMal, type: ANIME) {
      id
      reviews(sort: RATING_DESC, perPage: 12) {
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
  }`;
  const res = await fetch(ANILIST_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables: { idMal: malId } }),
    signal: AbortSignal.timeout(6500),
  });
  if (!res.ok) return [];
  const json = (await res.json()) as any;
  const nodes = json?.data?.Media?.reviews?.nodes;
  if (!Array.isArray(nodes)) return [];
  return nodes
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
}

async function fetchFromJikan(malId: number): Promise<SeerReviewInput[]> {
  const res = await fetch(`https://api.jikan.moe/v4/anime/${malId}/reviews?preliminary=false&spoiler=false`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(6500),
  });
  if (!res.ok) return [];
  const json = (await res.json()) as any;
  const rows = json?.data;
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((r: any) => r && !r.is_spoiler && typeof r.review === 'string' && r.review.length >= 60)
    .slice(0, 10)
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

export async function fetchAnimeReviewsForSeer(
  db: Pool | null,
  malId: number
): Promise<{ reviews: SeerReviewInput[]; source: string }> {
  const mem = REVIEW_MEM_CACHE.get(malId);
  if (mem) {
    const ttl = mem.reviews.length > 0 ? CACHE_TTL_MS : EMPTY_CACHE_TTL_MS;
    if (Date.now() - mem.fetchedAt < ttl) {
      return { reviews: mem.reviews, source: mem.source };
    }
  }

  if (db) {
    try {
      const cached = await db.query(
        "SELECT reviews, source FROM anime_reviews_cache WHERE anime_id=$1 AND jsonb_array_length(reviews) > 0 AND fetched_at > now() - interval '90 days'",
        [malId]
      );
      if (cached.rowCount && Array.isArray(cached.rows[0]?.reviews) && cached.rows[0].reviews.length > 0) {
        const reviews = cached.rows[0].reviews as SeerReviewInput[];
        const source = String(cached.rows[0].source || 'AniList');
        REVIEW_MEM_CACHE.set(malId, { reviews, source, fetchedAt: Date.now() });
        return { reviews, source };
      }
    } catch {
      // Ignore cache read issues and fetch live
    }
  }

  let reviews: SeerReviewInput[] = [];
  let source = 'none';

  try {
    reviews = await fetchFromAniList(malId);
    if (reviews.length > 0) source = 'AniList';
  } catch {
    // Fallback to Jikan below
  }

  if (reviews.length === 0) {
    try {
      reviews = await fetchFromJikan(malId);
      if (reviews.length > 0) source = 'Jikan';
    } catch {
      // Both external sources unreachable — return empty cleanly
    }
  }

  REVIEW_MEM_CACHE.set(malId, { reviews, source, fetchedAt: Date.now() });

  if (db && reviews.length > 0) {
    try {
      await db.query(
        `INSERT INTO anime_reviews_cache (anime_id, reviews, source, fetched_at)
         VALUES ($1, $2::jsonb, $3, now())
         ON CONFLICT (anime_id) DO UPDATE SET reviews=excluded.reviews, source=excluded.source, fetched_at=excluded.fetched_at`,
        [malId, JSON.stringify(reviews), source]
      );
    } catch {
      // Best-effort cache persistence
    }
  }

  return { reviews, source };
}
