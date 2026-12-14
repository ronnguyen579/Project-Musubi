/**
 * Project Musubi — Targeted Sparse Genre & Theme Backfill + Tag Enrichment Pipeline
 *
 * Connects directly to PostgreSQL (Neon/Railway), audits genres & themes below a
 * target count threshold (default < 100), fetches high-signal anime from AniList
 * GraphQL and Jikan API v4 (MyAnimeList), maps AniList tags (rank >= 60) cleanly,
 * and performs non-destructive union upserts into `anime` + `anilist_relation_cache`.
 *
 * Usage:
 *   npm run catalog:backfill
 *   npm run catalog:backfill -- --threshold=100 --pages=3 --include-recent=true
 *   npm run catalog:backfill -- --dry-run
 */
import 'dotenv/config';
import pg from 'pg';
import { extractEnrichedThemes, normalizeAnimeType } from '../packages/shared/src/index.js';

interface SparseTarget {
  kind: 'genre' | 'theme';
  label: string;
  anilistTags?: string[];
  anilistGenre?: string;
  jikanGenreId?: number;
  isAdult?: boolean;
}

interface NormalizedCandidate {
  id: number;
  title: string;
  titleEnglish: string;
  type: string;
  year: number | null;
  episodes: number | null;
  status: string;
  airedFrom: string | null;
  score: number | null;
  scoredBy: number | null;
  popularity: number | null;
  genres: string[];
  themes: string[];
  demographics: string[];
  studios: string[];
  synopsis: string;
  imageUrl: string;
  bannerUrl: string;
  artstyleTags: string[];
  relations: Array<{ idMal: number | null; title: string; relationType: string }>;
}

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const JIKAN_ENDPOINT = 'https://api.jikan.moe/v4';
const SKIP_FORMATS = new Set(['MUSIC', 'PV', 'CM']);

const SPARSE_TARGETS: SparseTarget[] = [
  // Sparse Genres (< 100 in base catalog)
  { kind: 'genre', label: 'Boys Love', anilistTags: ["Boys' Love"], jikanGenreId: 28 },
  { kind: 'genre', label: 'Girls Love', anilistTags: ['Yuri'], jikanGenreId: 26 },
  { kind: 'genre', label: 'Gourmet', anilistTags: ['Food'], jikanGenreId: 47 },
  { kind: 'genre', label: 'Erotica', anilistGenre: 'Ecchi', jikanGenreId: 49 },

  // Sparse Themes (< 100 in base catalog)
  { kind: 'theme', label: 'Magical Sex Shift', anilistTags: ['Gender Bending'], jikanGenreId: 65 },
  { kind: 'theme', label: 'Villainess', anilistTags: ['Villainess'], jikanGenreId: 83 },
  { kind: 'theme', label: 'Delinquents', anilistTags: ['Delinquents'], jikanGenreId: 55 },
  { kind: 'theme', label: 'Medical', anilistTags: ['Medicine'], jikanGenreId: 67 },
  { kind: 'theme', label: 'Love Status Quo', jikanGenreId: 74 },
  { kind: 'theme', label: 'Crossdressing', anilistTags: ['Crossdressing'], jikanGenreId: 81 },
  { kind: 'theme', label: 'Showbiz', anilistTags: ['Acting'], jikanGenreId: 75 },
  { kind: 'theme', label: 'Reverse Harem', anilistTags: ['Male Harem'], jikanGenreId: 73 },
  { kind: 'theme', label: 'High Stakes Game', anilistTags: ['Gambling', 'Death Game'], jikanGenreId: 59 },
  { kind: 'theme', label: 'Childcare', anilistTags: ['Adoption', 'Parenthood'], jikanGenreId: 53 },
  { kind: 'theme', label: 'Survival', anilistTags: ['Survival'], jikanGenreId: 76 },
  { kind: 'theme', label: 'Idols (Male)', anilistTags: ['Idol'], jikanGenreId: 61 },
  { kind: 'theme', label: 'Organized Crime', anilistTags: ['Yakuza', 'Crime'], jikanGenreId: 68 },
  { kind: 'theme', label: 'Visual Arts', anilistTags: ['Drawing', 'Photography'], jikanGenreId: 80 },
  { kind: 'theme', label: 'Video Game', anilistTags: ['Video Games', 'E-Sports'], jikanGenreId: 79 },
  { kind: 'theme', label: 'Otaku Culture', anilistTags: ['Otaku Culture'], jikanGenreId: 69 },
  { kind: 'theme', label: 'Combat Sports', anilistTags: ['Boxing', 'Martial Arts', 'Wrestling'], jikanGenreId: 54 },
  { kind: 'theme', label: 'Love Polygon', anilistTags: ['Love Triangle'], jikanGenreId: 64 },
  { kind: 'theme', label: 'Pets', anilistTags: ['Animals'], jikanGenreId: 71 },
  { kind: 'theme', label: 'Performing Arts', anilistTags: ['Theater', 'Dancing', 'Rakugo'], jikanGenreId: 70 },
  { kind: 'theme', label: 'Vampire', anilistTags: ['Vampire'], jikanGenreId: 32 },
  { kind: 'theme', label: 'Iyashikei', anilistTags: ['Iyashikei'], jikanGenreId: 63 },
  { kind: 'theme', label: 'Time Travel', anilistTags: ['Time Manipulation'], jikanGenreId: 78 },
  { kind: 'theme', label: 'Educational', anilistTags: ['Educational'], jikanGenreId: 56 },
];

// High-confidence AniList Tag (rank >= 60) -> Project Musubi canonical Genre/Theme mapping
const ANILIST_TAG_TO_GENRE: Record<string, string> = {
  "Boys' Love": 'Boys Love',
  Yuri: 'Girls Love',
  Food: 'Gourmet',
};

const ANILIST_TAG_TO_THEME: Record<string, string> = {
  'Gender Bending': 'Magical Sex Shift',
  Villainess: 'Villainess',
  Delinquents: 'Delinquents',
  Medicine: 'Medical',
  Crossdressing: 'Crossdressing',
  Acting: 'Showbiz',
  'Male Harem': 'Reverse Harem',
  Gambling: 'High Stakes Game',
  'Death Game': 'High Stakes Game',
  Adoption: 'Childcare',
  Parenthood: 'Childcare',
  Survival: 'Survival',
  Yakuza: 'Organized Crime',
  Crime: 'Organized Crime',
  Mafia: 'Organized Crime',
  Drawing: 'Visual Arts',
  Photography: 'Visual Arts',
  'Video Games': 'Video Game',
  'E-Sports': 'Video Game',
  'Otaku Culture': 'Otaku Culture',
  Boxing: 'Combat Sports',
  Wrestling: 'Combat Sports',
  'Love Triangle': 'Love Polygon',
  Animals: 'Pets',
  Theater: 'Performing Arts',
  Dancing: 'Performing Arts',
  Rakugo: 'Performing Arts',
  Vampire: 'Vampire',
  Iyashikei: 'Iyashikei',
  'Time Manipulation': 'Time Travel',
  Educational: 'Educational',
};

const parseFlags = () => {
  const flags = new Map<string, string>();
  for (const arg of process.argv.slice(2)) {
    if (!arg.startsWith('--')) continue;
    const [k, v = 'true'] = arg.slice(2).split('=');
    flags.set(k, v);
  }
  return {
    threshold: Math.max(10, Math.min(500, Number(flags.get('threshold') || 100))),
    pagesPerTarget: Math.max(1, Math.min(6, Number(flags.get('pages') || 3))),
    includeRecent: flags.get('include-recent') !== 'false',
    dryRun: flags.get('dry-run') === 'true',
    minPopularity: Math.max(0, Number(flags.get('min-popularity') || 800)),
  };
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const dedupe = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))];
const stripHtml = (s?: string | null) =>
  String(s || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+\n/g, '\n')
    .trim();

const pad2 = (n: number) => String(n).padStart(2, '0');
const buildAiredFrom = (d?: { year?: number | null; month?: number | null; day?: number | null } | null) => {
  if (!d?.year) return null;
  const m = d.month && d.month >= 1 && d.month <= 12 ? d.month : 1;
  const day = d.day && d.day >= 1 && d.day <= 28 ? d.day : 1;
  return `${d.year}-${pad2(m)}-${pad2(day)}`;
};

const ANILIST_QUERY = `
query ($page: Int, $perPage: Int, $tagIn: [String], $genreIn: [String], $startDateGreater: FuzzyDateInt, $isAdult: Boolean) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { hasNextPage }
    media(
      type: ANIME
      tag_in: $tagIn
      genre_in: $genreIn
      startDate_greater: $startDateGreater
      isAdult: $isAdult
      format_not_in: [MUSIC]
      sort: [POPULARITY_DESC, SCORE_DESC]
    ) {
      idMal
      format
      status
      episodes
      seasonYear
      startDate { year month day }
      averageScore
      popularity
      isAdult
      title { romaji english }
      genres
      tags { name rank isMediaSpoiler isGeneralSpoiler }
      studios(isMain: true) { nodes { name } }
      description(asHtml: false)
      coverImage { extraLarge large }
      bannerImage
      relations {
        edges {
          relationType
          node {
            idMal
            type
            title { romaji english }
          }
        }
      }
    }
  }
}
`;

async function queryAniList(variables: Record<string, unknown>, attempt = 0): Promise<any> {
  const res = await fetch(ANILIST_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query: ANILIST_QUERY, variables }),
  });
  if (res.status === 429 && attempt < 3) {
    const retryAfter = Math.max(5, Number(res.headers.get('retry-after') || 20));
    console.warn(`  [AniList] HTTP 429 — waiting ${retryAfter}s...`);
    await sleep(retryAfter * 1000);
    return queryAniList(variables, attempt + 1);
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`AniList HTTP ${res.status}${errText ? `: ${errText.slice(0, 180)}` : ''}`);
  }
  const json = (await res.json()) as { data?: any; errors?: Array<{ message?: string }> };
  if (!json.data) throw new Error(json.errors?.[0]?.message || 'Empty AniList payload');
  return json.data;
}

async function queryJikanGenrePage(jikanGenreId: number, page: number, attempt = 0): Promise<any> {
  const url = `${JIKAN_ENDPOINT}/anime?genres=${jikanGenreId}&order_by=members&sort=desc&limit=25&page=${page}`;
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'ProjectMusubi/1.2' },
      signal: AbortSignal.timeout(12000),
    });
    if (res.status === 429 && attempt < 3) {
      await sleep(2500 * (attempt + 1));
      return queryJikanGenrePage(jikanGenreId, page, attempt + 1);
    }
    if (!res.ok) throw new Error(`Jikan HTTP ${res.status}`);
    return res.json();
  } catch (e) {
    if (attempt < 2) {
      await sleep(1500 * (attempt + 1));
      return queryJikanGenrePage(jikanGenreId, page, attempt + 1);
    }
    throw e;
  }
}

function normalizeAniListMedia(m: any, forcedTarget?: SparseTarget): NormalizedCandidate | null {
  const id = Number(m?.idMal);
  if (!Number.isInteger(id) || id <= 0) return null;
  const format = String(m?.format || 'TV').toUpperCase();
  if (SKIP_FORMATS.has(format)) return null;

  const title = String(m?.title?.romaji || m?.title?.english || '').trim();
  if (!title) return null;
  const titleEnglish = String(m?.title?.english || '').trim();
  const airedFrom = buildAiredFrom(m?.startDate);
  const year = Number.isInteger(m?.seasonYear)
    ? Number(m.seasonYear)
    : airedFrom
    ? Number(airedFrom.slice(0, 4))
    : null;
  const score = typeof m?.averageScore === 'number' && m.averageScore > 0 ? Number((m.averageScore / 10).toFixed(2)) : null;
  const popularity = typeof m?.popularity === 'number' ? Math.round(m.popularity) : null;

  const rawGenres = Array.isArray(m?.genres) ? m.genres.map(String) : [];
  const rawTags = Array.isArray(m?.tags) ? m.tags : [];
  const highRankTags = rawTags.filter(
    (t: any) => t && typeof t.name === 'string' && !t.isMediaSpoiler && !t.isGeneralSpoiler && Number(t.rank ?? 0) >= 60
  );

  const mappedGenres: string[] = [...rawGenres];
  const mappedThemes: string[] = [];
  for (const t of highRankTags) {
    if (ANILIST_TAG_TO_GENRE[t.name]) mappedGenres.push(ANILIST_TAG_TO_GENRE[t.name]);
    if (ANILIST_TAG_TO_THEME[t.name]) mappedThemes.push(ANILIST_TAG_TO_THEME[t.name]);
  }
  if (m?.isAdult && !mappedGenres.includes('Hentai') && !mappedGenres.includes('Erotica')) {
    mappedGenres.push('Hentai');
  }
  if (forcedTarget) {
    if (forcedTarget.kind === 'genre') mappedGenres.push(forcedTarget.label);
    else mappedThemes.push(forcedTarget.label);
  }

  const enrichedThemes = extractEnrichedThemes(mappedThemes.join('|'), JSON.stringify(rawTags), 16);
  const studios = Array.isArray(m?.studios?.nodes)
    ? dedupe(m.studios.nodes.map((s: any) => String(s?.name || '')).filter(Boolean))
    : [];
  const derivedEra = year && year >= 1970 && year <= 2029 ? `era_${Math.floor(year / 10) * 10}s` : '';
  const relations = Array.isArray(m?.relations?.edges)
    ? m.relations.edges
        .filter((e: any) => e?.node?.type === 'ANIME')
        .map((e: any) => ({
          idMal: Number.isInteger(e.node.idMal) && e.node.idMal > 0 ? Number(e.node.idMal) : null,
          title: String(e.node.title?.english || e.node.title?.romaji || 'Unknown'),
          relationType: String(e.relationType || 'UNKNOWN'),
        }))
    : [];

  return {
    id,
    title,
    titleEnglish,
    type: normalizeAnimeType(format),
    year,
    episodes: typeof m?.episodes === 'number' && m.episodes > 0 ? Math.round(m.episodes) : null,
    status: String(m?.status || ''),
    airedFrom,
    score,
    scoredBy: popularity,
    popularity,
    genres: dedupe(mappedGenres),
    themes: dedupe([...mappedThemes, ...enrichedThemes]),
    demographics: [],
    studios,
    synopsis: stripHtml(m?.description),
    imageUrl: String(m?.coverImage?.extraLarge || m?.coverImage?.large || '').trim(),
    bannerUrl: String(m?.bannerImage || '').trim(),
    artstyleTags: derivedEra ? [derivedEra] : [],
    relations,
  };
}

function normalizeJikanAnime(m: any, forcedTarget?: SparseTarget): NormalizedCandidate | null {
  const id = Number(m?.mal_id);
  if (!Number.isInteger(id) || id <= 0) return null;
  const rawType = String(m?.type || 'TV').toUpperCase();
  if (SKIP_FORMATS.has(rawType)) return null;
  const title = String(m?.title || '').trim();
  if (!title) return null;
  const airedFrom = typeof m?.aired?.from === 'string' && /^\d{4}-\d{2}-\d{2}/.test(m.aired.from) ? m.aired.from.slice(0, 10) : null;
  const year = typeof m?.year === 'number' ? m.year : airedFrom ? Number(airedFrom.slice(0, 4)) : null;

  const genres = dedupe([
    ...(Array.isArray(m?.genres) ? m.genres.map((x: any) => String(x?.name || '')) : []),
    ...(Array.isArray(m?.explicit_genres) ? m.explicit_genres.map((x: any) => String(x?.name || '')) : []),
    ...(forcedTarget?.kind === 'genre' ? [forcedTarget.label] : []),
  ]);
  const themes = dedupe([
    ...(Array.isArray(m?.themes) ? m.themes.map((x: any) => String(x?.name || '')) : []),
    ...(forcedTarget?.kind === 'theme' ? [forcedTarget.label] : []),
  ]);
  const demographics = dedupe(Array.isArray(m?.demographics) ? m.demographics.map((x: any) => String(x?.name || '')) : []);
  const studios = dedupe(Array.isArray(m?.studios) ? m.studios.map((x: any) => String(x?.name || '')) : []);
  const derivedEra = year && year >= 1970 && year <= 2029 ? `era_${Math.floor(year / 10) * 10}s` : '';

  return {
    id,
    title,
    titleEnglish: String(m?.title_english || '').trim(),
    type: normalizeAnimeType(rawType),
    year,
    episodes: typeof m?.episodes === 'number' && m.episodes > 0 ? Math.round(m.episodes) : null,
    status: String(m?.status || ''),
    airedFrom,
    score: typeof m?.score === 'number' && m.score > 0 ? Number(m.score.toFixed(2)) : null,
    scoredBy: typeof m?.scored_by === 'number' && m.scored_by > 0 ? Math.round(m.scored_by) : null,
    popularity: typeof m?.members === 'number' && m.members > 0 ? Math.round(m.members) : null,
    genres,
    themes,
    demographics,
    studios,
    synopsis: stripHtml(m?.synopsis),
    imageUrl: String(m?.images?.webp?.large_image_url || m?.images?.jpg?.large_image_url || '').trim(),
    bannerUrl: '',
    artstyleTags: derivedEra ? [derivedEra] : [],
    relations: [],
  };
}

function mergeCandidate(prev: NormalizedCandidate | undefined, next: NormalizedCandidate): NormalizedCandidate {
  if (!prev) return next;
  return {
    ...prev,
    titleEnglish: prev.titleEnglish || next.titleEnglish,
    year: prev.year ?? next.year,
    episodes: prev.episodes ?? next.episodes,
    status: prev.status || next.status,
    airedFrom: prev.airedFrom ?? next.airedFrom,
    score: prev.score ?? next.score,
    scoredBy: prev.scoredBy ?? next.scoredBy,
    popularity: Math.max(prev.popularity ?? 0, next.popularity ?? 0) || null,
    genres: dedupe([...prev.genres, ...next.genres]),
    themes: dedupe([...prev.themes, ...next.themes]),
    demographics: dedupe([...prev.demographics, ...next.demographics]),
    studios: dedupe([...prev.studios, ...next.studios]),
    synopsis: next.synopsis.length > prev.synopsis.length ? next.synopsis : prev.synopsis,
    imageUrl: prev.imageUrl || next.imageUrl,
    bannerUrl: prev.bannerUrl || next.bannerUrl,
    artstyleTags: dedupe([...prev.artstyleTags, ...next.artstyleTags]),
    relations: prev.relations.length >= next.relations.length ? prev.relations : next.relations,
  };
}

async function readTagCounts(db: pg.Pool): Promise<{ genres: Map<string, number>; themes: Map<string, number> }> {
  const [gRes, tRes] = await Promise.all([
    db.query('SELECT g AS name, COUNT(*)::int AS cnt FROM anime, UNNEST(genres) AS g GROUP BY g'),
    db.query('SELECT t AS name, COUNT(*)::int AS cnt FROM anime, UNNEST(themes) AS t GROUP BY t'),
  ]);
  const genres = new Map<string, number>();
  const themes = new Map<string, number>();
  for (const r of gRes.rows) genres.set(String(r.name), Number(r.cnt));
  for (const r of tRes.rows) themes.set(String(r.name), Number(r.cnt));
  return { genres, themes };
}

async function main() {
  const opts = parseFlags();
  if (!process.env.DATABASE_URL) {
    console.error('Missing DATABASE_URL environment variable.');
    process.exit(1);
  }

  const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 6, connectionTimeoutMillis: 15_000 });
  try {
    console.log(
      `[Backfill] Starting sparse-tag backfill (threshold=<${opts.threshold}, pages=${opts.pagesPerTarget}, recent=${opts.includeRecent}, dryRun=${opts.dryRun})`
    );
    const before = await readTagCounts(db);
    const existingIdsRes = await db.query('SELECT id FROM anime');
    const existingIds = new Set<number>(existingIdsRes.rows.map((r) => Number(r.id)));
    console.log(`[Backfill] Existing anime in DB: ${existingIds.size}`);

    const activeTargets = SPARSE_TARGETS.filter((t) => {
      const cnt = (t.kind === 'genre' ? before.genres.get(t.label) : before.themes.get(t.label)) ?? 0;
      return cnt < opts.threshold;
    });

    console.log(`[Backfill] Sparse targets under ${opts.threshold}: ${activeTargets.length}`);
    for (const t of activeTargets) {
      const cnt = (t.kind === 'genre' ? before.genres.get(t.label) : before.themes.get(t.label)) ?? 0;
      console.log(`  - [${t.kind}] ${t.label}: ${cnt}`);
    }

    const pool = new Map<number, NormalizedCandidate>();

    for (const target of activeTargets) {
      let targetFetched = 0;

      // 1) AniList GraphQL targeted pull (50 items/page)
      if (target.anilistTags?.length || target.anilistGenre) {
        for (let page = 1; page <= opts.pagesPerTarget; page++) {
          try {
            const data = await queryAniList({
              page,
              perPage: 50,
              tagIn: target.anilistTags?.length ? target.anilistTags : undefined,
              genreIn: target.anilistGenre ? [target.anilistGenre] : undefined,
              isAdult: target.isAdult ? true : undefined,
            });
            const items = Array.isArray(data?.Page?.media) ? data.Page.media : [];
            for (const m of items) {
              const pop = Number(m?.popularity ?? 0);
              if (pop < opts.minPopularity && !existingIds.has(Number(m?.idMal))) continue;
              const cand = normalizeAniListMedia(m, target);
              if (!cand) continue;
              pool.set(cand.id, mergeCandidate(pool.get(cand.id), cand));
              targetFetched++;
            }
            if (!data?.Page?.pageInfo?.hasNextPage) break;
          } catch (e) {
            console.warn(`  [AniList] Target "${target.label}" p${page} failed: ${e instanceof Error ? e.message : String(e)}`);
            break;
          }
          await sleep(1100);
        }
      }

      // 2) Jikan API v4 (MAL canonical genre/theme ID) for high-precision MAL taxonomy coverage
      if (target.jikanGenreId) {
        const jikanPages = Math.min(opts.pagesPerTarget, 3);
        for (let page = 1; page <= jikanPages; page++) {
          try {
            const json = await queryJikanGenrePage(target.jikanGenreId, page);
            const items = Array.isArray(json?.data) ? json.data : [];
            for (const m of items) {
              const members = Number(m?.members ?? 0);
              if (members < opts.minPopularity && !existingIds.has(Number(m?.mal_id))) continue;
              const cand = normalizeJikanAnime(m, target);
              if (!cand) continue;
              pool.set(cand.id, mergeCandidate(pool.get(cand.id), cand));
              targetFetched++;
            }
            if (!json?.pagination?.has_next_page) break;
          } catch (e) {
            console.warn(`  [Jikan] Target "${target.label}" p${page} failed: ${e instanceof Error ? e.message : String(e)}`);
            break;
          }
          await sleep(950);
        }
      }

      console.log(`[Backfill] Target "${target.label}" gathered ${targetFetched} raw hits (unique pool=${pool.size})`);
    }

    // 3) Optional 2024–2026 recent anime sweep so newly aired titles across all categories stay fresh
    if (opts.includeRecent) {
      for (let page = 1; page <= 4; page++) {
        try {
          const data = await queryAniList({ page, perPage: 50, startDateGreater: 20231231 });
          const items = Array.isArray(data?.Page?.media) ? data.Page.media : [];
          for (const m of items) {
            const cand = normalizeAniListMedia(m);
            if (!cand) continue;
            pool.set(cand.id, mergeCandidate(pool.get(cand.id), cand));
          }
          if (!data?.Page?.pageInfo?.hasNextPage) break;
        } catch (e) {
          console.warn(`  [AniList] Recent sweep p${page} failed: ${e instanceof Error ? e.message : String(e)}`);
          break;
        }
        await sleep(1100);
      }
      console.log(`[Backfill] After 2024+ recent sweep: unique pool=${pool.size}`);
    }

    let inserted = 0;
    let enriched = 0;

    if (opts.dryRun) {
      for (const id of pool.keys()) {
        if (existingIds.has(id)) enriched++;
        else inserted++;
      }
      console.log(`[Backfill] DRY RUN complete — would insert ${inserted} new anime and enrich ${enriched} existing anime.`);
      return;
    }

    // 4) Non-destructive union upsert into PostgreSQL (never loses existing visual embeddings/tags/franchises)
    for (const c of pool.values()) {
      const isExisting = existingIds.has(c.id);
      await db.query(
        `INSERT INTO anime (
          id, title, title_english, type, year, episodes, status, aired_from,
          score, scored_by, popularity, genres, themes, demographics, studios,
          synopsis, image_url, banner_url, artstyle_tags, visual_tags, visual_palette,
          franchise_ids, entry_id, prereq_id
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,'{}','{}','{}',$1,NULL)
        ON CONFLICT (id) DO UPDATE SET
          title_english = CASE WHEN anime.title_english = '' AND excluded.title_english <> '' THEN excluded.title_english ELSE anime.title_english END,
          year = COALESCE(anime.year, excluded.year),
          episodes = COALESCE(anime.episodes, excluded.episodes),
          status = CASE WHEN anime.status = '' THEN excluded.status ELSE anime.status END,
          aired_from = COALESCE(anime.aired_from, excluded.aired_from),
          score = COALESCE(anime.score, excluded.score),
          scored_by = COALESCE(anime.scored_by, excluded.scored_by),
          popularity = COALESCE(anime.popularity, excluded.popularity),
          genres = ARRAY(SELECT DISTINCT x FROM unnest(anime.genres || excluded.genres) AS x WHERE x <> '' ORDER BY x),
          themes = ARRAY(SELECT DISTINCT x FROM unnest(anime.themes || excluded.themes) AS x WHERE x <> '' ORDER BY x),
          demographics = ARRAY(SELECT DISTINCT x FROM unnest(anime.demographics || excluded.demographics) AS x WHERE x <> '' ORDER BY x),
          studios = CASE WHEN cardinality(anime.studios) > 0 THEN anime.studios ELSE excluded.studios END,
          synopsis = CASE WHEN length(excluded.synopsis) > length(anime.synopsis) THEN excluded.synopsis ELSE anime.synopsis END,
          image_url = CASE WHEN anime.image_url = '' AND excluded.image_url <> '' THEN excluded.image_url ELSE anime.image_url END,
          banner_url = CASE WHEN anime.banner_url = '' AND excluded.banner_url <> '' THEN excluded.banner_url ELSE anime.banner_url END,
          artstyle_tags = ARRAY(SELECT DISTINCT x FROM unnest(anime.artstyle_tags || excluded.artstyle_tags) AS x WHERE x <> '' ORDER BY x)`,
        [
          c.id,
          c.title,
          c.titleEnglish,
          c.type,
          c.year,
          c.episodes,
          c.status,
          c.airedFrom,
          c.score,
          c.scoredBy,
          c.popularity,
          c.genres,
          c.themes,
          c.demographics,
          c.studios,
          c.synopsis,
          c.imageUrl,
          c.bannerUrl,
          c.artstyleTags,
        ]
      );

      if (c.relations.length > 0) {
        await db.query(
          `INSERT INTO anilist_relation_cache(anime_id, relations, fetched_at)
           VALUES ($1, $2::jsonb, now())
           ON CONFLICT (anime_id) DO UPDATE SET relations = excluded.relations, fetched_at = excluded.fetched_at`,
          [c.id, JSON.stringify(c.relations)]
        );
      }

      if (isExisting) enriched++;
      else inserted++;
    }

    const after = await readTagCounts(db);
    console.log(`\n[Backfill] Completed! Inserted new: ${inserted}, Enriched existing: ${enriched}`);
    console.log('[Backfill] Before -> After counts for sparse targets:');
    for (const t of activeTargets) {
      const b = (t.kind === 'genre' ? before.genres.get(t.label) : before.themes.get(t.label)) ?? 0;
      const a = (t.kind === 'genre' ? after.genres.get(t.label) : after.themes.get(t.label)) ?? 0;
      console.log(`  [${t.kind.padEnd(5)}] ${t.label.padEnd(20)} : ${String(b).padStart(3)} -> ${String(a).padStart(3)} (+${a - b})`);
    }
  } finally {
    await db.end();
  }
}

main().catch((err) => {
  console.error('[Backfill] Fatal error:', err);
  process.exit(1);
});
