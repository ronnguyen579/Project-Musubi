import type pg from 'pg';

export type StoryArcMediaType = 'anime' | 'manga';

export interface StoryArcEntry {
  id: string;
  order: number;
  title: string;
  rangeLabel: string;
  premise: string;
  recapSummary: string;
  source: 'wikipedia' | 'fandom' | 'community';
  sourceUrl?: string;
  author?: string;
  createdAt?: string;
}

export interface MediaProgressRecord {
  mediaType: StoryArcMediaType;
  externalId: number;
  title: string;
  imageUrl: string;
  currentUnit: number | null;
  totalUnits: number | null;
  currentArcTitle: string;
  memoryNote: string;
  status: 'in_progress' | 'on_hold' | 'completed' | 'dropped';
  updatedAt: string;
  newUnitsAvailable: number;
  daysSinceUpdate: number;
  isLapsed: boolean;
}

export interface MediaStoryArcsPayload {
  mediaType: StoryArcMediaType;
  externalId: number;
  source: 'wikipedia' | 'fandom' | 'community' | 'none';
  sourceUrl: string;
  arcs: StoryArcEntry[];
  progress: MediaProgressRecord | null;
}

const STORY_ARCS_CACHE_VERSION = 2;

const SKIP_SECTION_TITLES = new Set([
  'plot',
  'synopsis',
  'premise',
  'setting',
  'story',
  'story arcs',
  'characters',
  'main characters',
  'supporting characters',
  'media',
  'manga',
  'anime',
  'light novel',
  'production',
  'development',
  'publication',
  'release',
  'reception',
  'awards',
  'references',
  'external links',
  'see also',
  'notes',
  'bibliography',
  'further reading',
  'cast',
  'voice cast',
  'music',
  'soundtrack',
  'theme music',
  'video games',
  'merchandise',
  'home media',
  'broadcast',
  'episode list',
  'episodes',
  'chapters',
  'volumes',
  'volume list',
  'chapter list',
  'spin-offs',
  'trivia',
  'gallery',
  'navigation',
  'overview',
  'contents',
  'site navigation',
]);

// Known Fandom subdomains where wiki slug differs from literal English/Romaji title
const FANDOM_SLUG_ALIASES: Array<[RegExp, string[]]> = [
  [/attack on titan|shingeki no kyojin/i, ['attackontitan', 'shingekinokyojin']],
  [/demon slayer|kimetsu no yaiba/i, ['kimetsu-no-yaiba']],
  [/my hero academia|boku no hero/i, ['myheroacademia', 'boku-no-hero-academia']],
  [/jujutsu kaisen/i, ['jujutsu-kaisen']],
  [/one piece/i, ['onepiece']],
  [/naruto/i, ['naruto']],
  [/bleach/i, ['bleach']],
  [/solo leveling|na honjaman/i, ['solo-leveling']],
  [/tower of god|kami no tou/i, ['towerofgod']],
  [/omniscient reader/i, ['omniscient-readers-viewpoint']],
  [/beginning after the end/i, ['tbate', 'the-beginning-after-the-end']],
  [/reincarnated as a slime|tensei shitara slime|tensura/i, ['tensura']],
  [/mushoku tensei|jobless reincarnation/i, ['mushokutensei']],
  [/re:zero|rezero/i, ['rezero']],
  [/overlord/i, ['overlordmaruyama']],
  [/classroom of the elite|youkoso jitsuryoku/i, ['you-zitsu']],
  [/chainsaw man/i, ['chainsaw-man']],
  [/blue lock/i, ['bluelock']],
  [/frieren|sousou no frieren/i, ['frieren']],
  [/hunter x hunter/i, ['hunterxhunter']],
  [/fullmetal alchemist|hagane no renkinjutsushi/i, ['fma']],
  [/tokyo revengers/i, ['tokyorevengers']],
  [/tokyo ghoul/i, ['tokyoghoul']],
  [/sword art online/i, ['swordartonline']],
  [/vinland saga/i, ['vinlandsaga']],
  [/black clover/i, ['blackclover']],
  [/fairy tail/i, ['fairytail']],
  [/dragon ball/i, ['dragonball']],
  [/gintama/i, ['gintama']],
  [/haikyu/i, ['haikyuu']],
  [/jojo/i, ['jojo']],
  [/death note/i, ['deathnote']],
  [/code geass/i, ['codegeass']],
  [/steins;gate|steins gate/i, ['steins-gate']],
  [/spy x family/i, ['spy-x-family']],
  [/oshi no ko/i, ['oshinoko']],
  [/kaguya-sama|love is war/i, ['kaguyasama-wa-kokurasetai']],
  [/one-punch man|one punch man/i, ['onepunchman']],
  [/mob psycho/i, ['mob-psycho-100']],
  [/dr\.?\s*stone/i, ['dr-stone']],
  [/dandadan/i, ['dandadan']],
  [/sakamoto days/i, ['sakamoto-days']],
  [/kaiju no\.?\s*8/i, ['kaiju-no-8']],
  [/lookism/i, ['lookism']],
  [/made in abyss/i, ['madeinabyss']],
  [/eminence in shadow|kage no jitsuryokusha/i, ['the-eminence-in-shadow']],
  [/apothecary diaries|kusuriya no hitorigoto/i, ['kusuriya-no-hitorigoto']],
  [/bungo stray dogs/i, ['bungostraydogs']],
  [/fire force|enen no shouboutai/i, ['fire-force']],
  [/seven deadly sins|nanatsu no taizai/i, ['nanatsu-no-taizai']],
  [/danmachi|pick up girls in a dungeon/i, ['danmachi']],
  [/konosuba/i, ['konosuba']],
  [/shield hero|tate no yuusha/i, ['shield-hero']],
  [/shangri-la frontier/i, ['shangri-la-frontier']],
];

/** Strip season/part/sequel suffixes so franchise-level Wiki/Fandom pages match cleanly. */
export function normalizeBaseTitle(raw: string): string {
  return raw
    .replace(/\((?:tv|anime|manga|manhwa|novel|light novel|\d{4})\)/gi, ' ')
    .replace(/[:\-–—]\s*(?:season|part|cour|arc|chapter)\s*\d+.*$/i, '')
    .replace(/\b(?:season|part|cour)\s*\d+\b.*$/i, '')
    .replace(/\b\d+(?:st|nd|rd|th)\s+season\b.*$/i, '')
    .replace(/\b(?:final season|the final chapters?)\b.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const cleanMatchTokens = (s: string): string[] =>
  normalizeBaseTitle(s)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !['the', 'and', 'for', 'with', 'from', 'into', 'anime', 'manga', 'manhwa', 'series'].includes(w));

/** Strict title matcher: prevents assigning unrelated Wikipedia articles to a show. */
export function isWikipediaTitleMatch(candidateTitles: string[], wikiPageTitle: string): boolean {
  const normWiki = normalizeBaseTitle(wikiPageTitle).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!normWiki) return false;
  const wikiTokens = new Set(cleanMatchTokens(wikiPageTitle));

  for (const cand of candidateTitles) {
    const normCand = normalizeBaseTitle(cand).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!normCand || normCand.length < 3) continue;
    const candTokens = cleanMatchTokens(cand);
    if (normWiki === normCand) return true;
    if (candTokens.length >= 2 && (normWiki.startsWith(normCand + ' ') || normCand.startsWith(normWiki + ' '))) {
      return true;
    }
    if (candTokens.length === 0) continue;
    let hits = 0;
    for (const t of candTokens) if (wikiTokens.has(t)) hits++;
    const overlap = hits / candTokens.length;
    if (candTokens.length >= 2 && overlap >= 0.75) return true;
  }
  return false;
}

/** Clean raw MediaWiki markup or HTML fragments into crisp plain text. */
export function cleanWikiText(raw: string): string {
  return raw
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{\{[^{}]*\}\}/g, ' ')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
    .replace(/'''?/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Extract a concise chapter/episode/volume range label from a heading or opening text. */
export function extractRangeLabel(heading: string, body: string, mediaType: StoryArcMediaType): string {
  const combined = `${heading} ${body.slice(0, 260)}`;
  const chMatch = combined.match(/\b(?:chapters?|ch\.?)\s*(\d+\s*[–\-~to]+\s*\d+|\d+\+?)/i);
  if (chMatch) return `Ch. ${chMatch[1].replace(/\s*to\s*/i, '–').replace(/\s+/g, '')}`;
  const epMatch = combined.match(/\b(?:episodes?|ep\.?)\s*(\d+\s*[–\-~to]+\s*\d+|\d+\+?)/i);
  if (epMatch) return `Ep. ${epMatch[1].replace(/\s*to\s*/i, '–').replace(/\s+/g, '')}`;
  const volMatch = combined.match(/\b(?:volumes?|vol\.?)\s*(\d+\s*[–\-~to]+\s*\d+|\d+)/i);
  if (volMatch) return `Vol. ${volMatch[1].replace(/\s*to\s*/i, '–').replace(/\s+/g, '')}`;
  const seasonMatch = combined.match(/\b(season\s*\d+|part\s*\d+|cour\s*\d+)/i);
  if (seasonMatch) return seasonMatch[1];
  return mediaType === 'manga' ? 'Story Arc' : 'Anime Arc';
}

/**
 * Split an arc text into:
 *  - Layer 1 (`premise`): 1 concise opening sentence (safe anchor so lapsed readers recognize the arc)
 *  - Layer 2 (`recapSummary`): fuller arc events (collapsed behind click-to-reveal to prevent accidental spoilers)
 */
export function splitPremiseAndRecap(rawText: string): { premise: string; recapSummary: string } {
  const text = cleanWikiText(rawText);
  if (!text) return { premise: '', recapSummary: '' };
  const sentences = text
    .split(/(?<=[.!?。])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 16);
  if (sentences.length === 0) {
    const short = text.slice(0, 170).trim();
    return { premise: short, recapSummary: text.slice(0, 650).trim() };
  }
  const premise = sentences[0].length > 190 ? sentences[0].slice(0, 187).trim() + '…' : sentences[0];
  const recapSummary = sentences.slice(0, 5).join(' ').slice(0, 760).trim();
  return { premise, recapSummary };
}

/**
 * Parse a MediaWiki plain-text extract (headings `== Heading ==` OR structured Fandom bullet lines)
 * into structured Story Arc cards.
 */
export function extractArcsFromWikiExtract(
  extractText: string,
  mediaType: StoryArcMediaType,
  source: 'wikipedia' | 'fandom',
  sourceUrl: string
): StoryArcEntry[] {
  if (!extractText || extractText.trim().length < 40) return [];
  const lines = extractText.split(/\r?\n/);
  const sections: Array<{ level: number; title: string; body: string[] }> = [];
  let current: { level: number; title: string; body: string[] } | null = null;

  for (const line of lines) {
    const h = line.match(/^(={2,4})\s*(.+?)\s*\1\s*$/);
    if (h) {
      if (current) sections.push(current);
      current = { level: h[1].length, title: cleanWikiText(h[2]), body: [] };
      continue;
    }
    if (current && line.trim()) current.body.push(line.trim());
    else if (!current && line.trim()) {
      current = { level: 2, title: 'Overview', body: [line.trim()] };
    }
  }
  if (current) sections.push(current);

  const arcs: StoryArcEntry[] = [];
  let inStoryZone = source === 'fandom';
  let order = 1;

  for (const sec of sections) {
    const lower = sec.title.toLowerCase();
    if (/^(plot|story|story arcs|synopsis|sagas|arcs|seasons|canon arcs|anime arcs|manga arcs)$/i.test(lower)) {
      inStoryZone = true;
      // Fandom Story_Arcs pages sometimes list all arcs as bullet/line entries right under == Story Arcs ==
      if (sec.body.length > 0 && source === 'fandom') {
        for (const rawLine of sec.body) {
          const bullet = rawLine.match(/^(?:[*\-•]\s*)?(.{4,80}?\bArc\b(?:\s*\([^)]+\))?)\s*(?:[:—–\-]\s*(.+))?$/i);
          if (bullet) {
            const rawName = cleanWikiText(bullet[1]);
            const cleanTitle = rawName.replace(/\s*\((?:ch|ep|vol)[^)]*\)/i, '').trim();
            const desc = cleanWikiText(bullet[2] || '');
            if (desc.length >= 24 && !arcs.some((a) => a.title.toLowerCase() === cleanTitle.toLowerCase())) {
              const { premise, recapSummary } = splitPremiseAndRecap(desc);
              arcs.push({
                id: `${source}-${order}-${cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}`,
                order,
                title: cleanTitle,
                rangeLabel: extractRangeLabel(rawName, desc, mediaType),
                premise,
                recapSummary,
                source,
                sourceUrl,
              });
              order++;
              if (arcs.length >= 20) return arcs;
            }
          }
        }
      }
      continue;
    }
    if (sec.level === 2 && SKIP_SECTION_TITLES.has(lower)) {
      if (source !== 'fandom') inStoryZone = false;
      continue;
    }

    const looksLikeArcTitle =
      /\b(arc|saga|part|season|prologue|epilogue|tournament|invasion|academy|exam|war|rebellion|chronicle)\b/i.test(sec.title) ||
      (inStoryZone && sec.level >= 2 && !SKIP_SECTION_TITLES.has(lower));

    if (!looksLikeArcTitle || SKIP_SECTION_TITLES.has(lower)) continue;

    const rawBody = sec.body.join(' ');
    const { premise, recapSummary } = splitPremiseAndRecap(rawBody);
    if (recapSummary.length < 30) continue;

    const cleanTitle = sec.title.replace(/\s*\((?:ch|ep|vol)[^)]*\)/i, '').trim();
    if (arcs.some((a) => a.title.toLowerCase() === cleanTitle.toLowerCase())) continue;
    arcs.push({
      id: `${source}-${order}-${cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}`,
      order,
      title: cleanTitle,
      rangeLabel: extractRangeLabel(sec.title, rawBody, mediaType),
      premise,
      recapSummary,
      source,
      sourceUrl,
    });
    order++;
    if (arcs.length >= 20) break;
  }

  return arcs;
}

/** Compute Lapsed User catch-up delta (new chapters/episodes since stopping & days elapsed). */
export function computeCatchUpDelta(input: {
  currentUnit: number | null;
  totalUnits: number | null;
  updatedAt: string | Date;
  nowMs?: number;
}): { newUnitsAvailable: number; daysSinceUpdate: number; isLapsed: boolean } {
  const now = input.nowMs ?? Date.now();
  const ts = input.updatedAt instanceof Date ? input.updatedAt.getTime() : new Date(input.updatedAt).getTime();
  const daysSinceUpdate = Number.isFinite(ts) ? Math.max(0, Math.floor((now - ts) / 86_400_000)) : 0;
  const newUnitsAvailable =
    input.currentUnit !== null &&
    input.totalUnits !== null &&
    input.totalUnits > input.currentUnit
      ? input.totalUnits - input.currentUnit
      : 0;
  return {
    newUnitsAvailable,
    daysSinceUpdate,
    isLapsed: daysSinceUpdate >= 14 || newUnitsAvailable >= 5,
  };
}

/** Build candidate Fandom subdomains for a series title + optional alternative title. */
function buildFandomSlugCandidates(titles: string[]): string[] {
  const slugs: string[] = [];
  const add = (s: string) => {
    const clean = s.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (clean.length >= 3 && !slugs.includes(clean)) slugs.push(clean);
  };

  for (const t of titles) {
    const base = normalizeBaseTitle(t);
    for (const [re, mapped] of FANDOM_SLUG_ALIASES) {
      if (re.test(t) || re.test(base)) mapped.forEach(add);
    }
    const dashed = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const compact = base.toLowerCase().replace(/[^a-z0-9]+/g, '');
    add(dashed);
    add(compact);
  }
  return slugs.slice(0, 6);
}

/** Convert Fandom HTML (action=parse fallback) into MediaWiki heading-delimited plain text. */
function fandomHtmlToExtractText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<h([2-4])[^>]*>([\s\S]*?)<\/h\1>/gi, (_m, lvl, inner) => {
      const eq = '='.repeat(Number(lvl));
      return `\n${eq} ${cleanWikiText(inner)} ${eq}\n`;
    })
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_m, inner) => `\n* ${cleanWikiText(inner)}\n`)
    .replace(/<\/(?:p|tr|div)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Fetch Story Arcs directly from Fandom Wiki (MediaWiki API, free, no key). */
async function fetchFandomArcs(
  titles: string[],
  mediaType: StoryArcMediaType
): Promise<{ arcs: StoryArcEntry[]; sourceUrl: string } | null> {
  const slugs = buildFandomSlugCandidates(titles);
  if (slugs.length === 0) return null;

  const trySlug = async (slug: string): Promise<{ arcs: StoryArcEntry[]; sourceUrl: string } | null> => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4200);
    try {
      const apiBase = `https://${slug}.fandom.com/api.php`;
      const qUrl = `${apiBase}?action=query&titles=Story_Arcs|Story_arcs|List_of_Story_Arcs|Arcs|Anime_Arcs|Manga_Arcs&prop=extracts|info&inprop=url&explaintext=1&redirects=1&format=json`;
      const res = await fetch(qUrl, {
        signal: ctrl.signal,
        headers: { 'User-Agent': 'ProjectMusubi/1.2 (Academic Computational Thinking Project)' },
      });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        query?: { pages?: Record<string, { pageid?: number; title?: string; fullurl?: string; extract?: string; missing?: string }> };
      };
      const pages = Object.values(json?.query?.pages ?? {}).filter((p) => p && !p.missing && p.pageid);
      if (pages.length === 0) return null;

      for (const page of pages) {
        const pageUrl = page.fullurl || `https://${slug}.fandom.com/wiki/${encodeURIComponent(String(page.title || 'Story_Arcs').replace(/\s+/g, '_'))}`;
        if (page.extract && page.extract.trim().length >= 80) {
          const arcs = extractArcsFromWikiExtract(page.extract, mediaType, 'fandom', pageUrl);
          if (arcs.length > 0) return { arcs, sourceUrl: pageUrl };
        }
        // Fallback: parse HTML if Fandom's TextExtracts extension isn't enabled or returns empty on tables
        const pUrl = `${apiBase}?action=parse&page=${encodeURIComponent(String(page.title || 'Story_Arcs'))}&prop=text&format=json`;
        const pRes = await fetch(pUrl, {
          signal: ctrl.signal,
          headers: { 'User-Agent': 'ProjectMusubi/1.2 (Academic Computational Thinking Project)' },
        });
        if (pRes.ok) {
          const pJson = (await pRes.json()) as { parse?: { text?: { '*'?: string } } };
          const rawHtml = pJson?.parse?.text?.['*'] || '';
          if (rawHtml.length > 100) {
            const plain = fandomHtmlToExtractText(rawHtml);
            const arcs = extractArcsFromWikiExtract(plain, mediaType, 'fandom', pageUrl);
            if (arcs.length > 0) return { arcs, sourceUrl: pageUrl };
          }
        }
      }
      return null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  for (const slug of slugs) {
    const hit = await trySlug(slug);
    if (hit && hit.arcs.length > 0) return hit;
  }
  return null;
}

/** Fetch public Story Arcs from Wikipedia MediaWiki API with strict title & media-context verification. */
async function fetchWikipediaArcs(
  titles: string[],
  mediaType: StoryArcMediaType
): Promise<{ arcs: StoryArcEntry[]; sourceUrl: string } | null> {
  const uniqueBaseTitles = [...new Set(titles.map(normalizeBaseTitle).filter((t) => t.length >= 2))];
  if (uniqueBaseTitles.length === 0) return null;

  const searchQueries: string[] = [];
  for (const base of uniqueBaseTitles.slice(0, 2)) {
    if (mediaType === 'manga') {
      searchQueries.push(`"${base}" manhwa`, `"${base}" manga`, `"${base}" light novel`);
    } else {
      searchQueries.push(`"${base}" anime`, `"${base}" manga`);
    }
  }

  for (const q of searchQueries) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4200);
    try {
      const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        q
      )}&srlimit=4&format=json&origin=*`;
      const sRes = await fetch(searchUrl, {
        signal: ctrl.signal,
        headers: { 'User-Agent': 'ProjectMusubi/1.2 (Academic Computational Thinking Project)' },
      });
      if (!sRes.ok) continue;
      const sJson = (await sRes.json()) as { query?: { search?: Array<{ pageid: number; title: string }> } };
      const hits = sJson?.query?.search ?? [];
      // Strictly verify the Wikipedia title matches our anime/manga (NEVER fall back blindly to hits[0])
      const best = hits.find((h) => isWikipediaTitleMatch(uniqueBaseTitles, h.title));
      if (!best) continue;

      const extractUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts|info&inprop=url&explaintext=1&pageids=${best.pageid}&format=json&origin=*`;
      const eRes = await fetch(extractUrl, {
        signal: ctrl.signal,
        headers: { 'User-Agent': 'ProjectMusubi/1.2 (Academic Computational Thinking Project)' },
      });
      if (!eRes.ok) continue;
      const eJson = (await eRes.json()) as {
        query?: { pages?: Record<string, { fullurl?: string; extract?: string }> };
      };
      const page = eJson?.query?.pages?.[String(best.pageid)];
      if (!page?.extract) continue;

      // Verify the article actually discusses anime/manga/manhwa/manhua/novel
      if (!/\b(anime|manga|manhwa|manhua|webtoon|light novel|shonen|shounen|seinen|shojo|shoujo|japanese)\b/i.test(page.extract.slice(0, 1400))) {
        continue;
      }

      const pageUrl = page.fullurl || `https://en.wikipedia.org/?curid=${best.pageid}`;
      const arcs = extractArcsFromWikiExtract(page.extract, mediaType, 'wikipedia', pageUrl);
      if (arcs.length > 0) {
        return { arcs, sourceUrl: pageUrl };
      }
    } catch {
      // Non-fatal fallback
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export async function fetchMediaStoryArcs(
  db: pg.Pool,
  input: {
    mediaType: StoryArcMediaType;
    externalId: number;
    title?: string;
    altTitle?: string;
    profileId?: string | null;
    totalUnits?: number | null;
  }
): Promise<MediaStoryArcsPayload> {
  const { mediaType, externalId, title = '', altTitle = '', profileId, totalUnits = null } = input;
  const candidateTitles = [title, altTitle].map((s) => s.trim()).filter((s) => s.length >= 2);

  const [cacheRes, commRes, progRes] = await Promise.all([
    db.query(
      "SELECT source, source_url, arcs FROM media_story_arcs_cache WHERE media_type=$1 AND external_id=$2 AND cache_ver >= $3 AND fetched_at > now() - interval '30 days'",
      [mediaType, externalId, STORY_ARCS_CACHE_VERSION]
    ),
    db.query(
      'SELECT id, arc_order, arc_title, range_label, premise, recap_summary, author_name, created_at FROM media_story_arcs_community WHERE media_type=$1 AND external_id=$2 ORDER BY arc_order ASC, id ASC LIMIT 60',
      [mediaType, externalId]
    ),
    profileId
      ? db.query(
          'SELECT media_type, external_id, title, image_url, current_unit, total_units, current_arc_title, memory_note, status, updated_at FROM user_media_progress WHERE profile_id=$1 AND media_type=$2 AND external_id=$3',
          [profileId, mediaType, externalId]
        )
      : Promise.resolve({ rowCount: 0, rows: [] }),
  ]);

  let wikiArcs: StoryArcEntry[] = [];
  let source: MediaStoryArcsPayload['source'] = 'none';
  let sourceUrl = '';

  if (cacheRes.rowCount && cacheRes.rows[0]) {
    const row = cacheRes.rows[0];
    wikiArcs = Array.isArray(row.arcs) ? (row.arcs as StoryArcEntry[]) : [];
    source = (row.source as MediaStoryArcsPayload['source']) || 'none';
    sourceUrl = String(row.source_url || '');
  } else if (candidateTitles.length > 0) {
    // Query Fandom Wiki and Wikipedia in parallel — pick whichever yields accurate, richer Story Arcs
    const [fandomRes, wikiRes] = await Promise.allSettled([
      fetchFandomArcs(candidateTitles, mediaType),
      fetchWikipediaArcs(candidateTitles, mediaType),
    ]);
    const fandomHit = fandomRes.status === 'fulfilled' ? fandomRes.value : null;
    const wikiHit = wikiRes.status === 'fulfilled' ? wikiRes.value : null;

    if (fandomHit && fandomHit.arcs.length > 0 && (!wikiHit || fandomHit.arcs.length >= 2 || fandomHit.arcs.length >= wikiHit.arcs.length)) {
      wikiArcs = fandomHit.arcs;
      source = 'fandom';
      sourceUrl = fandomHit.sourceUrl;
    } else if (wikiHit && wikiHit.arcs.length > 0) {
      wikiArcs = wikiHit.arcs;
      source = 'wikipedia';
      sourceUrl = wikiHit.sourceUrl;
    }

    await db
      .query(
        'INSERT INTO media_story_arcs_cache(media_type, external_id, title, source, source_url, arcs, cache_ver, fetched_at) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,now()) ON CONFLICT(media_type, external_id) DO UPDATE SET title=excluded.title, source=excluded.source, source_url=excluded.source_url, arcs=excluded.arcs, cache_ver=excluded.cache_ver, fetched_at=now()',
        [mediaType, externalId, candidateTitles[0].slice(0, 200), source, sourceUrl, JSON.stringify(wikiArcs), STORY_ARCS_CACHE_VERSION]
      )
      .catch(() => {});
  }

  const communityArcs: StoryArcEntry[] = commRes.rows.map((r: any) => ({
    id: `comm-${r.id}`,
    order: Number(r.arc_order || 1),
    title: String(r.arc_title || 'Story Arc'),
    rangeLabel: String(r.range_label || (mediaType === 'manga' ? 'Ch. ?' : 'Ep. ?')),
    premise: String(r.premise || ''),
    recapSummary: String(r.recap_summary || ''),
    source: 'community',
    author: String(r.author_name || 'Reader'),
    createdAt: r.created_at ? new Date(r.created_at).toISOString().slice(0, 10) : undefined,
  }));

  const merged = [...communityArcs, ...wikiArcs].sort((a, b) => a.order - b.order);
  const finalSource: MediaStoryArcsPayload['source'] =
    wikiArcs.length > 0 ? source : communityArcs.length > 0 ? 'community' : 'none';

  let progress: MediaProgressRecord | null = null;
  if (progRes.rowCount && progRes.rows[0]) {
    const p = progRes.rows[0];
    const resolvedTotal = totalUnits ?? (p.total_units !== null ? Number(p.total_units) : null);
    const curUnit = p.current_unit !== null ? Number(p.current_unit) : null;
    const updatedAt = p.updated_at ? new Date(p.updated_at).toISOString() : new Date().toISOString();
    const delta = computeCatchUpDelta({ currentUnit: curUnit, totalUnits: resolvedTotal, updatedAt });
    progress = {
      mediaType,
      externalId,
      title: String(p.title || candidateTitles[0] || ''),
      imageUrl: String(p.image_url || ''),
      currentUnit: curUnit,
      totalUnits: resolvedTotal,
      currentArcTitle: String(p.current_arc_title || ''),
      memoryNote: String(p.memory_note || ''),
      status: (p.status || 'in_progress') as MediaProgressRecord['status'],
      updatedAt,
      ...delta,
    };
  }

  return {
    mediaType,
    externalId,
    source: finalSource,
    sourceUrl,
    arcs: merged,
    progress,
  };
}
