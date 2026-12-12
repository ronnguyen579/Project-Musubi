import type { Pool } from 'pg';

export interface MediaCharacterItem {
  id: number;
  name: string;
  nativeName: string;
  role: 'MAIN' | 'SUPPORTING';
  imageUrl: string;
  voiceActor: string | null;
  earlyBio: string;
}

export interface EarlyCharacterRelation {
  fromId: number;
  fromName: string;
  toId: number;
  toName: string;
  label: string;
  labelVi: string;
}

export interface MediaCharactersPayload {
  mediaType: 'anime' | 'manga';
  externalId: number;
  source: string;
  characters: MediaCharacterItem[];
  relationships: EarlyCharacterRelation[];
}

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const CHAR_MEM_CACHE = new Map<string, { payload: MediaCharactersPayload; fetchedAt: number }>();
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const EMPTY_TTL_MS = 5 * 60 * 1000;

const SPOILER_BIO_RE =
  /\b(spoiler|dies\s+in|dies\s+at|was\s+killed|gets\s+killed|is\s+killed|murdered|betrays|betrayal|true\s+identity|secretly\s+the|turns\s+out\s+to\s+be|revealed\s+to\s+be|final\s+arc|final\s+battle|final\s+episode|final\s+chapter|epilogue|sacrifices\s+(himself|herself|themselves)|resurrected|after\s+the\s+timeskip|time[\s-]?skip|later\s+becomes\s+the\s+villain|real\s+antagonist|mastermind\s+behind)\b/i;

const META_LINE_RE = /^(age|height|weight|birthday|born|blood\s*type|zodiac|horoscope|hair|eyes|likes|dislikes|status|affiliation|occupation|va|voice\s*actor|seiyuu|first\s*appearance|debut|relatives|family|alias|aliases|nickname|nicknames|gender|species|race|rank|bounty|weapon|magic|quirk|stand|devil\s*fruit)\s*:/i;

const RELATION_PATTERNS: Array<{ re: RegExp; label: string; labelVi: string }> = [
  { re: /\b(childhood\s+friends?)\b/i, label: 'Childhood Friend', labelVi: 'Bạn thuở nhỏ' },
  { re: /\b(partner|partners|co-pilot|sidekick)\b/i, label: 'Partner', labelVi: 'Cộng sự' },
  { re: /\b(crewmate|crewmates|crew\s+member|fellow\s+crew|shipmate|aboard\s+the)\b/i, label: 'Crewmate', labelVi: 'Đồng đội chung tàu' },
  { re: /\b(older\s+brother|younger\s+brother|older\s+sister|younger\s+sister|twin|siblings?|brother|sister)\b/i, label: 'Sibling', labelVi: 'Anh / Chị / Em' },
  { re: /\b(mentor|teacher|sensei|master|instructor|apprentice|student|disciple)\b/i, label: 'Mentor / Student', labelVi: 'Thầy / Trò' },
  { re: /\b(rival|rivals|rivalry|competitor)\b/i, label: 'Rival', labelVi: 'Đối thủ' },
  { re: /\b(classmate|classmates|schoolmate|club\s+member|fellow\s+student)\b/i, label: 'Classmate', labelVi: 'Bạn cùng lớp' },
  { re: /\b(teammate|teammates|squadmate|party\s+member|guild\s+member|comrade)\b/i, label: 'Teammate', labelVi: 'Đồng đội' },
  { re: /\b(captain|leader|commander|boss|chief)\b/i, label: 'Leader / Member', labelVi: 'Đội trưởng / Thành viên' },
  { re: /\b(best\s+friend|close\s+friend|friends?|companion|companions)\b/i, label: 'Companion / Friend', labelVi: 'Bạn đồng hành' },
  { re: /\b(father|mother|parent|son|daughter|guardian|adopted|caretaker)\b/i, label: 'Family / Guardian', labelVi: 'Gia đình / Người bảo hộ' },
  { re: /\b(husband|wife|fianc[eé]e?|boyfriend|girlfriend|crush|love\s+interest)\b/i, label: 'Close Bond', labelVi: 'Tình cảm gắn bó' },
  { re: /\b(co-?worker|colleague|assistant|secretary|butler|maid)\b/i, label: 'Colleague', labelVi: 'Đồng nghiệp' },
];

/**
 * Extracts a safe 1-2 sentence early-story premise bio from an AniList character description,
 * stripping all ~!...!~ spoiler blocks, stat tables, and late-story spoiler sentences.
 */
export function extractEarlyPremiseBio(rawDesc: string | null | undefined): string {
  if (!rawDesc) return '';
  // 1) Remove AniList spoiler tags completely
  const noSpoilers = String(rawDesc)
    .replace(/~!([\s\S]*?)!~/g, ' ')
    .replace(/img\d*\([^)]*\)/gi, ' ')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/<[^>]+>/g, ' ');

  // 2) Filter out metadata key:value header lines (Age:, Height:, Status: Deceased, etc.)
  const cleanLines = noSpoilers
    .split(/\r?\n/)
    .map((ln) => ln.replace(/^[\s\-*•_#>`]+/, '').replace(/[*_~`]/g, '').trim())
    .filter((ln) => ln.length > 0 && !META_LINE_RE.test(ln) && !/^\(?source:/i.test(ln));

  const prose = cleanLines.join(' ').replace(/\s+/g, ' ').trim();
  if (!prose) return '';

  const guarded = prose.replace(/\b(Mr|Mrs|Ms|Dr|Prof|St|vs|No)\./gi, '$1<DOT>');
  const rawSentences = guarded.split(/(?<=[.!?])\s+(?=[A-Z0-9"“'])/);

  const safe: string[] = [];
  for (const chunk of rawSentences) {
    const s = chunk.replace(/<DOT>/g, '.').trim();
    if (s.length < 18) continue;
    if (SPOILER_BIO_RE.test(s)) continue;
    safe.push(s);
    if (safe.length >= 2 || safe.join(' ').length >= 165) break;
  }

  const out = safe.join(' ').trim();
  if (out.length <= 220) return out;
  return out.slice(0, 217).replace(/\s+\S*$/, '') + '…';
}

function getCharacterNameTokens(fullName: string): string[] {
  const cleaned = fullName.replace(/[^a-zA-Z0-9\s'-]/g, ' ').trim();
  const parts = cleaned.split(/\s+/).filter((p) => p.length >= 3);
  const tokens = new Set<string>();
  if (cleaned.length >= 3) tokens.add(cleaned.toLowerCase());
  for (const p of parts) {
    // Skip ultra-common honorifics/short words
    if (/^(the|and|von|san|kun|chan|sama|lord|lady|king|queen)$/i.test(p)) continue;
    tokens.add(p.toLowerCase());
  }
  return [...tokens];
}

function mentionsCharacter(textLower: string, nameTokens: string[]): boolean {
  for (const tok of nameTokens) {
    const re = new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (re.test(textLower)) return true;
  }
  return false;
}

/**
 * Infers spoiler-free early-story character relationships purely from safe opening bios
 * and the work's official synopsis (no late-story spoiler leaks).
 */
export function inferEarlyRelationships(
  characters: MediaCharacterItem[],
  synopsis = ''
): EarlyCharacterRelation[] {
  if (characters.length < 2) return [];

  const tokensById = new Map<number, string[]>();
  for (const c of characters) {
    tokensById.set(c.id, getCharacterNameTokens(c.name));
  }

  const edges: EarlyCharacterRelation[] = [];
  const seenPairs = new Set<string>();
  const addEdge = (a: MediaCharacterItem, b: MediaCharacterItem, label: string, labelVi: string) => {
    if (a.id === b.id) return;
    const key = a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`;
    if (seenPairs.has(key)) return;
    seenPairs.add(key);
    edges.push({
      fromId: a.id,
      fromName: a.name,
      toId: b.id,
      toName: b.name,
      label,
      labelVi,
    });
  };

  // 1) Scan each character's spoiler-free earlyBio for mentions of other cast members + relationship cue
  for (const src of characters) {
    if (!src.earlyBio) continue;
    const bioLower = src.earlyBio.toLowerCase();
    for (const dst of characters) {
      if (src.id === dst.id) continue;
      const dstTokens = tokensById.get(dst.id) ?? [];
      if (!mentionsCharacter(bioLower, dstTokens)) continue;

      let matchedRel: { label: string; labelVi: string } | null = null;
      for (const pat of RELATION_PATTERNS) {
        if (pat.re.test(src.earlyBio)) {
          matchedRel = { label: pat.label, labelVi: pat.labelVi };
          break;
        }
      }
      addEdge(
        src,
        dst,
        matchedRel?.label ?? 'Early-Story Bond',
        matchedRel?.labelVi ?? 'Mối liên hệ đầu truyện'
      );
      if (edges.length >= 8) return edges;
    }
  }

  // 2) Scan official synopsis sentences where 2 cast members co-occur
  if (synopsis && edges.length < 6) {
    const cleanSyn = extractEarlyPremiseBio(synopsis) || synopsis.slice(0, 600);
    const synSentences = cleanSyn.split(/(?<=[.!?])\s+/);
    for (const sent of synSentences) {
      if (SPOILER_BIO_RE.test(sent)) continue;
      const sentLower = sent.toLowerCase();
      const present = characters.filter((c) => mentionsCharacter(sentLower, tokensById.get(c.id) ?? []));
      if (present.length < 2) continue;

      let matchedRel: { label: string; labelVi: string } | null = null;
      for (const pat of RELATION_PATTERNS) {
        if (pat.re.test(sent)) {
          matchedRel = { label: pat.label, labelVi: pat.labelVi };
          break;
        }
      }
      for (let i = 0; i < present.length - 1 && edges.length < 8; i++) {
        addEdge(
          present[i],
          present[i + 1],
          matchedRel?.label ?? 'Opening Premise Pair',
          matchedRel?.labelVi ?? 'Cặp nhân vật mở đầu'
        );
      }
    }
  }

  // 3) If still empty and multiple MAIN characters exist, link lead protagonist to co-leads as Main Cast
  const mains = characters.filter((c) => c.role === 'MAIN');
  if (edges.length === 0 && mains.length >= 2) {
    const lead = mains[0];
    for (let i = 1; i < Math.min(mains.length, 4); i++) {
      addEdge(lead, mains[i], 'Main Cast Co-Lead', 'Tuyến nhân vật chính');
    }
  }

  return edges;
}

async function fetchCharactersFromAniList(
  mediaType: 'anime' | 'manga',
  externalId: number,
  synopsis: string
): Promise<MediaCharactersPayload | null> {
  const isAnime = mediaType === 'anime';
  const query = isAnime
    ? `query ($idMal: Int) {
        Media(idMal: $idMal, type: ANIME) {
          id
          characters(sort: [ROLE, FAVOURITES_DESC], perPage: 10) {
            edges {
              role
              voiceActors(language: JAPANESE, sort: RELEVANCE) { name { full } }
              node {
                id
                name { full native }
                image { large }
                description(asHtml: false)
              }
            }
          }
        }
      }`
    : `query ($id: Int) {
        Media(id: $id, type: MANGA) {
          id
          characters(sort: [ROLE, FAVOURITES_DESC], perPage: 10) {
            edges {
              role
              node {
                id
                name { full native }
                image { large }
                description(asHtml: false)
              }
            }
          }
        }
      }`;

  const res = await fetch(ANILIST_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      query,
      variables: isAnime ? { idMal: externalId } : { id: externalId },
    }),
    signal: AbortSignal.timeout(6500),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as any;
  const edges = json?.data?.Media?.characters?.edges;
  if (!Array.isArray(edges) || !edges.length) return null;

  const characters: MediaCharacterItem[] = [];
  const seenIds = new Set<number>();
  for (const e of edges) {
    const roleRaw = String(e?.role || '').toUpperCase();
    if (roleRaw !== 'MAIN' && roleRaw !== 'SUPPORTING') continue;
    const node = e?.node;
    const id = Number(node?.id);
    const name = String(node?.name?.full || '').trim();
    if (!Number.isInteger(id) || id <= 0 || !name || seenIds.has(id)) continue;
    seenIds.add(id);
    const va = Array.isArray(e?.voiceActors) && e.voiceActors[0]?.name?.full ? String(e.voiceActors[0].name.full) : null;
    characters.push({
      id,
      name,
      nativeName: String(node?.name?.native || ''),
      role: roleRaw === 'MAIN' ? 'MAIN' : 'SUPPORTING',
      imageUrl: String(node?.image?.large || ''),
      voiceActor: va,
      earlyBio: extractEarlyPremiseBio(node?.description),
    });
    if (characters.length >= 8) break;
  }

  if (!characters.length) return null;

  return {
    mediaType,
    externalId,
    source: 'AniList',
    characters,
    relationships: inferEarlyRelationships(characters, synopsis),
  };
}

async function fetchAnimeCharactersFromJikan(
  malId: number,
  synopsis: string
): Promise<MediaCharactersPayload | null> {
  const res = await fetch(`https://api.jikan.moe/v4/anime/${malId}/characters`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(6500),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as any;
  const rows = json?.data;
  if (!Array.isArray(rows) || !rows.length) return null;

  const sorted = [...rows]
    .filter((r: any) => r?.character?.mal_id && (r.role === 'Main' || r.role === 'Supporting'))
    .sort((a: any, b: any) => {
      const ra = a.role === 'Main' ? 0 : 1;
      const rb = b.role === 'Main' ? 0 : 1;
      if (ra !== rb) return ra - rb;
      return Number(b.favorites ?? 0) - Number(a.favorites ?? 0);
    })
    .slice(0, 8);

  const characters: MediaCharacterItem[] = sorted.map((r: any) => {
    const jpVa = Array.isArray(r.voice_actors)
      ? r.voice_actors.find((v: any) => /japanese/i.test(String(v?.language || '')))
      : null;
    return {
      id: Number(r.character.mal_id),
      name: String(r.character.name || '').replace(/^([^,]+),\s*(.+)$/, '$2 $1').trim(),
      nativeName: '',
      role: r.role === 'Main' ? 'MAIN' : 'SUPPORTING',
      imageUrl: String(r.character.images?.webp?.image_url || r.character.images?.jpg?.image_url || ''),
      voiceActor: jpVa?.person?.name ? String(jpVa.person.name).replace(/^([^,]+),\s*(.+)$/, '$2 $1').trim() : null,
      earlyBio: '',
    };
  });

  if (!characters.length) return null;

  return {
    mediaType: 'anime',
    externalId: malId,
    source: 'Jikan',
    characters,
    relationships: inferEarlyRelationships(characters, synopsis),
  };
}

export async function fetchMediaCharacters(
  db: Pool | null,
  mediaType: 'anime' | 'manga',
  externalId: number,
  synopsis = ''
): Promise<MediaCharactersPayload> {
  const cacheKey = `${mediaType}:${externalId}`;
  const mem = CHAR_MEM_CACHE.get(cacheKey);
  if (mem) {
    const ttl = mem.payload.characters.length > 0 ? CACHE_TTL_MS : EMPTY_TTL_MS;
    if (Date.now() - mem.fetchedAt < ttl) return mem.payload;
  }

  if (db) {
    try {
      const cached = await db.query(
        "SELECT payload FROM media_characters_cache WHERE media_type=$1 AND external_id=$2 AND fetched_at > now() - interval '30 days'",
        [mediaType, externalId]
      );
      if (cached.rowCount && cached.rows[0]?.payload?.characters?.length > 0) {
        const payload = cached.rows[0].payload as MediaCharactersPayload;
        CHAR_MEM_CACHE.set(cacheKey, { payload, fetchedAt: Date.now() });
        return payload;
      }
    } catch {
      // Ignore cache error and fetch live
    }
  }

  let payload: MediaCharactersPayload | null = null;
  try {
    payload = await fetchCharactersFromAniList(mediaType, externalId, synopsis);
  } catch {
    // Fallback below
  }

  if (!payload && mediaType === 'anime') {
    try {
      payload = await fetchAnimeCharactersFromJikan(externalId, synopsis);
    } catch {
      // Fall through to empty payload
    }
  }

  const finalPayload: MediaCharactersPayload = payload ?? {
    mediaType,
    externalId,
    source: 'none',
    characters: [],
    relationships: [],
  };

  CHAR_MEM_CACHE.set(cacheKey, { payload: finalPayload, fetchedAt: Date.now() });

  if (db && finalPayload.characters.length > 0) {
    try {
      await db.query(
        `INSERT INTO media_characters_cache (media_type, external_id, payload, fetched_at)
         VALUES ($1, $2, $3::jsonb, now())
         ON CONFLICT (media_type, external_id) DO UPDATE SET payload = excluded.payload, fetched_at = excluded.fetched_at`,
        [mediaType, externalId, JSON.stringify(finalPayload)]
      );
    } catch {
      // Best-effort cache persistence
    }
  }

  return finalPayload;
}
