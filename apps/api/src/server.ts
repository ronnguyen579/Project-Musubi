import { isVisualStyleTag, getAnimeVisualStyles, isHentaiAnime, isNsfwAnime, isNsfwTag, normalizeAnimeType } from '@animatch/shared';
import dotenv from 'dotenv';
dotenv.config({path:fileURLToPath(new URL('../../../.env',import.meta.url))});
import Fastify from 'fastify';
import cors from '@fastify/cors';
import pg from 'pg';
import { createHash, createPublicKey, randomBytes, randomUUID, scryptSync, timingSafeEqual, verify as cryptoVerify } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { AniMatchEngine, bayesianQuality, computeTasteSignals, MODE_WEIGHTS, synthesizeSeerExplanation } from '@animatch/engine';
import { fetchAnimeReviewsForSeer } from './seerReviews.js';
import { fetchMediaCharacters } from './characters.js';
import { computeCatchUpDelta, fetchMediaStoryArcs } from './storyArcs.js';
import {
 createBuiltinCaptchaChallenge,
 deliverOtpEmail,
 generateSixDigitOtp,
 getAuthSecurityConfig,
 hashOtpCode,
 isGmailAddress,
 verifyOtpCodeHash,
 verifyRecaptchaSubmission,
} from './authSecurity.js';
import {buildTitleIndex,datasetMissing,sequelHint,titlePrerequisites} from './franchiseGate.js';
import type { Anime, Profile, Action, YomiAction, YomiFormat, YomiReview, PlayReview, PlayNicheCollection } from '@animatch/shared';
import { z } from 'zod';
import { getAnimeMedia } from './media.js';
import { fetchFranchiseRelations, isPrerequisiteRelation, missingPrequels, type Relation } from './anilist.js';
import { loadVisualEmbeddingsFromDisk } from './visualEmbeddings.js';
import { buildCatalogOptions, queryCatalog } from './catalog.js';
import { buildYomiBridge, extractAnimeTasteDna } from './musubi.js';
import {
 buildOtoBridge,
 discoverItunesJpTracks,
 fetchDiverseJapaneseMusicCatalog,
 fetchOtoTrackLyrics,
 fetchOtoTrackPreview,
 findOtoTrackById,
 isAllowedOtoAudioUrl,
 upsertOtoTracks,
 type DomainFeedbackRow,
} from './oto.js';
import {
 buildPlayBridge,
 enrichVndbReleaseLinks,
 fetchDiverseVndbCatalog,
 fetchPlayVnDetail,
 fetchVndbUserLabels,
 fetchVndbUserShelfItems,
 getPlayItemReviews,
 resolvePlayTrailer,
 upsertVisualNovels,
} from './play.js';
import { buildTabiBridge, findTabiSpotById } from './tabi.js';
const db=new pg.Pool({connectionString:process.env.DATABASE_URL, max:20, idleTimeoutMillis:30_000, connectionTimeoutMillis:10_000});
const app=Fastify({
 logger:{
  redact:{
   paths:['req.headers.authorization','req.headers.cookie','req.body.password','req.body.currentPassword','req.body.newPassword','req.body.credential'],
   censor:'[REDACTED]',
  },
 },
 bodyLimit:1024*512,
});
const normalizeOrigin=(v:string)=>v.trim().replace(/\/+$/,'').toLowerCase();
const rawWebOrigins=(process.env.WEB_ORIGIN||'').split(',').map(normalizeOrigin).filter(v=>v&&v!=='*');
const hasConfiguredOrigins=rawWebOrigins.length>0;
const allowedOrigins=new Set(hasConfiguredOrigins?rawWebOrigins:['http://localhost:5173','http://127.0.0.1:5173']);
await app.register(cors,{
 origin:(origin,cb)=>{
  if(!origin)return cb(null,true);
  const norm=normalizeOrigin(origin);
  if(allowedOrigins.has(norm))return cb(null,true);
  return cb(null,false);
 },
 credentials:true,
});
// Security headers on all API responses (no rate-limit plugin required)
app.addHook('onSend',async(req,reply,payload)=>{
 const isHttps=req.headers['x-forwarded-proto']==='https'||process.env.NODE_ENV==='production';
 reply.header('X-Content-Type-Options','nosniff');
 reply.header('X-Frame-Options','DENY');
 reply.header('Referrer-Policy','strict-origin-when-cross-origin');
 reply.header('Permissions-Policy','camera=(), microphone=(), geolocation=()');
 reply.header('Cross-Origin-Resource-Policy','same-site');
 if(isHttps)reply.header('Strict-Transport-Security','max-age=31536000; includeSubDomains');
 if(req.url.startsWith('/api/auth/')||req.url.startsWith('/api/account')||req.url.startsWith('/api/profile')){
  reply.header('Cache-Control','no-store');
 }
 return payload;
});
// CSRF protection for mutating API requests using Sec-Fetch-Site & Origin validation
app.addHook('onRequest',async(req,reply)=>{
 if(!req.url.startsWith('/api/'))return;
 if(req.method==='GET'||req.method==='HEAD'||req.method==='OPTIONS')return;
 const fetchSite=String(req.headers['sec-fetch-site']||'').toLowerCase();
 const originHeader=typeof req.headers.origin==='string'?normalizeOrigin(req.headers.origin):'';
 if(fetchSite==='cross-site'&&(!originHeader||!allowedOrigins.has(originHeader))){
  reply.code(403).send({error:'Yêu cầu cross-site không được phép (CSRF protection).'});
  return;
 }
 if(originHeader&&hasConfiguredOrigins&&fetchSite!=='same-origin'){
  const fwdHost=String(req.headers['x-forwarded-host']||req.headers.host||'').split(',')[0].trim().toLowerCase();
  const sameHostOrigin=fwdHost?`https://${fwdHost}`:'';
  if(!allowedOrigins.has(originHeader)&&originHeader!==sameHostOrigin){
   reply.code(403).send({error:'Origin không nằm trong danh sách cho phép.'});
   return;
  }
 }
});
const genres=z.array(z.string().trim().min(1).max(70)).max(150);
const lengthSchema=z.enum(['all','one','short','medium','long','epic']);
const profileBody=z.object({displayName:z.string().max(60).default('Anime Explorer'), mode:z.enum(['eyecandy','content','lapsed']).default('content'), genres:genres.default([]), themes:genres.default([]), demographics:genres.default([]), artstyles:genres.default([]),lengthPreference:lengthSchema.default('all'),pastGenres:genres.default([]),exploreGenres:genres.default([]),excludedGenres:genres.default([]),excludedThemes:genres.default([]),watchedAnimeIds:z.array(z.number().int().positive()).max(100).optional(),nsfwEnabled:z.boolean().default(false),onboardingCompleted:z.boolean().optional()});
const feedbackBody=z.object({animeId:z.number().int().positive(),action:z.enum(['like','pass','watched'])});
const recomQuery=z.object({size:z.coerce.number().int().min(1).max(24).default(8),lambda:z.coerce.number().min(0).max(1).default(.75)});
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const upgradeMalImage=(url?:string|null)=>url?url.replace(/^https:\/\/(?:cdn\.)?myanimelist\.net(\/images\/anime\/\d+\/\d+)t?\.(jpg|webp)$/i,'https://cdn.myanimelist.net$1l.$2'):'';
const rowAnime=(r:any):Anime=>({id:r.id,title:r.title,titleEnglish:r.title_english,type:normalizeAnimeType(r.type),year:r.year,score:r.score,scoredBy:r.scored_by??null,popularity:r.popularity,episodes:r.episodes,status:r.status||'',airedFrom:r.aired_from?String(r.aired_from instanceof Date?r.aired_from.toISOString().slice(0,10):r.aired_from).slice(0,10):null,genres:r.genres||[],themes:r.themes||[],demographics:r.demographics||[],studios:r.studios||[],synopsis:r.synopsis,imageUrl:upgradeMalImage(r.image_url),bannerUrl:r.banner_url||'',artstyles:r.artstyle_tags||[],visualTags:r.visual_tags||[],visualPalette:r.visual_palette||[],entryId:r.entry_id,prereqId:r.prereq_id,franchiseIds:Array.isArray(r.franchise_ids)?r.franchise_ids:[]});
// Apply base schema + backward-compatible migrations automatically so fresh PostgreSQL containers never crash with 42P01.
const schemaSqlPath=fileURLToPath(new URL('../../../database/schema.sql',import.meta.url));
if(existsSync(schemaSqlPath)){
 await db.query(readFileSync(schemaSqlPath,'utf8'));
}
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS episodes INTEGER");
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT ''");
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS aired_from DATE");
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS scored_by INTEGER");
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS banner_url TEXT NOT NULL DEFAULT ''");
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS visual_palette TEXT[] NOT NULL DEFAULT '{}'");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS length_preference TEXT NOT NULL DEFAULT 'all'");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS past_genres TEXT[] NOT NULL DEFAULT '{}'");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS explore_genres TEXT[] NOT NULL DEFAULT '{}'");
await db.query("ALTER TABLE IF EXISTS interactions ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'swipe'");
await db.query("CREATE TABLE IF NOT EXISTS reentry_queue (profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,anime_id INTEGER NOT NULL REFERENCES anime(id),eligible_after BIGINT NOT NULL DEFAULT 0,created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(profile_id,anime_id))");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'content'");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS demographics TEXT[] NOT NULL DEFAULT '{}'");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS nsfw_enabled BOOLEAN NOT NULL DEFAULT false");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT false");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS tutorial_completed BOOLEAN NOT NULL DEFAULT false");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS last_seen_changelog_version TEXT NOT NULL DEFAULT ''");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS excluded_genres TEXT[] NOT NULL DEFAULT '{}'");
await db.query("ALTER TABLE IF EXISTS profiles ADD COLUMN IF NOT EXISTS excluded_themes TEXT[] NOT NULL DEFAULT '{}'");
await db.query("ALTER TABLE IF EXISTS anime ADD COLUMN IF NOT EXISTS demographics TEXT[] NOT NULL DEFAULT '{}'");
await db.query("CREATE TABLE IF NOT EXISTS anilist_relation_cache (anime_id INTEGER PRIMARY KEY REFERENCES anime(id) ON DELETE CASCADE, relations JSONB NOT NULL DEFAULT '[]'::jsonb, fetched_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS external_watched (profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, mal_id INTEGER NOT NULL CHECK (mal_id>0), title TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(profile_id,mal_id))");
await db.query("CREATE TABLE IF NOT EXISTS anime_media_cache (anime_id INTEGER PRIMARY KEY REFERENCES anime(id) ON DELETE CASCADE, payload JSONB NOT NULL, fetched_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS anime_reviews_cache (anime_id INTEGER PRIMARY KEY REFERENCES anime(id) ON DELETE CASCADE, reviews JSONB NOT NULL DEFAULT '[]'::jsonb, source TEXT NOT NULL DEFAULT 'AniList', fetched_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS media_characters_cache (media_type TEXT NOT NULL CHECK (media_type IN ('anime','manga')), external_id INTEGER NOT NULL, payload JSONB NOT NULL DEFAULT '{}'::jsonb, fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (media_type, external_id))");
await db.query("CREATE TABLE IF NOT EXISTS media_story_arcs_cache (media_type TEXT NOT NULL CHECK (media_type IN ('anime','manga')), external_id INTEGER NOT NULL, title TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'none', source_url TEXT NOT NULL DEFAULT '', arcs JSONB NOT NULL DEFAULT '[]'::jsonb, cache_ver INTEGER NOT NULL DEFAULT 2, fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (media_type, external_id))");
await db.query("ALTER TABLE IF EXISTS media_story_arcs_cache ADD COLUMN IF NOT EXISTS cache_ver INTEGER NOT NULL DEFAULT 1");
await db.query("CREATE TABLE IF NOT EXISTS media_story_arcs_community (id BIGSERIAL PRIMARY KEY, profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, media_type TEXT NOT NULL CHECK (media_type IN ('anime','manga')), external_id INTEGER NOT NULL, arc_order INTEGER NOT NULL DEFAULT 1, arc_title TEXT NOT NULL, range_label TEXT NOT NULL DEFAULT '', premise TEXT NOT NULL DEFAULT '', recap_summary TEXT NOT NULL, author_name TEXT NOT NULL DEFAULT 'Reader', created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS user_media_progress (profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, media_type TEXT NOT NULL CHECK (media_type IN ('anime','manga')), external_id INTEGER NOT NULL, title TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL DEFAULT '', current_unit INTEGER, total_units INTEGER, current_arc_title TEXT NOT NULL DEFAULT '', memory_note TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','on_hold','completed','dropped')), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (profile_id, media_type, external_id))");
await db.query("CREATE TABLE IF NOT EXISTS musubi_yomi_cache (cache_key TEXT PRIMARY KEY, payload JSONB NOT NULL, fetched_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS musubi_yomi_feedback (id BIGSERIAL PRIMARY KEY, profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, yomi_id INTEGER NOT NULL CHECK (yomi_id > 0), action TEXT NOT NULL CHECK (action IN ('want','pass','read')), format TEXT NOT NULL DEFAULT 'MANGA', title TEXT NOT NULL DEFAULT '', genres TEXT[] NOT NULL DEFAULT '{}', themes TEXT[] NOT NULL DEFAULT '{}', image_url TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS musubi_yomi_reviews (id BIGSERIAL PRIMARY KEY, profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, yomi_id INTEGER NOT NULL CHECK (yomi_id > 0), author_name TEXT NOT NULL DEFAULT 'Reader', score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 100), summary TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS musubi_domain_feedback (id BIGSERIAL PRIMARY KEY, profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, domain TEXT NOT NULL CHECK (domain IN ('oto','play','tabi')), item_id TEXT NOT NULL, action TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', tags TEXT[] NOT NULL DEFAULT '{}', meta JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS musubi_play_reviews (id BIGSERIAL PRIMARY KEY, profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, vn_id TEXT NOT NULL, author_name TEXT NOT NULL DEFAULT 'Player', recommended BOOLEAN NOT NULL DEFAULT true, score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 100), hours_played INTEGER, axes JSONB NOT NULL DEFAULT '{}'::jsonb, summary TEXT NOT NULL, has_spoiler BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS visual_novels (id TEXT PRIMARY KEY, title TEXT NOT NULL, title_original TEXT NOT NULL DEFAULT '', year INTEGER, score DOUBLE PRECISION, vote_count INTEGER NOT NULL DEFAULT 0, length_code INTEGER NOT NULL DEFAULT 3, length_label TEXT NOT NULL DEFAULT 'Medium (10–30h)', platforms TEXT[] NOT NULL DEFAULT '{}', genres TEXT[] NOT NULL DEFAULT '{}', themes TEXT[] NOT NULL DEFAULT '{}', developers TEXT[] NOT NULL DEFAULT '{}', olang TEXT NOT NULL DEFAULT 'ja', has_vietnamese BOOLEAN NOT NULL DEFAULT false, hook TEXT NOT NULL DEFAULT '', synopsis TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL DEFAULT '', hero_image_url TEXT NOT NULL DEFAULT '', screenshots JSONB NOT NULL DEFAULT '[]'::jsonb, vndb_url TEXT NOT NULL DEFAULT '', steam_app_id INTEGER, store_url TEXT NOT NULL DEFAULT '', nsfw BOOLEAN NOT NULL DEFAULT false, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS musubi_play_review_cache (vn_id TEXT PRIMARY KEY, reviews JSONB NOT NULL DEFAULT '[]'::jsonb, total_available INTEGER NOT NULL DEFAULT 0, fetched_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS oto_tracks (id TEXT PRIMARY KEY, title TEXT NOT NULL, artist TEXT NOT NULL, album TEXT NOT NULL DEFAULT '', year INTEGER NOT NULL DEFAULT 2020, music_genres TEXT[] NOT NULL DEFAULT '{}', moods TEXT[] NOT NULL DEFAULT '{}', era TEXT NOT NULL DEFAULT '2020s', bpm_feel TEXT NOT NULL DEFAULT '112 BPM', bpm INTEGER NOT NULL DEFAULT 112, camelot_key TEXT NOT NULL DEFAULT '8A', energy DOUBLE PRECISION NOT NULL DEFAULT 0.6, visual_affinities TEXT[] NOT NULL DEFAULT '{}', anime_dna_hints TEXT[] NOT NULL DEFAULT '{}', cultural_story TEXT NOT NULL DEFAULT '', song_meaning TEXT, is_instrumental BOOLEAN NOT NULL DEFAULT false, preview_url TEXT, artwork_url TEXT NOT NULL DEFAULT '', apple_music_url TEXT, source TEXT NOT NULL DEFAULT 'itunes-jp', updated_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS musubi_play_collections (id TEXT PRIMARY KEY, profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, curator_name TEXT NOT NULL DEFAULT 'Curator', title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', niche_tags TEXT[] NOT NULL DEFAULT '{}', item_ids TEXT[] NOT NULL DEFAULT '{}', source_kind TEXT NOT NULL DEFAULT 'animatch', source_url TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("ALTER TABLE IF EXISTS musubi_play_collections ADD COLUMN IF NOT EXISTS source_kind TEXT NOT NULL DEFAULT 'animatch'");
await db.query("ALTER TABLE IF EXISTS musubi_play_collections ADD COLUMN IF NOT EXISTS source_url TEXT NOT NULL DEFAULT ''");
await db.query("CREATE TABLE IF NOT EXISTS user_accounts (id UUID PRIMARY KEY, email TEXT NOT NULL, auth_provider TEXT NOT NULL DEFAULT 'local' CHECK (auth_provider IN ('local','google')), password_hash TEXT, google_sub TEXT UNIQUE, avatar_url TEXT NOT NULL DEFAULT '', bio TEXT NOT NULL DEFAULT '', banner_color TEXT NOT NULL DEFAULT '#d94c3a', profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("ALTER TABLE IF EXISTS user_accounts ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'local'");
await db.query("UPDATE user_accounts SET auth_provider='google' WHERE google_sub IS NOT NULL AND password_hash IS NULL AND auth_provider='local'");
await db.query("ALTER TABLE IF EXISTS user_accounts DROP CONSTRAINT IF EXISTS user_accounts_email_key");
await db.query("CREATE UNIQUE INDEX IF NOT EXISTS user_accounts_email_provider_uniq ON user_accounts(email, auth_provider)");
await db.query("ALTER TABLE IF EXISTS user_accounts ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT ''");
await db.query("ALTER TABLE IF EXISTS user_accounts ADD COLUMN IF NOT EXISTS banner_color TEXT NOT NULL DEFAULT '#d94c3a'");
await db.query("ALTER TABLE IF EXISTS user_accounts ADD COLUMN IF NOT EXISTS theme TEXT NOT NULL DEFAULT 'dark'");
await db.query("ALTER TABLE IF EXISTS user_accounts ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'default'");
await db.query("CREATE TABLE IF NOT EXISTS auth_email_otps (challenge_id UUID PRIMARY KEY, email TEXT NOT NULL, auth_provider TEXT NOT NULL CHECK (auth_provider IN ('local','google')), purpose TEXT NOT NULL CHECK (purpose IN ('login','register','google')), code_hash TEXT NOT NULL, payload JSONB NOT NULL DEFAULT '{}'::jsonb, attempts INTEGER NOT NULL DEFAULT 0, expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS user_sessions (token_hash TEXT PRIMARY KEY, account_id UUID NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE, profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS user_library_folders (id UUID PRIMARY KEY, profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, domain TEXT NOT NULL CHECK (domain IN ('anime','yomi','play','tabi','oto')), name TEXT NOT NULL, category TEXT NOT NULL DEFAULT '', color TEXT NOT NULL DEFAULT '#d94c3a', position INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
await db.query("CREATE TABLE IF NOT EXISTS user_library_folder_items (folder_id UUID NOT NULL REFERENCES user_library_folders(id) ON DELETE CASCADE, item_id TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', subtitle TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL DEFAULT '', meta JSONB NOT NULL DEFAULT '{}'::jsonb, position INTEGER NOT NULL DEFAULT 0, added_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (folder_id, item_id))");
const rows=await db.query('SELECT * FROM anime ORDER BY id');
const catalog=rows.rows.map(rowAnime);
if(catalog.length===0){
 app.log.warn('Bảng anime đang trống! Hãy chạy "npm run db:import" và "npm run hentai:import" để nạp dữ liệu.');
}
const engine=new AniMatchEngine(catalog);
const titleIndex=buildTitleIndex(catalog);
// Hydrate local AniList franchise graph from anilist_enriched.jsonl + PostgreSQL cache
// so multi-season / sequel locking works strictly and immediately even offline.
const localRelations=new Map<number,Relation[]>();
const anilistJsonl=fileURLToPath(new URL('../../../anilist_enriched.jsonl',import.meta.url));
if(existsSync(anilistJsonl)){
 for(const line of readFileSync(anilistJsonl,'utf8').split(/\r?\n/)){
  if(!line.trim())continue;
  try{
   const entry=JSON.parse(line);
   const malId=Number(entry?.mal_id);
   const edges=entry?.data?.relations?.edges;
   if(!Number.isInteger(malId)||malId<=0||!Array.isArray(edges))continue;
   const rels:Relation[]=edges.filter((x:any)=>x?.node).map((x:any)=>({
    idMal:Number.isInteger(x.node.idMal)&&x.node.idMal>0?x.node.idMal:null,
    title:String(x.node.title?.english||x.node.title?.romaji||'Unknown prequel'),
    relationType:String(x.relationType||'UNKNOWN')
   }));
   localRelations.set(malId,rels);
  }catch{}
 }
}
const cachedRelRows=await db.query('SELECT anime_id,relations FROM anilist_relation_cache');
for(const row of cachedRelRows.rows){
 if(Array.isArray(row.relations))localRelations.set(Number(row.anime_id),row.relations);
}
const prequelIdMap=new Map<number,number[]>();
for(const a of catalog){
 const reqs=new Set<number>(titlePrerequisites(a,catalog,titleIndex));
 for(const r of localRelations.get(a.id)??[]){
  if(isPrerequisiteRelation(r.relationType)&&r.idMal&&r.idMal!==a.id)reqs.add(r.idMal);
 }
 if(reqs.size)prequelIdMap.set(a.id,[...reqs]);
}
const franchiseLinkCount=engine.loadFranchisePrequels(prequelIdMap);
const embBin=fileURLToPath(new URL('../../../data/visual_embeddings.f16.bin',import.meta.url));
const embMeta=fileURLToPath(new URL('../../../data/visual_embeddings_ids.json',import.meta.url));
const loadedVisual=loadVisualEmbeddingsFromDisk(embBin,embMeta);
const visualEmbeddingCount=engine.loadVisualEmbeddings(loadedVisual.embeddings);
app.log.info({anime:catalog.length,visualEmbeddings:visualEmbeddingCount,visualModel:loadedVisual.model,franchiseLinks:franchiseLinkCount,localRelations:localRelations.size},'Engine initialized');
const SESSION_COOKIE_NAME='animatch_sid';
const parseCookieToken=(cookieHeader?:string)=>{
 if(!cookieHeader)return '';
 for(const part of cookieHeader.split(';')){
  const idx=part.indexOf('=');
  if(idx<0)continue;
  if(part.slice(0,idx).trim()===SESSION_COOKIE_NAME){
   return decodeURIComponent(part.slice(idx+1).trim());
  }
 }
 return '';
};
const extractRequestToken=(req:any)=>{
 const fromCookie=parseCookieToken(req.headers.cookie);
 if(/^[a-f0-9]{64}$/.test(fromCookie))return fromCookie;
 const auth=req.headers.authorization??'';
 const fromHeader=auth.startsWith('Bearer ')?auth.slice(7):'';
 return /^[a-f0-9]{64}$/.test(fromHeader)?fromHeader:'';
};
const setSessionCookie=(req:any,reply:any,token:string)=>{
 const isSecure=req.headers['x-forwarded-proto']==='https'||process.env.NODE_ENV==='production';
 reply.header('Set-Cookie',`${SESSION_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${isSecure?'; Secure':''}`);
};
const clearSessionCookie=(req:any,reply:any)=>{
 const isSecure=req.headers['x-forwarded-proto']==='https'||process.env.NODE_ENV==='production';
 reply.header('Set-Cookie',`${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isSecure?'; Secure':''}`);
};

const PROFILE_CACHE_TTL_MS=60_000;
const profileCache=new Map<string,{row:any;account:{id:string;email:string;authProvider:'local'|'google';avatarUrl:string;bio:string;bannerColor:string;theme:string;language:string;hasPassword:boolean}|null;expiresAt:number}>();
const invalidateProfileCacheById=(profileId:string)=>{
 for(const [k,v] of profileCache)if(v.row?.id===profileId)profileCache.delete(k);
};
const hashPassword=(password:string)=>{
 const salt=randomBytes(16).toString('hex');
 return `${salt}:${scryptSync(password,salt,64).toString('hex')}`;
};
const verifyPassword=(password:string,stored:string)=>{
 const [salt,hex]=stored.split(':');
 if(!salt||!hex)return false;
 const derived=scryptSync(password,salt,64);
 const target=Buffer.from(hex,'hex');
 return derived.length===target.length&&timingSafeEqual(derived,target);
};
const getCachedProfile=async(tokenHash:string)=>{
 const now=Date.now();
 const hit=profileCache.get(tokenHash);
 if(hit&&hit.expiresAt>now)return hit;
 const sessionRes=await db.query('SELECT p.id,p.display_name,p.mode,p.genres,p.themes,p.demographics,p.artstyles,p.length_preference,p.past_genres,p.explore_genres,p.excluded_genres,p.excluded_themes,p.nsfw_enabled,p.onboarding_completed,p.tutorial_completed,p.last_seen_changelog_version,ua.id AS account_id,ua.email AS account_email,ua.auth_provider AS account_auth_provider,ua.avatar_url AS account_avatar,ua.bio AS account_bio,ua.banner_color AS account_banner_color,ua.theme AS account_theme,ua.language AS account_language,(ua.password_hash IS NOT NULL) AS account_has_password FROM user_sessions s JOIN profiles p ON p.id=s.profile_id JOIN user_accounts ua ON ua.id=s.account_id WHERE s.token_hash=$1',[tokenHash]);
 let row:any=null;
 let account:{id:string;email:string;authProvider:'local'|'google';avatarUrl:string;bio:string;bannerColor:string;theme:string;language:string;hasPassword:boolean}|null=null;
 if(sessionRes.rowCount){
  const r=sessionRes.rows[0];
  row=r;
  account={id:r.account_id,email:r.account_email,authProvider:r.account_auth_provider==='google'?'google':'local',avatarUrl:r.account_avatar||'',bio:r.account_bio||'',bannerColor:r.account_banner_color||'#d94c3a',theme:r.account_theme||'dark',language:r.account_language||'default',hasPassword:Boolean(r.account_has_password)};
 }else{
  const result=await db.query('SELECT id,display_name,mode,genres,themes,demographics,artstyles,length_preference,past_genres,explore_genres,excluded_genres,excluded_themes,nsfw_enabled,onboarding_completed,tutorial_completed,last_seen_changelog_version FROM profiles WHERE token_hash=$1',[tokenHash]);
  if(!result.rowCount)return null;
  row=result.rows[0];
 }
 if(profileCache.size>=1000){const first=profileCache.keys().next().value;if(first)profileCache.delete(first);}
 const entry={row,account,expiresAt:now+PROFILE_CACHE_TTL_MS};
 profileCache.set(tokenHash,entry);
 return entry;
};
app.addHook('onRequest', async(req,reply)=>{
 if(!req.url.startsWith('/api/')||req.url==='/api/health'||req.url==='/api/options'||req.url.startsWith('/api/onboarding/anime')||req.url.startsWith('/api/public/v1/')||/^\/api\/anime\/\d+\/(?:media|characters)(?:\?.*)?$/.test(req.url)||/^\/api\/musubi\/yomi\/\d+\/characters(?:\?.*)?$/.test(req.url)||(req.url==='/api/profile'&&req.method==='POST')||req.url==='/api/auth/config'||req.url==='/api/auth/captcha'||req.url==='/api/auth/register'||req.url==='/api/auth/login'||req.url==='/api/auth/google'||req.url==='/api/auth/verify-otp'||req.url==='/api/auth/resend-otp'||req.url==='/api/auth/logout')return;
 const token=extractRequestToken(req);if(!token){reply.code(401).send({error:'Vui lòng đăng nhập để tiếp tục'});return}
 const tokenHash=hash(token);
 const cached=await getCachedProfile(tokenHash);if(!cached){reply.code(401).send({error:'Phiên đăng nhập không hợp lệ hoặc đã hết hạn'});return}
 (req as any).profile=cached.row;(req as any).account=cached.account;(req as any).tokenHash=tokenHash;
});
const getProfile=(req:any):Profile=>{const x=req.profile;return {id:x.id,displayName:x.display_name,mode:x.mode||'content',genres:x.genres,themes:x.themes,demographics:x.demographics||[],artstyles:x.artstyles,lengthPreference:x.length_preference??'all',pastGenres:x.past_genres??[],exploreGenres:x.explore_genres??[],excludedGenres:x.excluded_genres??[],excludedThemes:x.excluded_themes??[],nsfwEnabled:Boolean(x.nsfw_enabled)}};
const history=async(profileId:string)=>{const r=await db.query('SELECT id,anime_id,action,source,created_at FROM interactions WHERE profile_id=$1 ORDER BY id ASC',[profileId]);return r.rows.map(x=>({id:Number(x.id),animeId:x.anime_id,action:x.action as Action,source:x.source,createdAt:x.created_at}))};
const err=(reply:any,e:any)=>{if(e instanceof z.ZodError){reply.code(400).send({error:'Invalid input',details:e.issues});return true}return false};
app.get('/api/health',async()=>({ok:true,animeCount:catalog.length,visualEmbeddingCount,visualModel:loadedVisual.model}));
// Explicit error responses without leaking internal SQL/stack details on 500 errors.
app.setErrorHandler((error, request, reply) => {
 app.log.error({err:error,method:request.method,url:request.url},'Request failed');
 const e=error as {statusCode?:number;message?:string;code?:string};
 const status=typeof e?.statusCode==='number'&&e.statusCode>=400&&e.statusCode<500?e.statusCode:500;
 reply.status(status).send({
  error:status===500?'Project Musubi backend encountered an internal error':(e?.message||'Request error'),
  code:status===500?'SERVER_ERROR':(e?.code||'CLIENT_ERROR'),
 });
});

// Cache OPTIONS at boot so onboarding and Discover never recompute tag stats per request.
const optionsPayload=buildCatalogOptions(catalog);
const nsfwOnlyThemeSet=new Set(optionsPayload.nsfwThemes);
const filterNsfwTags=(xs:string[],allow:boolean)=>allow?xs:xs.filter(g=>!isNsfwTag(g));
const filterNsfwThemes=(xs:string[],allow:boolean)=>allow?xs:xs.filter(t=>!isNsfwTag(t)&&!nsfwOnlyThemeSet.has(t));
const resolveAnonProfileForLink=async(req:any)=>{
 const token=extractRequestToken(req);
 if(!token)return null;
 const r=await db.query('SELECT p.id FROM profiles p LEFT JOIN user_accounts ua ON ua.profile_id=p.id WHERE p.token_hash=$1 AND ua.id IS NULL',[hash(token)]);
 return r.rowCount?String(r.rows[0].id):null;
};
const createAccountSession=async(accountId:string,profileId:string)=>{
 const sessionToken=randomBytes(32).toString('hex');
 await db.query('INSERT INTO user_sessions(token_hash,account_id,profile_id) VALUES ($1,$2,$3)',[hash(sessionToken),accountId,profileId]);
 return sessionToken;
};
const createAndSendOtpChallenge=async(input:{
 email:string;
 authProvider:'local'|'google';
 purpose:'login'|'register'|'google';
 payload:Record<string,unknown>;
})=>{
 await db.query('DELETE FROM auth_email_otps WHERE expires_at < now()').catch(()=>{});
 const challengeId=randomUUID();
 const code=generateSixDigitOtp();
 const codeHash=hashOtpCode(challengeId,code);
 await db.query(
  "INSERT INTO auth_email_otps(challenge_id,email,auth_provider,purpose,code_hash,payload,expires_at) VALUES ($1,$2,$3,$4,$5,$6::jsonb,now() + interval '10 minutes')",
  [challengeId,input.email,input.authProvider,input.purpose,codeHash,JSON.stringify(input.payload)]
 );
 const delivery=await deliverOtpEmail({toEmail:input.email,code,provider:input.authProvider,purpose:input.purpose});
 return {
  requiresVerification:true as const,
  challengeId,
  email:input.email,
  authProvider:input.authProvider,
  purpose:input.purpose,
  expiresInSec:600,
  deliveryChannel:delivery.channel,
  delivered:delivery.delivered,
  ...(delivery.error?{deliveryError:delivery.error}:{}),
  ...(delivery.previewCode?{previewCode:delivery.previewCode}:{}),
 };
};
const captchaBodyFields={
 recaptchaToken:z.string().max(4096).optional(),
 captchaChallengeToken:z.string().max(512).optional(),
 captchaAnswer:z.string().max(32).optional(),
};
app.get('/api/auth/config',async()=>{
 const googleClientId=process.env.GOOGLE_CLIENT_ID?.trim()||null;
 const sec=getAuthSecurityConfig();
 return {
  googleEnabled:Boolean(googleClientId),
  googleClientId,
  recaptchaMode:sec.recaptchaMode,
  recaptchaSiteKey:sec.recaptchaSiteKey,
  emailDeliveryConfigured:sec.emailDeliveryConfigured,
  emailProviderName:sec.emailProviderName,
 };
});
app.get('/api/auth/captcha',async()=>createBuiltinCaptchaChallenge());
app.post('/api/auth/register',async(req,reply)=>{
 try{
  const body=z.object({
   email:z.string().trim().email().max(160),
   password:z.string().min(6).max(120),
   displayName:z.string().trim().min(1).max(60).optional(),
   ...captchaBodyFields,
  }).parse(req.body||{});
  const cap=await verifyRecaptchaSubmission({
   recaptchaToken:body.recaptchaToken,
   captchaChallengeToken:body.captchaChallengeToken,
   captchaAnswer:body.captchaAnswer,
   remoteIp:req.ip,
  });
  if(!cap.ok)return reply.code(400).send({error:cap.error});
  const email=body.email.toLowerCase();
  const exists=await db.query("SELECT id FROM user_accounts WHERE email=$1 AND auth_provider='local'",[email]);
  if(exists.rowCount)return reply.code(409).send({error:'Email này đã được đăng ký tài khoản Web. Vui lòng đăng nhập.'});
  const anonProfileId=await resolveAnonProfileForLink(req);
  const pwHash=hashPassword(body.password);
  if(isGmailAddress(email)){
   const challenge=await createAndSendOtpChallenge({
    email,
    authProvider:'local',
    purpose:'register',
    payload:{passwordHash:pwHash,displayName:body.displayName||'Anime Explorer',anonProfileId},
   });
   return reply.code(202).send(challenge);
  }
  let profileId=anonProfileId;
  if(!profileId){
   profileId=randomUUID();
   const placeholderToken=randomBytes(32).toString('hex');
   await db.query('INSERT INTO profiles (id,token_hash,display_name) VALUES ($1,$2,$3)',[profileId,hash(placeholderToken),body.displayName||'Anime Explorer']);
  }else if(body.displayName){
   await db.query('UPDATE profiles SET display_name=$1,updated_at=now() WHERE id=$2',[body.displayName,profileId]);
   invalidateProfileCacheById(profileId);
  }
  const accountId=randomUUID();
  await db.query("INSERT INTO user_accounts(id,email,auth_provider,password_hash,profile_id) VALUES ($1,$2,'local',$3,$4)",[accountId,email,pwHash,profileId]);
  const token=await createAccountSession(accountId,profileId);
  setSessionCookie(req,reply,token);
  return reply.code(201).send({account:{id:accountId,email,authProvider:'local',avatarUrl:'',bio:'',bannerColor:'#d94c3a',theme:'dark',language:'default',hasPassword:true},profileId});
 }catch(e){if(!err(reply,e))throw e}
});
app.post('/api/auth/login',async(req,reply)=>{
 try{
  const body=z.object({
   email:z.string().trim().email().max(160),
   password:z.string().min(1).max(120),
   ...captchaBodyFields,
  }).parse(req.body||{});
  const cap=await verifyRecaptchaSubmission({
   recaptchaToken:body.recaptchaToken,
   captchaChallengeToken:body.captchaChallengeToken,
   captchaAnswer:body.captchaAnswer,
   remoteIp:req.ip,
  });
  if(!cap.ok)return reply.code(400).send({error:cap.error});
  const email=body.email.toLowerCase();
  const res=await db.query("SELECT id,email,auth_provider,password_hash,avatar_url,bio,banner_color,theme,language,profile_id FROM user_accounts WHERE email=$1 AND auth_provider='local'",[email]);
  if(!res.rowCount)return reply.code(401).send({error:'Email hoặc mật khẩu tài khoản Web không đúng. (Lưu ý: Tài khoản Google tách biệt với tài khoản Web)'});
  const acc=res.rows[0];
  if(!acc.password_hash||!verifyPassword(body.password,acc.password_hash))return reply.code(401).send({error:'Email hoặc mật khẩu không đúng.'});
  if(isGmailAddress(email)){
   const challenge=await createAndSendOtpChallenge({
    email,
    authProvider:'local',
    purpose:'login',
    payload:{accountId:acc.id,profileId:acc.profile_id},
   });
   return reply.code(202).send(challenge);
  }
  const token=await createAccountSession(acc.id,acc.profile_id);
  setSessionCookie(req,reply,token);
  return {account:{id:acc.id,email:acc.email,authProvider:'local',avatarUrl:acc.avatar_url||'',bio:acc.bio||'',bannerColor:acc.banner_color||'#d94c3a',theme:acc.theme||'dark',language:acc.language||'default',hasPassword:true},profileId:acc.profile_id};
 }catch(e){if(!err(reply,e))throw e}
});
// Cryptographic Google ID Token verification against Google's official JWKS (RS256)
let googleJwksCache:{keys:Array<Record<string,unknown>>;expiresAt:number}|null=null;
const fetchGoogleJwks=async(forceRefresh=false)=>{
 if(!forceRefresh&&googleJwksCache&&googleJwksCache.expiresAt>Date.now())return googleJwksCache.keys;
 const res=await fetch('https://www.googleapis.com/oauth2/v3/certs');
 if(!res.ok)throw new Error('Không thể tải Google JWKS certs.');
 const data=await res.json() as {keys?:Array<Record<string,unknown>>};
 const keys=Array.isArray(data.keys)?data.keys:[];
 const cc=res.headers.get('cache-control')||'';
 const maxAgeMatch=cc.match(/max-age=(\d+)/i);
 const ttlMs=Math.min(3_600_000,Math.max(300_000,(Number(maxAgeMatch?.[1]||3600))*1000));
 googleJwksCache={keys,expiresAt:Date.now()+ttlMs};
 return keys;
};
const verifyGoogleIdToken=async(idToken:string,expectedClientId:string)=>{
 const parts=idToken.split('.');
 if(parts.length!==3)return null;
 const [headerB64,payloadB64,sigB64]=parts;
 let header:{alg?:string;kid?:string};
 let payload:{iss?:string;aud?:string;exp?:number;sub?:string;email?:string;email_verified?:boolean|string;name?:string;picture?:string};
 try{
  header=JSON.parse(Buffer.from(headerB64,'base64url').toString('utf8'));
  payload=JSON.parse(Buffer.from(payloadB64,'base64url').toString('utf8'));
 }catch{return null}
 if(header.alg!=='RS256'||!header.kid)return null;
 let keys=await fetchGoogleJwks(false);
 let jwk=keys.find(k=>k.kid===header.kid);
 if(!jwk){
  keys=await fetchGoogleJwks(true);
  jwk=keys.find(k=>k.kid===header.kid);
 }
 if(!jwk)return null;
 try{
  const pubKey=createPublicKey({key:jwk as any,format:'jwk'});
  const validSig=cryptoVerify('RSA-SHA256',Buffer.from(`${headerB64}.${payloadB64}`),pubKey,Buffer.from(sigB64,'base64url'));
  if(!validSig)return null;
 }catch{return null}
 const nowSec=Math.floor(Date.now()/1000);
 const validIssuer=payload.iss==='https://accounts.google.com'||payload.iss==='accounts.google.com';
 const emailVerified=payload.email_verified===true||payload.email_verified==='true';
 if(!validIssuer||payload.aud!==expectedClientId||typeof payload.exp!=='number'||payload.exp<=nowSec||!payload.sub||!payload.email||!emailVerified){
  return null;
 }
 return payload;
};
// Validate avatar URL or base64 data URL (blocks SVG/XSS and verifies PNG/JPEG/WebP magic bytes)
const isSafeAvatarValue=(v:string)=>{
 if(!v)return true;
 if(/^https:\/\/[^\s]+$/i.test(v))return v.length<=1024;
 const m=v.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i);
 if(!m)return false;
 const mime=m[1].toLowerCase();
 const head=Buffer.from(m[2].slice(0,32),'base64');
 if(head.length<12)return false;
 if(mime==='png')return head[0]===0x89&&head[1]===0x50&&head[2]===0x4e&&head[3]===0x47;
 if(mime==='jpeg'||mime==='jpg')return head[0]===0xff&&head[1]===0xd8&&head[2]===0xff;
 if(mime==='webp')return head.subarray(0,4).toString('ascii')==='RIFF'&&head.subarray(8,12).toString('ascii')==='WEBP';
 return false;
};
app.post('/api/auth/google',async(req,reply)=>{
 try{
  const body=z.object({
   credential:z.string().min(20).max(4096),
   ...captchaBodyFields,
  }).parse(req.body||{});
  const cap=await verifyRecaptchaSubmission({
   recaptchaToken:body.recaptchaToken,
   captchaChallengeToken:body.captchaChallengeToken,
   captchaAnswer:body.captchaAnswer,
   remoteIp:req.ip,
  });
  if(!cap.ok)return reply.code(400).send({error:cap.error});
  const clientId=process.env.GOOGLE_CLIENT_ID?.trim();
  if(!clientId)return reply.code(503).send({error:'Google Sign-In chưa được cấu hình trên server (thiếu GOOGLE_CLIENT_ID).'});
  const payload=await verifyGoogleIdToken(body.credential,clientId);
  if(!payload||!payload.sub||!payload.email){
   return reply.code(401).send({error:'Xác thực Google thất bại (chữ ký không hợp lệ, hết hạn, sai Client ID hoặc email chưa xác minh).'});
  }
  const email=payload.email.toLowerCase();
  const rawPic=String(payload.picture||'');
  const avatarUrl=isSafeAvatarValue(rawPic)?rawPic:'';
  const anonProfileId=await resolveAnonProfileForLink(req);
  const challenge=await createAndSendOtpChallenge({
   email,
   authProvider:'google',
   purpose:'google',
   payload:{
    googleSub:payload.sub,
    displayName:String(payload.name||'Anime Explorer').slice(0,60),
    avatarUrl,
    anonProfileId,
   },
  });
  return reply.code(202).send(challenge);
 }catch(e){if(!err(reply,e))throw e}
});
app.post('/api/auth/verify-otp',async(req,reply)=>{
 try{
  const body=z.object({
   challengeId:z.string().uuid(),
   code:z.string().trim().regex(/^\d{6}$/,'Mã xác minh phải gồm đúng 6 chữ số.'),
  }).parse(req.body||{});
  const res=await db.query('SELECT challenge_id,email,auth_provider,purpose,code_hash,payload,attempts,expires_at FROM auth_email_otps WHERE challenge_id=$1',[body.challengeId]);
  if(!res.rowCount)return reply.code(400).send({error:'Phiên xác minh không tồn tại hoặc đã hết hạn. Vui lòng đăng nhập lại.'});
  const row=res.rows[0];
  if(new Date(row.expires_at).getTime()<Date.now()){
   await db.query('DELETE FROM auth_email_otps WHERE challenge_id=$1',[body.challengeId]);
   return reply.code(400).send({error:'Mã xác minh 6 chữ số đã hết hạn. Vui lòng gửi lại mã mới.'});
  }
  if(Number(row.attempts)>=5){
   await db.query('DELETE FROM auth_email_otps WHERE challenge_id=$1',[body.challengeId]);
   return reply.code(429).send({error:'Bạn đã nhập sai quá 5 lần. Vui lòng đăng nhập lại để nhận mã mới.'});
  }
  if(!verifyOtpCodeHash(body.challengeId,body.code,String(row.code_hash))){
   await db.query('UPDATE auth_email_otps SET attempts=attempts+1 WHERE challenge_id=$1',[body.challengeId]);
   const left=Math.max(0,4-Number(row.attempts));
   return reply.code(401).send({error:`Mã xác minh không chính xác. Còn ${left} lần thử.`});
  }
  await db.query('DELETE FROM auth_email_otps WHERE challenge_id=$1',[body.challengeId]);
  const email=String(row.email).toLowerCase();
  const pld=(row.payload&&typeof row.payload==='object'?row.payload:{}) as Record<string,any>;

  if(row.purpose==='login'){
   const accRes=await db.query("SELECT id,email,auth_provider,avatar_url,bio,banner_color,theme,language,(password_hash IS NOT NULL) AS has_password,profile_id FROM user_accounts WHERE id=$1 AND auth_provider='local'",[pld.accountId]);
   if(!accRes.rowCount)return reply.code(404).send({error:'Không tìm thấy tài khoản Web.'});
   const acc=accRes.rows[0];
   const token=await createAccountSession(acc.id,acc.profile_id);
   setSessionCookie(req,reply,token);
   return {account:{id:acc.id,email:acc.email,authProvider:'local',avatarUrl:acc.avatar_url||'',bio:acc.bio||'',bannerColor:acc.banner_color||'#d94c3a',theme:acc.theme||'dark',language:acc.language||'default',hasPassword:Boolean(acc.has_password)},profileId:acc.profile_id};
  }

  if(row.purpose==='register'){
   const exists=await db.query("SELECT id FROM user_accounts WHERE email=$1 AND auth_provider='local'",[email]);
   if(exists.rowCount)return reply.code(409).send({error:'Email này đã được đăng ký tài khoản Web. Vui lòng đăng nhập.'});
   let profileId=pld.anonProfileId?String(pld.anonProfileId):'';
   if(profileId){
    const check=await db.query('SELECT p.id FROM profiles p LEFT JOIN user_accounts ua ON ua.profile_id=p.id WHERE p.id=$1 AND ua.id IS NULL',[profileId]);
    if(!check.rowCount)profileId='';
   }
   if(!profileId){
    profileId=randomUUID();
    const placeholderToken=randomBytes(32).toString('hex');
    await db.query('INSERT INTO profiles (id,token_hash,display_name) VALUES ($1,$2,$3)',[profileId,hash(placeholderToken),String(pld.displayName||'Anime Explorer').slice(0,60)]);
   }else if(pld.displayName){
    await db.query('UPDATE profiles SET display_name=$1,updated_at=now() WHERE id=$2',[String(pld.displayName).slice(0,60),profileId]);
    invalidateProfileCacheById(profileId);
   }
   const accountId=randomUUID();
   await db.query("INSERT INTO user_accounts(id,email,auth_provider,password_hash,profile_id) VALUES ($1,$2,'local',$3,$4)",[accountId,email,String(pld.passwordHash||''),profileId]);
   const token=await createAccountSession(accountId,profileId);
   setSessionCookie(req,reply,token);
   return reply.code(201).send({account:{id:accountId,email,authProvider:'local',avatarUrl:'',bio:'',bannerColor:'#d94c3a',theme:'dark',language:'default',hasPassword:true},profileId});
  }

  // Google account strictly isolated under auth_provider = 'google' (even if same email exists as 'local')
  const googleSub=String(pld.googleSub||'');
  const avatarUrl=String(pld.avatarUrl||'');
  const existing=await db.query("SELECT id,email,google_sub,avatar_url,bio,banner_color,theme,language,profile_id FROM user_accounts WHERE auth_provider='google' AND (google_sub=$1 OR email=$2) LIMIT 1",[googleSub,email]);
  let accountId:string;
  let profileId:string;
  let bio='';
  let bannerColor='#d94c3a';
  let theme='dark';
  let language='default';
  let finalAvatar=avatarUrl;
  if(existing.rowCount){
   const acc=existing.rows[0];
   accountId=acc.id;
   profileId=acc.profile_id;
   bio=acc.bio||'';
   bannerColor=acc.banner_color||'#d94c3a';
   theme=acc.theme||'dark';
   language=acc.language||'default';
   finalAvatar=acc.avatar_url||avatarUrl;
   if(!acc.google_sub||(!acc.avatar_url&&avatarUrl)){
    await db.query('UPDATE user_accounts SET google_sub=$1,avatar_url=$2 WHERE id=$3',[googleSub,finalAvatar,accountId]);
   }
  }else{
   profileId=pld.anonProfileId?String(pld.anonProfileId):'';
   if(profileId){
    const check=await db.query('SELECT p.id FROM profiles p LEFT JOIN user_accounts ua ON ua.profile_id=p.id WHERE p.id=$1 AND ua.id IS NULL',[profileId]);
    if(!check.rowCount)profileId='';
   }
   if(!profileId){
    profileId=randomUUID();
    const placeholderToken=randomBytes(32).toString('hex');
    await db.query('INSERT INTO profiles (id,token_hash,display_name) VALUES ($1,$2,$3)',[profileId,hash(placeholderToken),String(pld.displayName||'Anime Explorer').slice(0,60)]);
   }
   accountId=randomUUID();
   await db.query("INSERT INTO user_accounts(id,email,auth_provider,google_sub,avatar_url,profile_id) VALUES ($1,$2,'google',$3,$4,$5)",[accountId,email,googleSub,avatarUrl,profileId]);
  }
  const token=await createAccountSession(accountId,profileId);
  setSessionCookie(req,reply,token);
  return {account:{id:accountId,email,authProvider:'google',avatarUrl:finalAvatar,bio,bannerColor,theme,language,hasPassword:false},profileId};
 }catch(e){if(!err(reply,e))throw e}
});
app.post('/api/auth/resend-otp',async(req,reply)=>{
 try{
  const body=z.object({challengeId:z.string().uuid()}).parse(req.body||{});
  const res=await db.query('SELECT challenge_id,email,auth_provider,purpose,created_at FROM auth_email_otps WHERE challenge_id=$1',[body.challengeId]);
  if(!res.rowCount)return reply.code(404).send({error:'Phiên xác minh không tồn tại hoặc đã hết hạn. Vui lòng đăng nhập lại.'});
  const row=res.rows[0];
  const ageMs=Date.now()-new Date(row.created_at).getTime();
  if(ageMs<20_000){
   return reply.code(429).send({error:`Vui lòng chờ ${Math.ceil((20_000-ageMs)/1000)} giây trước khi gửi lại mã.`});
  }
  const code=generateSixDigitOtp();
  const codeHash=hashOtpCode(body.challengeId,code);
  await db.query("UPDATE auth_email_otps SET code_hash=$1,attempts=0,expires_at=now()+interval '10 minutes',created_at=now() WHERE challenge_id=$2",[codeHash,body.challengeId]);
  const delivery=await deliverOtpEmail({
   toEmail:String(row.email),
   code,
   provider:row.auth_provider==='google'?'google':'local',
   purpose:row.purpose as 'login'|'register'|'google',
  });
  return {
   ok:true,
   expiresInSec:600,
   deliveryChannel:delivery.channel,
   delivered:delivery.delivered,
   ...(delivery.error?{deliveryError:delivery.error}:{}),
   ...(delivery.previewCode?{previewCode:delivery.previewCode}:{}),
  };
 }catch(e){if(!err(reply,e))throw e}
});
app.post('/api/auth/logout',async(req,reply)=>{
 const token=extractRequestToken(req);
 if(token){
  const th=hash(token);
  profileCache.delete(th);
  await db.query('DELETE FROM user_sessions WHERE token_hash=$1',[th]);
 }
 clearSessionCookie(req,reply);
 return {ok:true};
});
app.put('/api/account',async(req,reply)=>{
 try{
  const acc=(req as any).account;
  if(!acc)return reply.code(401).send({error:'Cần đăng nhập tài khoản để chỉnh sửa thông tin tài khoản.'});
  const body=z.object({
   displayName:z.string().trim().min(1).max(60).optional(),
   bio:z.string().max(240).optional(),
   avatarUrl:z.string().trim().max(250_000).refine(isSafeAvatarValue,'Ảnh avatar không hợp lệ (chỉ hỗ trợ ảnh PNG/JPEG/WebP tải từ máy hoặc link HTTPS).').optional(),
   bannerColor:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
   theme:z.enum(['dark','light','bauhaus','washi','matcha','brutalism','manga']).optional(),
   language:z.enum(['default','en','vi']).optional(),
   currentPassword:z.string().max(120).optional(),
   newPassword:z.string().min(6).max(120).optional(),
  }).parse(req.body||{});
  const p=getProfile(req);
  if(body.displayName){
   await db.query('UPDATE profiles SET display_name=$1,updated_at=now() WHERE id=$2',[body.displayName,p.id]);
  }
  const nextBio=body.bio!==undefined?body.bio:acc.bio;
  const nextAvatar=body.avatarUrl!==undefined?body.avatarUrl:acc.avatarUrl;
  const nextBanner=body.bannerColor!==undefined?body.bannerColor:acc.bannerColor;
  const nextTheme=body.theme!==undefined?body.theme:(acc.theme||'dark');
  const nextLanguage=body.language!==undefined?body.language:(acc.language||'default');
  let nextHasPassword=acc.hasPassword;
  if(body.newPassword){
   const pwRes=await db.query('SELECT password_hash FROM user_accounts WHERE id=$1',[acc.id]);
   const existingHash=pwRes.rows[0]?.password_hash as string|null;
   if(existingHash){
    if(!body.currentPassword||!verifyPassword(body.currentPassword,existingHash)){
     return reply.code(400).send({error:'Mật khẩu hiện tại không đúng.'});
    }
   }
   await db.query('UPDATE user_accounts SET bio=$1,avatar_url=$2,banner_color=$3,theme=$4,language=$5,password_hash=$6 WHERE id=$7',[nextBio,nextAvatar,nextBanner,nextTheme,nextLanguage,hashPassword(body.newPassword),acc.id]);
   // Revoke all other active sessions for this account on password change
   const currentTokenHash=String((req as any).tokenHash||'');
   if(currentTokenHash){
    await db.query('DELETE FROM user_sessions WHERE account_id=$1 AND token_hash<>$2',[acc.id,currentTokenHash]);
   }
   nextHasPassword=true;
  }else{
   await db.query('UPDATE user_accounts SET bio=$1,avatar_url=$2,banner_color=$3,theme=$4,language=$5 WHERE id=$6',[nextBio,nextAvatar,nextBanner,nextTheme,nextLanguage,acc.id]);
  }
  invalidateProfileCacheById(p.id);
  return {account:{id:acc.id,email:acc.email,authProvider:acc.authProvider||'local',avatarUrl:nextAvatar,bio:nextBio,bannerColor:nextBanner,theme:nextTheme,language:nextLanguage,hasPassword:nextHasPassword},displayName:body.displayName||p.displayName};
 }catch(e){if(!err(reply,e))throw e}
});

app.post('/api/account/tutorial',async(req,reply)=>{
 try{
  const body=z.object({completed:z.boolean().default(true)}).parse(req.body||{});
  const p=getProfile(req);
  await db.query('UPDATE profiles SET tutorial_completed=$1,updated_at=now() WHERE id=$2',[body.completed,p.id]);
  invalidateProfileCacheById(p.id);
  return {ok:true,tutorialCompleted:body.completed};
 }catch(e){if(!err(reply,e))throw e}
});

app.post('/api/account/changelog-seen',async(req,reply)=>{
 try{
  const body=z.object({version:z.string().trim().min(1).max(32)}).parse(req.body||{});
  const p=getProfile(req);
  await db.query('UPDATE profiles SET last_seen_changelog_version=$1,updated_at=now() WHERE id=$2',[body.version,p.id]);
  invalidateProfileCacheById(p.id);
  return {ok:true,lastSeenChangelogVersion:body.version};
 }catch(e){if(!err(reply,e))throw e}
});

// Irreversible New Profile reset: replaces current profile with a clean slate and returns user to onboarding
app.post('/api/profile/new',async(req,reply)=>{
 try{
  const body=z.object({displayName:z.string().trim().min(1).max(60).optional()}).parse(req.body||{});
  const oldProfile=getProfile(req);
  const acc=(req as any).account;
  const raw=(req as any).profile;
  const keepChangelogVer=String(raw?.last_seen_changelog_version||'');
  const nextName=body.displayName||oldProfile.displayName||'Anime Explorer';
  const newProfileId=randomUUID();
  const freshToken=randomBytes(32).toString('hex');
  const client=await db.connect();
  try{
   await client.query('BEGIN');
   await client.query(
    'INSERT INTO profiles (id,token_hash,display_name,mode,onboarding_completed,tutorial_completed,last_seen_changelog_version) VALUES ($1,$2,$3,$4,false,true,$5)',
    [newProfileId,hash(freshToken),nextName,'content',keepChangelogVer]
   );
   if(acc){
    await client.query('UPDATE user_accounts SET profile_id=$1 WHERE id=$2',[newProfileId,acc.id]);
    await client.query('UPDATE user_sessions SET profile_id=$1 WHERE account_id=$2',[newProfileId,acc.id]);
    await client.query('DELETE FROM profiles WHERE id=$1',[oldProfile.id]);
   }else{
    await client.query('DELETE FROM profiles WHERE id=$1',[oldProfile.id]);
    setSessionCookie(req,reply,freshToken);
   }
   await client.query('COMMIT');
  }catch(e){
   await client.query('ROLLBACK');
   throw e;
  }finally{
   client.release();
  }
  invalidateProfileCacheById(oldProfile.id);
  return reply.code(201).send({ok:true,profileId:newProfileId});
 }catch(e){if(!err(reply,e))throw e}
});

app.post('/api/profile',async(req,reply)=>{try{const body=profileBody.parse(req.body||{});const nsfw=Boolean(body.nsfwEnabled);const safeGenres=filterNsfwTags(body.genres,nsfw);const safeThemes=filterNsfwThemes(body.themes,nsfw);const safePast=filterNsfwTags(body.pastGenres,nsfw);const safeExplore=filterNsfwTags(body.exploreGenres,nsfw);const safeArtstyles=[...new Set(body.artstyles.filter(isVisualStyleTag))];const id=randomUUID();const token=randomBytes(32).toString('hex');const client=await db.connect();try{await client.query('BEGIN');await client.query('INSERT INTO profiles (id,token_hash,display_name,mode,genres,themes,demographics,artstyles,length_preference,past_genres,explore_genres,nsfw_enabled,onboarding_completed) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,true)',[id,hash(token),body.displayName,body.mode,safeGenres,safeThemes,body.demographics,safeArtstyles,body.lengthPreference,safePast,safeExplore,nsfw]);if(body.mode==='lapsed')for(const animeId of [...new Set(body.watchedAnimeIds??[])])if(engine.byId.has(animeId))await client.query('INSERT INTO interactions(profile_id,anime_id,action,source) VALUES ($1,$2,$3,$4)',[id,animeId,'watched','onboarding']);await client.query('DELETE FROM musubi_yomi_cache');await client.query('COMMIT')}catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}setSessionCookie(req,reply,token);reply.code(201).send({token,profile:{id,...body,genres:safeGenres,themes:safeThemes,pastGenres:safePast,exploreGenres:safeExplore,artstyles:safeArtstyles,nsfwEnabled:nsfw}})}catch(e){if(!err(reply,e))throw e}});
app.get('/api/profile',async(req)=>{
 const p=getProfile(req);
 const h=await history(p.id);
 const raw=(req as any).profile;
 const onboardingCompleted=Boolean(raw?.onboarding_completed)||h.length>0||(p.genres?.length??0)>0;
 const tutorialCompleted=Boolean(raw?.tutorial_completed);
 const lastSeenChangelogVersion=String(raw?.last_seen_changelog_version||'');
 return {profile:p,account:(req as any).account??null,history:h,onboardingCompleted,tutorialCompleted,lastSeenChangelogVersion};
});
app.put('/api/profile',async(req,reply)=>{
 try{
  const body=profileBody.parse(req.body);
  const nsfw=Boolean(body.nsfwEnabled);
  const safeGenres=filterNsfwTags(body.genres,nsfw);
  const safeThemes=filterNsfwThemes(body.themes,nsfw);
  const safePast=filterNsfwTags(body.pastGenres,nsfw);
  const safeExplore=filterNsfwTags(body.exploreGenres,nsfw);
  const safeArtstyles=[...new Set(body.artstyles.filter(isVisualStyleTag))];
  const p=getProfile(req);
  const nextOnboarding=body.onboardingCompleted!==undefined?body.onboardingCompleted:Boolean((req as any).profile?.onboarding_completed);
  const client=await db.connect();
  try{
   await client.query('BEGIN');
   await client.query('UPDATE profiles SET display_name=$1,mode=$2,genres=$3,themes=$4,demographics=$5,artstyles=$6,length_preference=$7,past_genres=$8,explore_genres=$9,excluded_genres=$10,excluded_themes=$11,nsfw_enabled=$12,onboarding_completed=$13,updated_at=now() WHERE id=$14',[body.displayName,body.mode,safeGenres,safeThemes,body.demographics,safeArtstyles,body.lengthPreference,safePast,safeExplore,body.excludedGenres,body.excludedThemes,nsfw,nextOnboarding,p.id]);
   if(body.mode==='lapsed'&&body.watchedAnimeIds?.length){
    for(const animeId of [...new Set(body.watchedAnimeIds)]){
     if(engine.byId.has(animeId)){
      await client.query('INSERT INTO interactions(profile_id,anime_id,action,source) VALUES ($1,$2,$3,$4)',[p.id,animeId,'watched','onboarding']);
     }
    }
   }
   await client.query('COMMIT');
  }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
  invalidateProfileCacheById(p.id);
  return {profile:{...p,...body,genres:safeGenres,themes:safeThemes,pastGenres:safePast,exploreGenres:safeExplore,artstyles:safeArtstyles,nsfwEnabled:nsfw},onboardingCompleted:nextOnboarding};
 }catch(e){if(!err(reply,e))throw e}
});
app.get('/api/options',async()=>optionsPayload);
app.get('/api/onboarding/anime',async(req,reply)=>{const q=z.object({q:z.string().trim().max(90).default('')}).safeParse(req.query);if(!q.success)return reply.code(400).send({error:'Invalid search'});if(q.data.q.length<2)return {items:[]};const text=q.data.q.toLowerCase();return {items:catalog.filter(a=>!isNsfwAnime(a)&&(a.title+' '+a.titleEnglish).toLowerCase().includes(text)&&a.airedFrom&&a.airedFrom<=new Date().toISOString().slice(0,10)&&!/not yet aired|upcoming/i.test(a.status)).slice(0,14).map(a=>({id:a.id,title:a.title,year:a.year,imageUrl:a.imageUrl,genres:a.genres}))}});

app.get('/api/anime',async(req,reply)=>{const q=z.object({q:z.string().max(120).default(''),genre:z.string().max(70).default(''),theme:z.string().max(70).default(''),demographic:z.string().max(70).default(''),type:z.string().max(30).default(''),year:z.string().max(20).default(''),sort:z.enum(['default','score','popular','newest','title']).default('default'),limit:z.coerce.number().int().min(1).max(100).default(30),page:z.coerce.number().int().min(1).default(1)}).safeParse(req.query);if(!q.success)return reply.code(400).send({error:'Invalid query'});const p=getProfile(req);return queryCatalog(catalog,q.data,Boolean(p.nsfwEnabled))});
app.get('/api/vibe',async(req)=>{
 const p=getProfile(req),h=await history(p.id);const latest=new Map<number,typeof h[number]>();for(const item of h){latest.delete(item.animeId);latest.set(item.animeId,item)}
 const positive=new Map<string,number>(), negative=new Map<string,number>(),watchedG=new Map<string,number>();
 const tPos=new Map<string,number>(),tNeg=new Map<string,number>(),tWat=new Map<string,number>();
 const vPos=new Map<string,number>(),vNeg=new Map<string,number>(),vWat=new Map<string,number>();
 let likes=0,passes=0;for(const item of latest.values()){
  const a=engine.byId.get(item.animeId);if(!a||(!p.nsfwEnabled&&isNsfwAnime(a)))continue;
  if(item.action==='like')likes++;else if(item.action==='pass')passes++;
  const gMap=item.action==='like'?positive:item.action==='pass'?negative:watchedG;
  const tMap=item.action==='like'?tPos:item.action==='pass'?tNeg:tWat;
  const vMap=item.action==='like'?vPos:item.action==='pass'?vNeg:vWat;
  for(const g of new Set(a.genres))gMap.set(g,(gMap.get(g)??0)+1);
  for(const t of new Set(a.themes))tMap.set(t,(tMap.get(t)??0)+1);
  for(const tag of new Set(getAnimeVisualStyles(a)))vMap.set(tag,(vMap.get(tag)??0)+1);
 }
 // Match engine weights (like +1.0, watched +0.20, pass -0.75) without artificial saturation cap at 5.
 const toAxes=(pos:Map<string,number>,neg:Map<string,number>,wat:Map<string,number>,limit:number)=>[...new Set([...pos.keys(),...neg.keys(),...wat.keys()])].map(name=>{
  const score=Number(((pos.get(name)??0)+(wat.get(name)??0)*0.20-(neg.get(name)??0)*0.75).toFixed(2));
  return {name,count:pos.get(name)??0,passes:neg.get(name)??0,score};
 }).filter(a=>a.score>0.05).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name)).slice(0,limit);
 const last=h[h.length-1],a=last?engine.byId.get(last.animeId):null;
 return {genres:toAxes(positive,negative,watchedG,12),themes:toAxes(tPos,tNeg,tWat,12),visual:toAxes(vPos,vNeg,vWat,12),visualCoverage:[...latest.values()].filter(x=>x.action==='like'||x.action==='pass').filter(x=>{const a=engine.byId.get(x.animeId);return a&&(p.nsfwEnabled||!isNsfwAnime(a))&&getAnimeVisualStyles(a).length>0}).length,lastLikeGenres:last?.action==='like'?(a?.genres??[]):[],lastAction:last?.action??null,likes,passes,total:h.length};
});
app.get('/api/anime/:id/media',async(req,reply)=>{
 const id=Number((req.params as any).id),anime=engine.byId.get(id);
 if(!anime)return reply.code(404).send({error:'Anime not found'});
 if(isHentaiAnime(anime)){
  return {imageUrl:anime.imageUrl,trailerYoutubeId:null,trailerTitle:null,trailerSource:null,streamingLinks:[],source:'dataset',imageQuality:'standard'};
 }
 const rows=await db.query("SELECT payload FROM anime_media_cache WHERE anime_id=$1 AND fetched_at > now() - interval '14 days'",[id]);
 if(rows.rowCount && rows.rows[0]?.payload && Array.isArray(rows.rows[0].payload.streamingLinks) && (!process.env.YOUTUBE_API_KEY?.trim() || rows.rows[0].payload.trailerSource==='YouTube search #1'))return rows.rows[0].payload;
 const media=await getAnimeMedia(id,anime.imageUrl,anime.titleEnglish||anime.title,anime.year);
 // Persist successful metadata so quota usage does not grow with number of users.
 if((media.trailerYoutubeId||media.source!=='dataset'||media.streamingLinks.length>0)&&(!process.env.YOUTUBE_API_KEY?.trim()||media.trailerSource==='YouTube search #1'))await db.query('INSERT INTO anime_media_cache (anime_id,payload,fetched_at) VALUES ($1,$2::jsonb,now()) ON CONFLICT (anime_id) DO UPDATE SET payload=excluded.payload,fetched_at=excluded.fetched_at',[id,JSON.stringify(media)]);
 return media;
});
app.get('/api/anime/:id/characters',async(req,reply)=>{
 const id=Number((req.params as any).id),anime=engine.byId.get(id);
 if(!anime)return reply.code(404).send({error:'Anime not found'});
 if(isHentaiAnime(anime)){
  return {mediaType:'anime',externalId:id,source:'none',characters:[],relationships:[]};
 }
 return fetchMediaCharacters(db,'anime',id,anime.synopsis||'');
});
app.get('/api/musubi/yomi/:id/characters',async(req,reply)=>{
 const id=Number((req.params as any).id);
 if(!Number.isInteger(id)||id<=0)return reply.code(400).send({error:'Invalid Manga/LN ID'});
 const synopsis=typeof (req.query as any)?.synopsis==='string'?String((req.query as any).synopsis).slice(0,900):'';
 return fetchMediaCharacters(db,'manga',id,synopsis);
});

// Arc-by-Arc Story Recap & Lapsed User Memory Anchor endpoints
app.get('/api/media/:mediaType/:id/arcs',async(req,reply)=>{
 const mediaType=String((req.params as any)?.mediaType||'').trim();
 if(mediaType!=='anime'&&mediaType!=='manga')return reply.code(400).send({error:'mediaType phải là anime hoặc manga'});
 const id=Number((req.params as any)?.id);
 if(!Number.isInteger(id)||id<=0)return reply.code(400).send({error:'Invalid media ID'});
 const p=getProfile(req);
 let title=typeof (req.query as any)?.title==='string'?String((req.query as any).title).trim().slice(0,180):'';
 let altTitle='';
 let totalUnits:number|null=null;
 if(mediaType==='anime'){
  const a=engine.byId.get(id);
  if(a){
   if(!title)title=a.titleEnglish||a.title;
   altTitle=a.title!==title?a.title:(a.titleEnglish||'');
   totalUnits=a.episodes??null;
  }
 }else{
  const cachedYomi=await db.query('SELECT payload FROM musubi_yomi_cache WHERE cache_key=$1',[`yomi_item_detail_${id}`]);
  const payload=cachedYomi.rows[0]?.payload;
  if(payload){
   if(!title&&payload.title)title=String(payload.title);
   if(payload.titleNative)altTitle=String(payload.titleNative);
   if(Number.isInteger(payload.chapters))totalUnits=Number(payload.chapters);
  }
 }
 return fetchMediaStoryArcs(db,{mediaType,externalId:id,title,altTitle,profileId:p.id,totalUnits});
});

app.post('/api/media/:mediaType/:id/arcs',async(req,reply)=>{
 try{
  const mediaType=String((req.params as any)?.mediaType||'').trim();
  if(mediaType!=='anime'&&mediaType!=='manga')return reply.code(400).send({error:'mediaType phải là anime hoặc manga'});
  const id=Number((req.params as any)?.id);
  if(!Number.isInteger(id)||id<=0)return reply.code(400).send({error:'Invalid media ID'});
  const body=z.object({
   arcOrder:z.coerce.number().int().min(1).max(200).default(1),
   arcTitle:z.string().trim().min(2).max(120),
   rangeLabel:z.string().trim().max(48).default(''),
   premise:z.string().trim().max(260).default(''),
   recapSummary:z.string().trim().min(12).max(1500),
  }).parse(req.body||{});
  const p=getProfile(req);
  const res=await db.query(
   'INSERT INTO media_story_arcs_community(profile_id,media_type,external_id,arc_order,arc_title,range_label,premise,recap_summary,author_name) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,created_at',
   [p.id,mediaType,id,body.arcOrder,body.arcTitle,body.rangeLabel,body.premise,body.recapSummary,p.displayName||'Reader']
  );
  return reply.code(201).send({
   ok:true,
   arc:{
    id:`comm-${res.rows[0].id}`,
    order:body.arcOrder,
    title:body.arcTitle,
    rangeLabel:body.rangeLabel||(mediaType==='manga'?'Ch. ?':'Ep. ?'),
    premise:body.premise,
    recapSummary:body.recapSummary,
    source:'community',
    author:p.displayName||'Reader',
    createdAt:new Date(res.rows[0].created_at).toISOString().slice(0,10),
   },
  });
 }catch(e){if(!err(reply,e))throw e}
});

app.put('/api/media/:mediaType/:id/progress',async(req,reply)=>{
 try{
  const mediaType=String((req.params as any)?.mediaType||'').trim();
  if(mediaType!=='anime'&&mediaType!=='manga')return reply.code(400).send({error:'mediaType phải là anime hoặc manga'});
  const id=Number((req.params as any)?.id);
  if(!Number.isInteger(id)||id<=0)return reply.code(400).send({error:'Invalid media ID'});
  const body=z.object({
   title:z.string().trim().max(220).default(''),
   imageUrl:z.string().trim().max(600).default(''),
   currentUnit:z.coerce.number().int().min(0).max(50000).nullable().optional(),
   totalUnits:z.coerce.number().int().min(0).max(50000).nullable().optional(),
   currentArcTitle:z.string().trim().max(140).default(''),
   memoryNote:z.string().trim().max(400).default(''),
   status:z.enum(['in_progress','on_hold','completed','dropped']).default('in_progress'),
  }).parse(req.body||{});
  const p=getProfile(req);
  let resolvedTitle=body.title;
  let resolvedImage=body.imageUrl;
  let resolvedTotal=body.totalUnits??null;
  if(mediaType==='anime'){
   const a=engine.byId.get(id);
   if(a){
    if(!resolvedTitle)resolvedTitle=a.title;
    if(!resolvedImage)resolvedImage=a.imageUrl;
    if(resolvedTotal===null)resolvedTotal=a.episodes??null;
   }
  }
  const res=await db.query(
   `INSERT INTO user_media_progress(profile_id,media_type,external_id,title,image_url,current_unit,total_units,current_arc_title,memory_note,status,updated_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,now())
    ON CONFLICT (profile_id,media_type,external_id) DO UPDATE SET
     title=CASE WHEN excluded.title<>'' THEN excluded.title ELSE user_media_progress.title END,
     image_url=CASE WHEN excluded.image_url<>'' THEN excluded.image_url ELSE user_media_progress.image_url END,
     current_unit=excluded.current_unit,
     total_units=COALESCE(excluded.total_units,user_media_progress.total_units),
     current_arc_title=excluded.current_arc_title,
     memory_note=excluded.memory_note,
     status=excluded.status,
     updated_at=now()
    RETURNING media_type,external_id,title,image_url,current_unit,total_units,current_arc_title,memory_note,status,updated_at`,
   [p.id,mediaType,id,resolvedTitle,resolvedImage,body.currentUnit??null,resolvedTotal,body.currentArcTitle,body.memoryNote,body.status]
  );
  const row=res.rows[0];
  const curUnit=row.current_unit!==null?Number(row.current_unit):null;
  const totUnits=row.total_units!==null?Number(row.total_units):null;
  const updatedAt=new Date(row.updated_at).toISOString();
  const delta=computeCatchUpDelta({currentUnit:curUnit,totalUnits:totUnits,updatedAt});
  return {
   ok:true,
   progress:{
    mediaType,
    externalId:id,
    title:String(row.title||''),
    imageUrl:String(row.image_url||''),
    currentUnit:curUnit,
    totalUnits:totUnits,
    currentArcTitle:String(row.current_arc_title||''),
    memoryNote:String(row.memory_note||''),
    status:row.status,
    updatedAt,
    ...delta,
   },
  };
 }catch(e){if(!err(reply,e))throw e}
});

app.get('/api/library/resume',async(req)=>{
 const p=getProfile(req);
 const r=await db.query(
  "SELECT media_type,external_id,title,image_url,current_unit,total_units,current_arc_title,memory_note,status,updated_at FROM user_media_progress WHERE profile_id=$1 ORDER BY CASE WHEN status='on_hold' THEN 0 WHEN status='in_progress' THEN 1 ELSE 2 END, updated_at ASC LIMIT 40",
  [p.id]
 );
 const items=r.rows.map((row:any)=>{
  const mediaType=row.media_type as 'anime'|'manga';
  const externalId=Number(row.external_id);
  const animeObj=mediaType==='anime'?engine.byId.get(externalId):undefined;
  const totalUnits=animeObj?.episodes??(row.total_units!==null?Number(row.total_units):null);
  const currentUnit=row.current_unit!==null?Number(row.current_unit):null;
  const updatedAt=new Date(row.updated_at).toISOString();
  const delta=computeCatchUpDelta({currentUnit,totalUnits,updatedAt});
  return {
   mediaType,
   externalId,
   title:String(row.title||animeObj?.title||`#${externalId}`),
   imageUrl:String(row.image_url||animeObj?.imageUrl||''),
   currentUnit,
   totalUnits,
   currentArcTitle:String(row.current_arc_title||''),
   memoryNote:String(row.memory_note||''),
   status:String(row.status||'in_progress'),
   updatedAt,
   ...delta,
  };
 });
 return {items};
});
app.get('/api/anime/:id/explain',async(req,reply)=>{
 const id=Number((req.params as any).id),anime=engine.byId.get(id),p=getProfile(req);
 if(!anime||(!p.nsfwEnabled&&isNsfwAnime(anime)))return reply.code(404).send({error:'Anime not found'});
 const h=await history(p.id);
 const scored=engine.scoreAndExplainAnime(id,p,h);
 if(!scored)return reply.code(404).send({error:'Anime not found'});
 let reviewSource='none';
 let seer=synthesizeSeerExplanation([],scored.aspectDemand);
 if(!isHentaiAnime(anime)){
  const fetched=await fetchAnimeReviewsForSeer(db,id);
  reviewSource=fetched.source;
  if(fetched.reviews.length>0){
   seer=synthesizeSeerExplanation(fetched.reviews,scored.aspectDemand,{
    extraThemeTerms:[...anime.genres,...anime.themes],
    targetPositive:scored.relevance>=-0.15,
   });
  }
 }
 return {
  animeId:id,
  matchPercent:scored.matchPercent,
  relevance:scored.relevance,
  denseVisualSim:scored.denseVisualSim,
  engineExplanation:scored.explanation,
  matchedTags:scored.matchedTags,
  aspectDemand:scored.aspectDemand,
  reviewSource,
  seer,
 };
});
app.get('/api/anime/:id',async(req,reply)=>{const id=Number((req.params as any).id);const item=engine.byId.get(id);const p=getProfile(req);if(!item||(!p.nsfwEnabled&&isNsfwAnime(item)))return reply.code(404).send({error:'Anime not found'});return item});
// Strict franchise sequel gate: locked sequels are excluded BEFORE MMR so entry-level
// parts are never crowded out, and only unlock once all preceding parts are marked Watched.
const getWatchedSet=async(profileId:string,h:Awaited<ReturnType<typeof history>>)=>{
 const latest=new Map<number,typeof h[number]>();for(const x of h){latest.delete(x.animeId);latest.set(x.animeId,x)}
 const watched=new Set<number>([...latest.values()].filter(x=>x.action==='watched').map(x=>x.animeId));
 const external=await db.query('SELECT mal_id FROM external_watched WHERE profile_id=$1',[profileId]);
 for(const x of external.rows)watched.add(Number(x.mal_id));
 return watched;
};
const warmingFranchiseIds=new Set<number>();
function warmFranchiseRelationsInBackground(ids:number[]){
 const todo=ids.filter(id=>!localRelations.has(id)&&!warmingFranchiseIds.has(id)).slice(0,24);
 if(!todo.length)return;
 for(const id of todo)warmingFranchiseIds.add(id);
 void (async()=>{
  try{
   const graph=await fetchFranchiseRelations(db,todo);
   for(const [id,items] of graph.relations)localRelations.set(id,items);
  }catch{}finally{
   for(const id of todo)warmingFranchiseIds.delete(id);
  }
 })();
}

app.get('/api/recommendations',async(req,reply)=>{
 const parsed=recomQuery.safeParse(req.query);if(!parsed.success)return reply.code(400).send({error:'Invalid recommendation options'});
 const p=getProfile(req);const wanted=parsed.data.size;
 const [h,externalRows,cooldown]=await Promise.all([
  history(p.id),
  db.query('SELECT mal_id FROM external_watched WHERE profile_id=$1',[p.id]),
  db.query('SELECT anime_id,eligible_after FROM reentry_queue WHERE profile_id=$1',[p.id])
 ]);
 const latest=new Map<number,typeof h[number]>();for(const x of h){latest.delete(x.animeId);latest.set(x.animeId,x)}
 const watched=new Set<number>([...latest.values()].filter(x=>x.action==='watched').map(x=>x.animeId));
 for(const x of externalRows.rows)watched.add(Number(x.mal_id));
 const recentActions=h.filter(x=>x.source!=='onboarding').slice(-3).map(x=>x.action);const pivot=recentActions.length===3&&(recentActions.every(x=>x==='pass')||recentActions.every(x=>x==='watched'));
 const blocked=cooldown.rows.filter(x=>h.length<Number(x.eligible_after)).map(x=>Number(x.anime_id));
 const candidates=engine.recommend(p,h,{...parsed.data,pivot,lambda:pivot?0.57:parsed.data.lambda,exclude:blocked,size:Math.max(wanted*4,48),guard:true,watchedIds:[...watched],seed:p.id,visualWeight:p.mode==='eyecandy'?.78:p.mode==='content'?.16:.33,lapsed:p.mode==='lapsed',nsfwEnabled:Boolean(p.nsfwEnabled)}).filter(x=>x.anime.score!==null&&Number.isFinite(x.anime.score)&& (p.lengthPreference!=='one'||(x.anime.episodes===1&&/movie/i.test(x.anime.type))));
 // Use cached localRelations immediately on the hot swipe path (<15ms); warm uncached IDs asynchronously.
 const relations=new Map<number,Relation[]>(),verified=new Set<number>();
 const uncachedIds:number[]=[];
 for(const c of candidates){
  const local=localRelations.get(c.anime.id);
  if(local){relations.set(c.anime.id,local);verified.add(c.anime.id);}
  else uncachedIds.push(c.anime.id);
 }
 if(uncachedIds.length)warmFranchiseRelationsInBackground(uncachedIds);
 const visited=new Set(candidates.map(x=>x.anime.id));
 let frontier=[...relations.values()].flat().filter(r=>isPrerequisiteRelation(r.relationType)&&r.idMal&&engine.byId.has(r.idMal)).map(r=>r.idMal!);
 const uncachedAncestors:number[]=[];
 for(let depth=0;depth<6&&frontier.length;depth++){
  const pending=[...new Set(frontier)].filter(id=>!visited.has(id));if(!pending.length)break;
  const nextFrontier:number[]=[];
  for(const id of pending){
   visited.add(id);
   const local=localRelations.get(id);
   if(local){
    relations.set(id,local);verified.add(id);
    for(const r of local)if(isPrerequisiteRelation(r.relationType)&&r.idMal&&engine.byId.has(r.idMal))nextFrontier.push(r.idMal);
   }else uncachedAncestors.push(id);
  }
  frontier=nextFrontier;
 }
 if(uncachedAncestors.length)warmFranchiseRelationsInBackground(uncachedAncestors);
 const warning:string|null=null;
 const locked:Array<{animeId:number;title:string;prequels:Relation[]}> = [];
 const eligible=candidates.filter(x=>{
  const missing=new Map<number|string,Relation>();
  const put=(r:Relation)=>missing.set(r.idMal??`unknown:${r.title}`,r);
  // Always apply dataset roots even if AniList responds with an empty list.
  for(const r of datasetMissing(x.anime,catalog,watched,titleIndex,engine.byId))put(r);
  const stack=[x.anime.id],seenIds=new Set<number>();let ancestryUnknown=false;
  while(stack.length){
   const current=stack.pop()!;if(seenIds.has(current))continue;seenIds.add(current);
   if(!verified.has(current)){ancestryUnknown=true;continue;}
   for(const r of (relations.get(current)??[]).filter(r=>isPrerequisiteRelation(r.relationType))){
    if(!r.idMal){put(r);continue;}
    if(!watched.has(r.idMal))put(r);
    if(engine.byId.has(r.idMal))stack.push(r.idMal);
   }
  }
  // If AniList is down or mapping absent, explicit sequel signals are
  // blocked rather than incorrectly assumed to be standalone anime.
  if(ancestryUnknown&&sequelHint(x.anime)&&missing.size===0){
   put({idMal:null,title:'Chưa xác minh được chuỗi PREQUEL',relationType:'UNVERIFIED_SEQUEL'});
  }
  if(missing.size){locked.push({animeId:x.anime.id,title:x.anime.title,prequels:[...missing.values()]});return false;}
  return true;
 });
 const result=eligible.slice(0,wanted);
 void db.query('INSERT INTO recommendation_events (profile_id,anime_ids) VALUES ($1,$2)',[p.id,result.map(x=>x.anime.id)]).catch(()=>{});
 return {items:result,pivot:{active:pivot,reason:pivot?'3 lần liên tiếp Pass hoặc Watched — khám phá mở rộng và Hidden Gems':null},totalHistory:h.length,franchise:{status:uncachedIds.length?'partial':'verified',warning,verified:verified.size,candidates:candidates.length,locked}};
});
// Mark a prerequisite as watched even when MAL ID does not exist in our local catalog.
app.post('/api/franchise/external-watched',async(req,reply)=>{
 const body=z.object({malId:z.number().int().positive(),title:z.string().max(250).default('')}).safeParse(req.body);
 if(!body.success)return reply.code(400).send({error:'Invalid MAL ID'});
 const p=getProfile(req);
 await db.query('INSERT INTO external_watched(profile_id,mal_id,title) VALUES ($1,$2,$3) ON CONFLICT (profile_id,mal_id) DO NOTHING',[p.id,body.data.malId,body.data.title]);
 return {ok:true};
});
// Detailed gate inspection for a specific anime, including prequels absent from local CSV.
app.get('/api/franchise/:id',async(req,reply)=>{
 const id=Number((req.params as any).id),anime=engine.byId.get(id);
 if(!anime)return reply.code(404).send({error:'Anime not found'});
 const p=getProfile(req),hist=await history(p.id);
 const watched=await getWatchedSet(p.id,hist);
 let relList=localRelations.get(id);
 let isVerified=!!relList;
 let warning:string|null=null;
 if(!relList){
  const graph=await fetchFranchiseRelations(db,[id]);
  relList=graph.relations.get(id)??[];
  isVerified=graph.verified.has(id);
  warning=graph.warning;
  if(isVerified)localRelations.set(id,relList);
 }
 const prequels=relList.filter(r=>isPrerequisiteRelation(r.relationType)).map(r=>({...r,watched:!!r.idMal&&watched.has(r.idMal)}));
 const datasetPrerequisites=datasetMissing(anime,catalog,watched,titleIndex).map(r=>({idMal:r.idMal,title:r.title,watched:false}));
 const unknown=!isVerified&&sequelHint(anime);
 return {animeId:id,title:anime.title,source:isVerified?'anilist':'dataset',warning,locked:unknown||prequels.some(x=>!x.watched)||datasetPrerequisites.length>0,prequels,datasetPrerequisites,unverified:unknown};
});
app.post('/api/feedback',async(req,reply)=>{try{const b=feedbackBody.parse(req.body);if(!engine.byId.has(b.animeId))return reply.code(404).send({error:'Anime not found'});const p=getProfile(req);const [,r]=await Promise.all([db.query('DELETE FROM reentry_queue WHERE profile_id=$1 AND anime_id=$2',[p.id,b.animeId]),db.query('INSERT INTO interactions (profile_id,anime_id,action) VALUES ($1,$2,$3) RETURNING id',[p.id,b.animeId,b.action])]);let unlocked:Array<{id:number;title:string}>=[];if(b.action==='watched'){const h=await history(p.id);const watched=await getWatchedSet(p.id,h);const today=new Date().toISOString().slice(0,10);unlocked=engine.getUnlockedBy(b.animeId,watched).filter(a=>(p.nsfwEnabled||!isNsfwAnime(a))&&a.score!==null&&Number.isFinite(a.score)&&!!a.airedFrom&&a.airedFrom.slice(0,10)<=today&&!/not yet aired|not aired|upcoming/i.test(a.status??'')).map(a=>({id:a.id,title:a.title}));}return {ok:true,id:Number(r.rows[0].id),unlocked}}catch(e){if(!err(reply,e))throw e}});
app.post('/api/feedback/undo',async(req)=>{const p=getProfile(req);const deleted=await db.query('DELETE FROM interactions WHERE id=(SELECT MAX(id) FROM interactions WHERE profile_id=$1) AND profile_id=$1 RETURNING anime_id,action',[p.id]);return {undone:deleted.rows[0]??null}});
// Tonight pick: deterministic per day and reroll, across all 5 domains (or inside a custom folder/playlist).
app.get('/api/library/pick-tonight',async(req,reply)=>{
 const query=z.object({
  reroll:z.coerce.number().int().min(0).max(1000).default(0),
  domain:z.enum(['anime','yomi','play','tabi','oto']).default('anime'),
  folderId:z.string().uuid().optional()
 }).safeParse(req.query);
 if(!query.success)return reply.code(400).send({error:'Invalid pick-tonight query'});
 const p=getProfile(req);
 const today=new Date().toISOString().slice(0,10);
 const hashStr=(str:string)=>{let n=2166136261;for(let i=0;i<str.length;i++)n=Math.imul(n^str.charCodeAt(i),16777619);return (n>>>0)/4294967295};

 // If a custom folder or playlist is specified, pick directly from its items.
 if(query.data.folderId){
  const folderRes=await db.query('SELECT id,name,domain FROM user_library_folders WHERE id=$1 AND profile_id=$2',[query.data.folderId,p.id]);
  if(!folderRes.rowCount)return reply.code(404).send({error:'Folder not found'});
  const folder=folderRes.rows[0];
  const itemsRes=await db.query('SELECT item_id,title,subtitle,image_url,meta FROM user_library_folder_items WHERE folder_id=$1 ORDER BY position ASC, added_at DESC',[folder.id]);
  const ranked=itemsRes.rows.map((row:any)=>({
   item:{id:String(row.item_id),title:String(row.title),subtitle:String(row.subtitle||''),imageUrl:String(row.image_url||''),meta:row.meta||{}},
   rank:hashStr(`${today}:${p.id}:${folder.id}:${row.item_id}`)
  })).sort((a,b)=>b.rank-a.rank);
  const picked=ranked.length?ranked[query.data.reroll%ranked.length]:undefined;
  if(!picked)return {domain:folder.domain,anime:null,item:null,eligibleCount:0,date:today,reason:`"${folder.name}" chưa có mục nào.`,factors:null};
  const animeObj=folder.domain==='anime'?engine.byId.get(Number(picked.item.id))??null:null;
  return {
   domain:folder.domain,
   anime:animeObj,
   item:picked.item,
   eligibleCount:ranked.length,
   date:today,
   reason:`Chọn từ ${folder.domain==='oto'?'Playlist':'Folder'} "${folder.name}" · ${ranked.length} ứng viên`,
   factors:null
  };
 }

 if(query.data.domain==='anime'){
  const [h,w]=await Promise.all([history(p.id),db.query('SELECT anime_id FROM watchlist WHERE profile_id=$1',[p.id])]);
  const latest=new Map<number,typeof h[number]>();for(const x of h)latest.set(x.animeId,x);
  const excluded=new Set<number>(w.rows.map(x=>Number(x.anime_id)));
  const list=[...latest.values()].filter(x=>x.action==='like'&&!excluded.has(x.animeId)).map(x=>engine.byId.get(x.animeId)).filter((a):a is Anime=>!!a&&(p.nsfwEnabled||!isNsfwAnime(a)));
  const ranked=list.map(a=>{
   const looHistory=list.length>1?h.filter(x=>x.animeId!==a.id):h;
   const denseSim=engine.visualSimilarity(a.id,looHistory,p.mode==='lapsed');
   const signals=computeTasteSignals(a,p,looHistory,engine.byId,denseSim);
   const quality=bayesianQuality(a);
   const suitability=Math.max(0,Math.min(1,(signals.score+1)/2));
   const discovery=hashStr(today+p.id+a.id);
   return {anime:a,signals,quality,discovery,rank:0.50*quality+0.40*suitability+0.10*discovery};
  }).sort((a,b)=>b.rank-a.rank);
  const selected=ranked.length?ranked[query.data.reroll%ranked.length]:undefined;
  if(!selected)return {domain:'anime',anime:null,item:null,eligibleCount:0,date:today,reason:'Chưa có anime đã Like và chưa nằm trong Watchlist.',factors:null};
  const {anime,signals,quality,discovery}=selected;
  const positive=signals.channels.filter(x=>x.value!==null&&x.value>0).sort((a,b)=>b.weight*(b.value??0)-a.weight*(a.value??0));
  const label:{[key:string]:string}={genre:'Genre',theme:'Themes / mô típ',visual:'Visual style'};
  const details=positive.slice(0,2).map(x=>`${label[x.name]} phù hợp (${Math.round((x.value??0)*100)}% tín hiệu, trọng số ${Math.round(x.weight*100)}%)`);
  const reason=[`Đã Like và chưa thêm vào Watchlist`,...details,`rating ★ ${(anime.score??0).toFixed(2)}/10`, `được chọn từ ${ranked.length} ứng viên`].join(' · ');
  return {
   domain:'anime',
   anime,
   item:{id:String(anime.id),title:anime.title,subtitle:`★ ${(anime.score??0).toFixed(2)} · ${anime.year??'—'} · ${anime.type}`,imageUrl:anime.imageUrl,meta:{genres:anime.genres.slice(0,4)}},
   eligibleCount:ranked.length,
   date:today,
   reason,
   factors:{mode:p.mode,weights:signals.modeWeights,channels:signals.channels,quality:Number(quality.toFixed(3)),discovery:Number(discovery.toFixed(3))}
  };
 }

 if(query.data.domain==='yomi'){
  const rows=await db.query('SELECT yomi_id,action,format,title,genres,themes,image_url FROM musubi_yomi_feedback WHERE profile_id=$1 ORDER BY id ASC',[p.id]);
  const latest=new Map<number,any>();
  for(const r of rows.rows)latest.set(Number(r.yomi_id),r);
  const pool=[...latest.values()].filter(r=>r.action==='want');
  const fallbackPool=pool.length?pool:[...latest.values()].filter(r=>r.action==='read');
  const ranked=fallbackPool.map(r=>({
   item:{id:String(r.yomi_id),title:String(r.title),subtitle:`${r.format==='NOVEL'?'Light Novel':'Manga'} · ${(r.genres||[]).slice(0,3).join(', ')}`,imageUrl:String(r.image_url||''),meta:{format:r.format,action:r.action,genres:r.genres||[]}},
   rank:hashStr(`${today}:${p.id}:yomi:${r.yomi_id}`)+(r.action==='want'?0.25:0)
  })).sort((a,b)=>b.rank-a.rank);
  const picked=ranked.length?ranked[query.data.reroll%ranked.length]:undefined;
  if(!picked)return {domain:'yomi',anime:null,item:null,eligibleCount:0,date:today,reason:'Chưa có Manga/Light Novel nào trong Reading List. Hãy lưu vài bộ ở YomiMatch.',factors:null};
  return {domain:'yomi',anime:null,item:picked.item,eligibleCount:ranked.length,date:today,reason:`Chọn ngẫu nhiên thông minh từ Reading List (${ranked.length} bộ)`,factors:null};
 }

 // play, tabi, oto via musubi_domain_feedback
 const dom=query.data.domain;
 const rows=await db.query('SELECT item_id,action,title,tags,meta FROM musubi_domain_feedback WHERE profile_id=$1 AND domain=$2 ORDER BY id ASC',[p.id,dom]);
 const latest=new Map<string,any>();
 for(const r of rows.rows)latest.set(String(r.item_id),r);
 const positiveActions=new Set(['want','like','love','play','visit','save','bookmark']);
 const pool=[...latest.values()].filter(r=>positiveActions.has(String(r.action||'').toLowerCase()));
 const ids=pool.map(r=>String(r.item_id));
 const imageById=new Map<string,string>();
 const extraSubById=new Map<string,string>();
 if(dom==='play'&&ids.length){
  const vns=await db.query('SELECT id,image_url,length_label,score FROM visual_novels WHERE id=ANY($1)',[ids]);
  for(const v of vns.rows){imageById.set(String(v.id),String(v.image_url||''));extraSubById.set(String(v.id),`${v.length_label||'Visual Novel'}${v.score?` · ★ ${Number(v.score).toFixed(1)}`:''}`);}
 }else if(dom==='oto'&&ids.length){
  const tracks=await db.query('SELECT id,artist,artwork_url,bpm,camelot_key FROM oto_tracks WHERE id=ANY($1)',[ids]);
  for(const t of tracks.rows){imageById.set(String(t.id),String(t.artwork_url||''));extraSubById.set(String(t.id),`${t.artist} · ${t.bpm} BPM · ${t.camelot_key}`);}
 }
 const ranked=pool.map(r=>{
  const id=String(r.item_id);
  const meta=r.meta||{};
  return {
   item:{
    id,
    title:String(r.title||id),
    subtitle:extraSubById.get(id)||(meta.artist?`${meta.artist}${meta.bpm?` · ${meta.bpm} BPM`:''}`:(Array.isArray(r.tags)?r.tags.slice(0,3).join(' · '):'')),
    imageUrl:imageById.get(id)||String(meta.imageUrl||meta.artworkUrl||''),
    meta:{action:r.action,tags:r.tags||[],...meta}
   },
   rank:hashStr(`${today}:${p.id}:${dom}:${id}`)
  };
 }).sort((a,b)=>b.rank-a.rank);
 const picked=ranked.length?ranked[query.data.reroll%ranked.length]:undefined;
 const emptyLabel=dom==='play'?'Visual Novel':dom==='tabi'?'địa điểm hành hương':'bài nhạc Nhật';
 if(!picked)return {domain:dom,anime:null,item:null,eligibleCount:0,date:today,reason:`Chưa có ${emptyLabel} đã lưu nào. Hãy thêm từ trang ${dom==='play'?'PlayMatch':dom==='tabi'?'TabiMatch':'OtoMatch'}.`,factors:null};
 return {domain:dom,anime:null,item:picked.item,eligibleCount:ranked.length,date:today,reason:`Gợi ý tối nay cho ${emptyLabel} · chọn từ ${ranked.length} mục đã lưu`,factors:null};
});

app.get('/api/library',async(req)=>{const p=getProfile(req);const [h,w]=await Promise.all([history(p.id),db.query('SELECT anime_id FROM watchlist WHERE profile_id=$1',[p.id])]);const latest=new Map<number,typeof h[number]>();for(const x of h){latest.delete(x.animeId);latest.set(x.animeId,x)}const allow=(a?:Anime):a is Anime=>!!a&&(Boolean(p.nsfwEnabled)||!isNsfwAnime(a));const list=(action:Action)=>[...latest.values()].filter(x=>x.action===action).map(x=>engine.byId.get(x.animeId)).filter(allow);
 return {history:h,liked:list('like'),passed:list('pass'),watched:list('watched'),watchlist:w.rows.map(x=>engine.byId.get(x.anime_id)).filter(allow)};
});

app.get('/api/library/unified',async(req)=>{
 const p=getProfile(req);
 const [h,w,yomiRows,domRows,folderRows,folderItemRows,progressRows]=await Promise.all([
  history(p.id),
  db.query('SELECT anime_id FROM watchlist WHERE profile_id=$1',[p.id]),
  db.query('SELECT yomi_id,action,format,title,genres,themes,image_url,created_at FROM musubi_yomi_feedback WHERE profile_id=$1 ORDER BY id ASC',[p.id]),
  db.query('SELECT domain,item_id,action,title,tags,meta,created_at FROM musubi_domain_feedback WHERE profile_id=$1 ORDER BY id ASC',[p.id]),
  db.query('SELECT id,domain,name,category,color,position,created_at FROM user_library_folders WHERE profile_id=$1 ORDER BY position ASC, created_at ASC',[p.id]),
  db.query('SELECT fi.folder_id,fi.item_id,fi.title,fi.subtitle,fi.image_url,fi.meta,fi.position FROM user_library_folder_items fi JOIN user_library_folders f ON f.id=fi.folder_id WHERE f.profile_id=$1 ORDER BY fi.position ASC, fi.added_at ASC',[p.id]),
  db.query('SELECT media_type,external_id,title,image_url,current_unit,total_units,current_arc_title,memory_note,status,updated_at FROM user_media_progress WHERE profile_id=$1 ORDER BY updated_at DESC LIMIT 200',[p.id]),
 ]);

 // 1. Anime
 const latestAnime=new Map<number,typeof h[number]>();
 for(const x of h){latestAnime.delete(x.animeId);latestAnime.set(x.animeId,x);}
 const allowAnime=(a?:Anime):a is Anime=>!!a&&(Boolean(p.nsfwEnabled)||!isNsfwAnime(a));
 const animeByAction=(action:Action)=>[...latestAnime.values()].filter(x=>x.action===action).map(x=>engine.byId.get(x.animeId)).filter(allowAnime);

 // 2. Yomi (Manga / Light Novel)
 const latestYomi=new Map<number,any>();
 for(const r of yomiRows.rows){latestYomi.delete(Number(r.yomi_id));latestYomi.set(Number(r.yomi_id),r);}
 const yomiList=(act:string)=>[...latestYomi.values()].filter(r=>r.action===act).map(r=>({
  id:String(r.yomi_id),title:String(r.title),format:String(r.format||'MANGA'),genres:r.genres||[],themes:r.themes||[],imageUrl:String(r.image_url||''),action:r.action
 }));

 // 3. Play, Tabi, Oto
 const byDom:{play:Map<string,any>;tabi:Map<string,any>;oto:Map<string,any>}={play:new Map(),tabi:new Map(),oto:new Map()};
 for(const r of domRows.rows){
  const d=r.domain as 'play'|'tabi'|'oto';
  if(byDom[d]){byDom[d].delete(String(r.item_id));byDom[d].set(String(r.item_id),r);}
 }
 const playIds=[...byDom.play.keys()];
 const otoIds=[...byDom.oto.keys()];
 const [vnMetaRes,otoMetaRes]=await Promise.all([
  playIds.length?db.query('SELECT id,title,image_url,length_label,score,genres FROM visual_novels WHERE id=ANY($1)',[playIds]):Promise.resolve({rows:[]}),
  otoIds.length?db.query('SELECT id,title,artist,artwork_url,bpm,camelot_key,music_genres FROM oto_tracks WHERE id=ANY($1)',[otoIds]):Promise.resolve({rows:[]}),
 ]);
 const vnMap=new Map<string,any>(vnMetaRes.rows.map((x:any)=>[String(x.id),x]));
 const otoMap=new Map<string,any>(otoMetaRes.rows.map((x:any)=>[String(x.id),x]));

 const mapPlay=(r:any)=>{
  const id=String(r.item_id);const dbItem=vnMap.get(id);const m=r.meta||{};
  return {id,title:String(dbItem?.title||r.title||id),subtitle:dbItem?`${dbItem.length_label}${dbItem.score?` · ★ ${Number(dbItem.score).toFixed(1)}`:''}`:(Array.isArray(r.tags)?r.tags.slice(0,3).join(' · '):''),imageUrl:String(dbItem?.image_url||m.imageUrl||''),action:String(r.action),tags:dbItem?.genres||r.tags||[]};
 };
 const mapTabi=(r:any)=>{
  const id=String(r.item_id);const m=r.meta||{};
  return {id,title:String(r.title||id),subtitle:String(m.region||m.prefecture||(Array.isArray(r.tags)?r.tags.slice(0,3).join(' · '):'Seichi Junrei')),imageUrl:String(m.imageUrl||''),action:String(r.action),tags:r.tags||[]};
 };
 const mapOto=(r:any)=>{
  const id=String(r.item_id);const dbItem=otoMap.get(id);const m=r.meta||{};
  return {id,title:String(dbItem?.title||r.title||id),subtitle:dbItem?`${dbItem.artist} · ${dbItem.bpm} BPM · ${dbItem.camelot_key}`:String(m.artist||'Japanese Music'),imageUrl:String(dbItem?.artwork_url||m.artworkUrl||m.imageUrl||''),action:String(r.action),tags:dbItem?.music_genres||r.tags||[]};
 };

 const itemsByFolder=new Map<string,any[]>();
 for(const fi of folderItemRows.rows){
  const fid=String(fi.folder_id);
  const arr=itemsByFolder.get(fid)??[];
  arr.push({itemId:String(fi.item_id),title:String(fi.title),subtitle:String(fi.subtitle||''),imageUrl:String(fi.image_url||''),meta:fi.meta||{},position:Number(fi.position||0)});
  itemsByFolder.set(fid,arr);
 }
 const folders=folderRows.rows.map((f:any)=>({
  id:String(f.id),domain:String(f.domain),name:String(f.name),category:String(f.category||''),color:String(f.color||'#d94c3a'),position:Number(f.position||0),
  items:itemsByFolder.get(String(f.id))??[]
 }));

 const progressMap:Record<string,{currentUnit:number|null;totalUnits:number|null;currentArcTitle:string;memoryNote:string;status:string;updatedAt:string;newUnitsAvailable:number;daysSinceUpdate:number;isLapsed:boolean}>={};
 for(const pr of progressRows.rows){
  const mType=String(pr.media_type);
  const extId=Number(pr.external_id);
  const aObj=mType==='anime'?engine.byId.get(extId):undefined;
  const totUnits=aObj?.episodes??(pr.total_units!==null?Number(pr.total_units):null);
  const curUnit=pr.current_unit!==null?Number(pr.current_unit):null;
  const upd=new Date(pr.updated_at).toISOString();
  const delta=computeCatchUpDelta({currentUnit:curUnit,totalUnits:totUnits,updatedAt:upd});
  progressMap[`${mType}:${extId}`]={
   currentUnit:curUnit,
   totalUnits:totUnits,
   currentArcTitle:String(pr.current_arc_title||''),
   memoryNote:String(pr.memory_note||''),
   status:String(pr.status||'in_progress'),
   updatedAt:upd,
   ...delta,
  };
 }

 return {
  anime:{liked:animeByAction('like'),watched:animeByAction('watched'),passed:animeByAction('pass'),watchlist:w.rows.map(x=>engine.byId.get(x.anime_id)).filter(allowAnime)},
  yomi:{want:yomiList('want'),read:yomiList('read'),pass:yomiList('pass')},
  play:{saved:[...byDom.play.values()].filter(r=>r.action!=='pass').map(mapPlay),pass:[...byDom.play.values()].filter(r=>r.action==='pass').map(mapPlay)},
  tabi:{saved:[...byDom.tabi.values()].filter(r=>r.action!=='pass').map(mapTabi),pass:[...byDom.tabi.values()].filter(r=>r.action==='pass').map(mapTabi)},
  oto:{liked:[...byDom.oto.values()].filter(r=>r.action!=='pass').map(mapOto),pass:[...byDom.oto.values()].filter(r=>r.action==='pass').map(mapOto)},
  folders,
  progressMap
 };
});

// Unified Library item detail lookup for Manga/LN (yomi), Music (oto), and Places (tabi)
app.get('/api/library/item/:domain/:id',async(req,reply)=>{
 const domain=String((req.params as any)?.domain||'').trim();
 const itemId=String((req.params as any)?.id||'').trim();
 if(!itemId||itemId.length>140)return reply.code(400).send({error:'Invalid item id'});
 const p=getProfile(req);

 if(domain==='yomi'){
  const numId=Number(itemId);
  if(!Number.isInteger(numId)||numId<=0)return reply.code(400).send({error:'Invalid Yomi ID'});
  const cacheKey=`yomi_item_detail_${numId}`;
  const cached=await db.query("SELECT payload FROM musubi_yomi_cache WHERE cache_key=$1 AND fetched_at > now() - interval '7 days'",[cacheKey]);
  if(cached.rowCount&&cached.rows[0]?.payload)return {domain:'yomi',item:cached.rows[0].payload};
  // Try AniList live fetch for rich metadata
  let item:Record<string,unknown>|null=null;
  const ctrl=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(),6500);
  try{
   const query=`query($id:Int){Media(id:$id,type:MANGA){id idMal format status chapters volumes averageScore startDate{year} title{romaji english native} description(asHtml:false) genres tags{name rank isMediaSpoiler} coverImage{extraLarge large} bannerImage siteUrl}}`;
   const res=await fetch('https://graphql.anilist.co',{
    method:'POST',
    headers:{'Content-Type':'application/json',Accept:'application/json'},
    body:JSON.stringify({query,variables:{id:numId}}),
    signal:ctrl.signal,
   });
   if(res.ok){
    const json=await res.json() as any;
    const m=json?.data?.Media;
    if(m){
     const cleanDesc=String(m.description||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
     item={
      id:Number(m.id),
      idMal:m.idMal??null,
      title:String(m.title?.english||m.title?.romaji||'Unknown'),
      titleNative:String(m.title?.native||''),
      format:String(m.format||'MANGA'),
      status:String(m.status||''),
      chapters:m.chapters??null,
      volumes:m.volumes??null,
      year:m.startDate?.year??null,
      score:m.averageScore?Number((m.averageScore/10).toFixed(2)):null,
      genres:Array.isArray(m.genres)?m.genres:[],
      themes:Array.isArray(m.tags)?m.tags.filter((t:any)=>!t.isMediaSpoiler).slice(0,10).map((t:any)=>String(t.name)):[],
      synopsis:cleanDesc,
      imageUrl:String(m.coverImage?.extraLarge||m.coverImage?.large||''),
      bannerUrl:String(m.bannerImage||''),
      siteUrl:String(m.siteUrl||`https://anilist.co/manga/${numId}`),
     };
     await db.query('INSERT INTO musubi_yomi_cache(cache_key,payload,fetched_at) VALUES ($1,$2::jsonb,now()) ON CONFLICT(cache_key) DO UPDATE SET payload=excluded.payload,fetched_at=now()',[cacheKey,JSON.stringify(item)]).catch(()=>{});
    }
   }
  }catch{}finally{clearTimeout(timer);}
  if(!item){
   const fb=await db.query('SELECT yomi_id,format,title,genres,themes,image_url FROM musubi_yomi_feedback WHERE profile_id=$1 AND yomi_id=$2 ORDER BY id DESC LIMIT 1',[p.id,numId]);
   if(!fb.rowCount)return reply.code(404).send({error:'Không tìm thấy thông tin Manga / Light Novel này.'});
   const r=fb.rows[0];
   item={
    id:numId,
    title:String(r.title||`#${numId}`),
    titleNative:'',
    format:String(r.format||'MANGA'),
    status:'',
    chapters:null,
    volumes:null,
    year:null,
    score:null,
    genres:Array.isArray(r.genres)?r.genres:[],
    themes:Array.isArray(r.themes)?r.themes:[],
    synopsis:'',
    imageUrl:String(r.image_url||''),
    bannerUrl:'',
    siteUrl:`https://anilist.co/manga/${numId}`,
   };
  }
  return {domain:'yomi',item};
 }

 if(domain==='oto'){
  const track=await findOtoTrackById(db,itemId);
  if(track)return {domain:'oto',item:track};
  const fb=await db.query("SELECT item_id,title,tags,meta FROM musubi_domain_feedback WHERE profile_id=$1 AND domain='oto' AND item_id=$2 ORDER BY id DESC LIMIT 1",[p.id,itemId]);
  if(!fb.rowCount)return reply.code(404).send({error:'Không tìm thấy thông tin bài nhạc này.'});
  const r=fb.rows[0],m=r.meta||{};
  return {
   domain:'oto',
   item:{
    id:itemId,
    title:String(r.title||itemId),
    artist:String(m.artist||'Japanese Artist'),
    album:String(m.album||''),
    year:Number(m.year||2020),
    musicGenres:Array.isArray(r.tags)?r.tags:[],
    moods:Array.isArray(m.moods)?m.moods:[],
    era:String(m.era||''),
    bpmFeel:String(m.bpmFeel||(m.bpm?`${m.bpm} BPM`:'')),
    bpm:Number(m.bpm||112),
    camelotKey:String(m.camelotKey||''),
    energy:Number(m.energy||0.6),
    visualAffinities:[],
    animeDNAHints:[],
    culturalStory:String(m.culturalStory||''),
    songMeaning:m.songMeaning?String(m.songMeaning):null,
    isInstrumental:false,
    previewUrl:m.previewUrl?String(m.previewUrl):null,
    streamUrl:m.previewUrl&&isAllowedOtoAudioUrl(String(m.previewUrl))?`/api/musubi/oto/stream?url=${encodeURIComponent(String(m.previewUrl))}`:null,
    artworkUrl:String(m.artworkUrl||m.imageUrl||''),
    appleMusicUrl:m.appleMusicUrl?String(m.appleMusicUrl):undefined,
    youtubeMusicUrl:`https://music.youtube.com/search?q=${encodeURIComponent(`${m.artist||''} ${r.title||itemId}`.trim())}`,
    spotifySearchUrl:`https://open.spotify.com/search/${encodeURIComponent(`${m.artist||''} ${r.title||itemId}`.trim())}`,
    matchScore:88,
    matchedSignals:Array.isArray(r.tags)?r.tags.slice(0,3):[],
    explanation:'Tác phẩm đã lưu trong thư viện OtoMatch của bạn.',
   },
  };
 }

 if(domain==='tabi'){
  const spot=await findTabiSpotById(itemId);
  if(spot)return {domain:'tabi',item:spot};
  const fb=await db.query("SELECT item_id,title,tags,meta FROM musubi_domain_feedback WHERE profile_id=$1 AND domain='tabi' AND item_id=$2 ORDER BY id DESC LIMIT 1",[p.id,itemId]);
  if(!fb.rowCount)return reply.code(404).send({error:'Không tìm thấy thông tin địa điểm này.'});
  const r=fb.rows[0],m=r.meta||{};
  return {
   domain:'tabi',
   item:{
    id:itemId,
    name:String(r.title||itemId),
    nameJa:String(m.nameJa||''),
    prefecture:String(m.prefecture||'Japan'),
    region:String(m.region||'Japan'),
    bestSeason:String(m.bestSeason||'All year'),
    atmosphere:Array.isArray(r.tags)?r.tags:[],
    culturalTags:[],
    visualAffinities:[],
    animeParallels:[],
    sceneConnection:{animeTitle:'',sceneDescription:'',realLifeNote:''},
    imageUrl:m.imageUrl?String(m.imageUrl):null,
    hook:String(m.hook||'Địa điểm hành hương văn hóa Nhật Bản đã lưu trong TabiMatch.'),
    culturalStory:String(m.culturalStory||''),
    travelTip:String(m.travelTip||''),
    mapsUrl:`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.title||itemId} Japan`)}`,
    coordinates:{lat:35.6812,lng:139.7671},
    matchScore:88,
    matchedSignals:Array.isArray(r.tags)?r.tags.slice(0,3):[],
    explanation:'Địa điểm đã lưu trong thư viện TabiMatch của bạn.',
   },
  };
 }

 return reply.code(400).send({error:'Unsupported library domain'});
});

app.post('/api/library/folders',async(req,reply)=>{
 try{
  const p=getProfile(req);
  const body=z.object({
   domain:z.enum(['anime','yomi','play','tabi','oto']),
   name:z.string().trim().min(1).max(80),
   category:z.string().trim().max(40).default(''),
   color:z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#d94c3a')
  }).parse(req.body||{});
  const countRes=await db.query('SELECT COALESCE(MAX(position),-1)+1 AS next_pos FROM user_library_folders WHERE profile_id=$1 AND domain=$2',[p.id,body.domain]);
  const id=randomUUID();
  const pos=Number(countRes.rows[0]?.next_pos??0);
  await db.query('INSERT INTO user_library_folders(id,profile_id,domain,name,category,color,position) VALUES ($1,$2,$3,$4,$5,$6,$7)',[id,p.id,body.domain,body.name,body.category,body.color,pos]);
  return reply.code(201).send({folder:{id,domain:body.domain,name:body.name,category:body.category,color:body.color,position:pos,items:[]}});
 }catch(e){if(!err(reply,e))throw e}
});

app.put('/api/library/folders/:id',async(req,reply)=>{
 try{
  const p=getProfile(req);
  const folderId=z.string().uuid().parse((req.params as any).id);
  const body=z.object({
   name:z.string().trim().min(1).max(80).optional(),
   category:z.string().trim().max(40).optional(),
   color:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
   position:z.number().int().min(0).max(10000).optional()
  }).parse(req.body||{});
  const existing=await db.query('SELECT id,name,category,color,position FROM user_library_folders WHERE id=$1 AND profile_id=$2',[folderId,p.id]);
  if(!existing.rowCount)return reply.code(404).send({error:'Folder not found'});
  const cur=existing.rows[0];
  await db.query('UPDATE user_library_folders SET name=$1,category=$2,color=$3,position=$4 WHERE id=$5 AND profile_id=$6',[
   body.name??cur.name,body.category??cur.category,body.color??cur.color,body.position??cur.position,folderId,p.id
  ]);
  return {ok:true};
 }catch(e){if(!err(reply,e))throw e}
});

app.delete('/api/library/folders/:id',async(req,reply)=>{
 try{
  const p=getProfile(req);
  const folderId=z.string().uuid().parse((req.params as any).id);
  await db.query('DELETE FROM user_library_folders WHERE id=$1 AND profile_id=$2',[folderId,p.id]);
  return {ok:true};
 }catch(e){if(!err(reply,e))throw e}
});

app.post('/api/library/folders/:id/items',async(req,reply)=>{
 try{
  const p=getProfile(req);
  const folderId=z.string().uuid().parse((req.params as any).id);
  const owned=await db.query('SELECT id FROM user_library_folders WHERE id=$1 AND profile_id=$2',[folderId,p.id]);
  if(!owned.rowCount)return reply.code(404).send({error:'Folder not found'});
  const body=z.object({
   itemId:z.string().min(1).max(120),
   title:z.string().trim().min(1).max(240),
   subtitle:z.string().max(240).default(''),
   imageUrl:z.string().max(500).default(''),
   meta:z.record(z.string(),z.any()).default({})
  }).parse(req.body||{});
  const posRes=await db.query('SELECT COALESCE(MAX(position),-1)+1 AS next_pos FROM user_library_folder_items WHERE folder_id=$1',[folderId]);
  const pos=Number(posRes.rows[0]?.next_pos??0);
  await db.query('INSERT INTO user_library_folder_items(folder_id,item_id,title,subtitle,image_url,meta,position) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7) ON CONFLICT(folder_id,item_id) DO UPDATE SET title=excluded.title,subtitle=excluded.subtitle,image_url=excluded.image_url,meta=excluded.meta',[
   folderId,body.itemId,body.title,body.subtitle,body.imageUrl,JSON.stringify(body.meta),pos
  ]);
  return {ok:true};
 }catch(e){if(!err(reply,e))throw e}
});

app.delete('/api/library/folders/:id/items/:itemId',async(req,reply)=>{
 try{
  const p=getProfile(req);
  const folderId=z.string().uuid().parse((req.params as any).id);
  const itemId=decodeURIComponent(String((req.params as any).itemId||''));
  const owned=await db.query('SELECT id FROM user_library_folders WHERE id=$1 AND profile_id=$2',[folderId,p.id]);
  if(!owned.rowCount)return reply.code(404).send({error:'Folder not found'});
  await db.query('DELETE FROM user_library_folder_items WHERE folder_id=$1 AND item_id=$2',[folderId,itemId]);
  return {ok:true};
 }catch(e){if(!err(reply,e))throw e}
});

app.put('/api/library/folders/:id/reorder',async(req,reply)=>{
 try{
  const p=getProfile(req);
  const folderId=z.string().uuid().parse((req.params as any).id);
  const owned=await db.query('SELECT id FROM user_library_folders WHERE id=$1 AND profile_id=$2',[folderId,p.id]);
  if(!owned.rowCount)return reply.code(404).send({error:'Folder not found'});
  const body=z.object({itemIds:z.array(z.string().min(1).max(120)).max(500)}).parse(req.body||{});
  const client=await db.connect();
  try{
   await client.query('BEGIN');
   for(let i=0;i<body.itemIds.length;i++){
    await client.query('UPDATE user_library_folder_items SET position=$1 WHERE folder_id=$2 AND item_id=$3',[i,folderId,body.itemIds[i]]);
   }
   await client.query('COMMIT');
  }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
  return {ok:true};
 }catch(e){if(!err(reply,e))throw e}
});
app.post('/api/library/:id/transition',async(req,reply)=>{
 const id=Number((req.params as any).id),p=getProfile(req);if(!engine.byId.has(id))return reply.code(404).send({error:'Anime not found'});
 const parse=z.object({to:z.enum(['requeue','like','pass','watched'])}).safeParse(req.body);if(!parse.success)return reply.code(400).send({error:'Invalid transition'});
 const client=await db.connect();try{
 await client.query('BEGIN');await client.query('DELETE FROM interactions WHERE profile_id=$1 AND anime_id=$2',[p.id,id]);
 if(parse.data.to==='requeue'){
  const count=await client.query('SELECT count(*)::int AS n FROM interactions WHERE profile_id=$1',[p.id]);
  // Re-enter only after at least 3 new swipes, not on next immediate deck.
  await client.query('INSERT INTO reentry_queue(profile_id,anime_id,eligible_after) VALUES($1,$2,$3) ON CONFLICT(profile_id,anime_id) DO UPDATE SET eligible_after=EXCLUDED.eligible_after,created_at=now()',[p.id,id,Number(count.rows[0].n)+3]);
 }else{await client.query('DELETE FROM reentry_queue WHERE profile_id=$1 AND anime_id=$2',[p.id,id]);await client.query('INSERT INTO interactions(profile_id,anime_id,action) VALUES($1,$2,$3)',[p.id,id,parse.data.to])}
 await client.query('COMMIT');return {ok:true,to:parse.data.to};
 }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
});
app.post('/api/watchlist/:id',async(req,reply)=>{const id=Number((req.params as any).id);if(!engine.byId.has(id))return reply.code(404).send({error:'Not found'});await db.query('INSERT INTO watchlist (profile_id,anime_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',[getProfile(req).id,id]);return {ok:true}});
app.delete('/api/watchlist/:id',async(req)=>{await db.query('DELETE FROM watchlist WHERE profile_id=$1 AND anime_id=$2',[getProfile(req).id,Number((req.params as any).id)]);return {ok:true}});
app.get('/api/musubi/yomi',async(req)=>{
 const p=getProfile(req),h=await history(p.id);
 const forceRefresh=String((req.query as any)?.refresh||'')==='1';
 const dna=extractAnimeTasteDna(p,h,engine.byId);
 // If the user has not swiped yet, borrow top 4 recommended anime as seed context for live demo.
 if(dna.seedAnime.length===0){
  const fallbackRecs=engine.recommend(p,h,{size:4,guard:true,nsfwEnabled:Boolean(p.nsfwEnabled),seed:p.id});
  dna.seedAnime=fallbackRecs.map(r=>r.anime);
 }
 const [userYomiRes,allYomiRes,allAnimeRes,localRevRes]=await Promise.all([
  db.query('SELECT id,profile_id,yomi_id,action,format,title,genres,themes,image_url FROM musubi_yomi_feedback WHERE profile_id=$1 ORDER BY id ASC',[p.id]),
  db.query('SELECT id,profile_id,yomi_id,action,format,title,genres,themes,image_url FROM musubi_yomi_feedback ORDER BY id ASC LIMIT 5000'),
  db.query('SELECT profile_id,anime_id,action FROM interactions ORDER BY id ASC LIMIT 20000'),
  db.query('SELECT id,yomi_id,author_name,score,summary,created_at FROM musubi_yomi_reviews ORDER BY id DESC LIMIT 1000'),
 ]);
 const mapFb=(r:any)=>({id:Number(r.id),profileId:String(r.profile_id),yomiId:Number(r.yomi_id),action:r.action as YomiAction,format:(r.format||'MANGA') as YomiFormat,title:String(r.title||''),genres:Array.isArray(r.genres)?r.genres:[],themes:Array.isArray(r.themes)?r.themes:[],imageUrl:String(r.image_url||'')});
 const localReviewsByYomi=new Map<number,YomiReview[]>();
 for(const r of localRevRes.rows){
  const yid=Number(r.yomi_id);
  const list=localReviewsByYomi.get(yid)??[];
  list.push({id:Number(r.id),author:String(r.author_name||'Reader'),score:Number(r.score),rating:1,ratingAmount:1,summary:String(r.summary||''),source:'Local',createdAt:r.created_at?new Date(r.created_at).toISOString().slice(0,10):undefined});
  localReviewsByYomi.set(yid,list);
 }
 return buildYomiBridge(db,{
  profile:p,
  ...dna,
  forceRefresh,
  userYomiFeedback:userYomiRes.rows.map(mapFb),
  allYomiFeedback:allYomiRes.rows.map(mapFb),
  allAnimeInteractions:allAnimeRes.rows.map(r=>({profileId:String(r.profile_id),animeId:Number(r.anime_id),action:r.action as Action})),
  localReviewsByYomi,
 });
});
app.post('/api/musubi/yomi/feedback',async(req,reply)=>{
 const body=z.object({
  yomiId:z.number().int().positive(),
  action:z.enum(['want','pass','read']),
  format:z.enum(['MANGA','NOVEL','ONE_SHOT','OTHER']).default('MANGA'),
  title:z.string().max(240).default(''),
  genres:z.array(z.string().max(60)).max(20).default([]),
  themes:z.array(z.string().max(60)).max(20).default([]),
  imageUrl:z.string().max(500).default(''),
 }).safeParse(req.body);
 if(!body.success)return reply.code(400).send({error:'Invalid Yomi feedback'});
 const p=getProfile(req);
 const d=body.data;
 const r=await db.query(
  'INSERT INTO musubi_yomi_feedback(profile_id,yomi_id,action,format,title,genres,themes,image_url) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
  [p.id,d.yomiId,d.action,d.format,d.title,d.genres,d.themes,d.imageUrl],
 );
 return {ok:true,id:Number(r.rows[0].id)};
});
app.post('/api/musubi/yomi/undo',async(req)=>{
 const p=getProfile(req);
 const deleted=await db.query(
  'DELETE FROM musubi_yomi_feedback WHERE id=(SELECT MAX(id) FROM musubi_yomi_feedback WHERE profile_id=$1) AND profile_id=$1 RETURNING yomi_id,action',
  [p.id],
 );
 return {undone:deleted.rows[0]??null};
});
app.post('/api/musubi/yomi/reviews',async(req,reply)=>{
 const body=z.object({
  yomiId:z.number().int().positive(),
  score:z.coerce.number().int().min(1).max(100),
  summary:z.string().trim().min(6).max(1200),
 }).safeParse(req.body);
 if(!body.success)return reply.code(400).send({error:'Review cần điểm (1–100) và nội dung ít nhất 6 ký tự.'});
 const p=getProfile(req);
 const r=await db.query(
  'INSERT INTO musubi_yomi_reviews(profile_id,yomi_id,author_name,score,summary) VALUES($1,$2,$3,$4,$5) RETURNING id,created_at',
  [p.id,body.data.yomiId,p.displayName||'Reader',body.data.score,body.data.summary],
 );
 const review:YomiReview={
  id:Number(r.rows[0].id),
  author:p.displayName||'Reader',
  score:body.data.score,
  rating:1,
  ratingAmount:1,
  summary:body.data.summary,
  source:'Local',
  createdAt:new Date(r.rows[0].created_at).toISOString().slice(0,10),
 };
 return reply.code(201).send({ok:true,review});
});
const loadDomainFeedback=async(profileId:string,domain:'oto'|'play'|'tabi'):Promise<DomainFeedbackRow[]>=>{
 const r=await db.query('SELECT item_id,action,title,tags,meta FROM musubi_domain_feedback WHERE profile_id=$1 AND domain=$2 ORDER BY id ASC',[profileId,domain]);
 return r.rows.map(x=>({itemId:String(x.item_id),action:String(x.action),title:String(x.title||''),tags:Array.isArray(x.tags)?x.tags:[],meta:x.meta&&typeof x.meta==='object'?x.meta:{}}));
};
app.get('/api/musubi/oto',async(req)=>{
 const p=getProfile(req),h=await history(p.id);
 const dna=extractAnimeTasteDna(p,h,engine.byId);
 const feedback=await loadDomainFeedback(p.id,'oto');
 return buildOtoBridge({db,topGenres:dna.topGenres,topThemes:dna.topThemes,topVisual:dna.topVisual,feedback});
});
app.post('/api/musubi/oto/sync',async(_req,reply)=>{
 try{
  const tracks=await fetchDiverseJapaneseMusicCatalog({limitPerScene:35,timeoutMs:35000});
  const savedCount=await upsertOtoTracks(db,tracks);
  return {ok:true,synced:savedCount};
 }catch(e){
  return reply.code(502).send({error:`Không thể đồng bộ nhạc Nhật từ iTunes JP: ${e instanceof Error?e.message:String(e)}`});
 }
});
app.get('/api/musubi/oto/:id/lyrics',async(req,reply)=>{
 const id=String((req.params as any)?.id||'').trim();
 if(!id||id.length>120)return reply.code(400).send({error:'Invalid track id'});
 const result=await fetchOtoTrackLyrics(id,db);
 if(!result)return reply.code(404).send({error:'Track not found'});
 return result;
});
app.get('/api/musubi/oto/:id/preview',async(req,reply)=>{
 const id=String((req.params as any)?.id||'').trim();
 if(!id||id.length>120)return reply.code(400).send({error:'Invalid track id'});
 const result=await fetchOtoTrackPreview(id);
 if(!result)return reply.code(404).send({error:'Track not found'});
 return result;
});
app.get('/api/musubi/oto/discover',async(req,reply)=>{
 const q=String((req.query as any)?.q||'').trim();
 if(!q||q.length>80)return reply.code(400).send({error:'Nhập từ khóa nghệ sĩ hoặc dòng nhạc Nhật Bản (1–80 ký tự).'});
 const tracks=await discoverItunesJpTracks(q,14);
 return {query:q,tracks};
});
app.get('/api/musubi/oto/stream',async(req,reply)=>{
 const rawUrl=String((req.query as any)?.url||'').trim();
 if(!rawUrl||!isAllowedOtoAudioUrl(rawUrl)){
  return reply.code(400).send({error:'Invalid or disallowed preview audio URL'});
 }
 const ctrl=new AbortController();
 const timer=setTimeout(()=>ctrl.abort(),8000);
 try{
  const upstream=await fetch(rawUrl,{signal:ctrl.signal,headers:{'User-Agent':'AniMatch-OtoMatch/2.5'}});
  if(!upstream.ok)return reply.code(502).send({error:`Audio preview upstream HTTP ${upstream.status}`});
  const buf=Buffer.from(await upstream.arrayBuffer());
  const ct=upstream.headers.get('content-type')||'audio/mp4';
  reply.header('Content-Type',ct);
  reply.header('Cache-Control','public, max-age=3600');
  return reply.send(buf);
 }catch(e){
  return reply.code(502).send({error:`Không tải được audio preview: ${e instanceof Error?e.message:String(e)}`});
 }finally{
  clearTimeout(timer);
 }
});
const mapPlayReviewRow=(r:any):PlayReview=>({
 id:`db-${r.id}`,
 vnId:String(r.vn_id),
 author:String(r.author_name||'Player'),
 recommended:Boolean(r.recommended),
 score:Number(r.score||80),
 hoursPlayed:r.hours_played!==null&&r.hours_played!==undefined?Number(r.hours_played):null,
 axes:r.axes&&typeof r.axes==='object'&&typeof r.axes.story==='number'?r.axes:undefined,
 summary:String(r.summary||''),
 hasSpoiler:Boolean(r.has_spoiler),
 source:'Community',
 createdAt:r.created_at?new Date(r.created_at).toISOString().slice(0,10):undefined,
});
const mapPlayCollectionRow=(r:any,viewerProfileId:string):PlayNicheCollection=>({
 id:String(r.id),
 title:String(r.title||'Niche Shelf'),
 curator:String(r.curator_name||'Curator'),
 curatorTag:r.source_kind==='vndb-ulist'?'VNDB Public Shelf':String(r.profile_id)===viewerProfileId?'Your Niche Shelf':'Community Niche Shelf',
 description:String(r.description||''),
 nicheTags:Array.isArray(r.niche_tags)?r.niche_tags.map(String):[],
 itemIds:Array.isArray(r.item_ids)?r.item_ids.map(String):[],
 isUserOwned:String(r.profile_id)===viewerProfileId,
 sourceKind:r.source_kind==='vndb-ulist'?'vndb-ulist':'animatch',
 sourceUrl:r.source_url?String(r.source_url):undefined,
});
app.get('/api/musubi/play',async(req)=>{
 const p=getProfile(req),h=await history(p.id);
 const dna=extractAnimeTasteDna(p,h,engine.byId);
 const [feedback,revRows,cachedRevRows,colRows]=await Promise.all([
  loadDomainFeedback(p.id,'play'),
  db.query('SELECT id,vn_id,author_name,recommended,score,hours_played,axes,summary,has_spoiler,created_at FROM musubi_play_reviews ORDER BY id DESC LIMIT 300'),
  db.query('SELECT vn_id,reviews FROM musubi_play_review_cache'),
  db.query('SELECT id,profile_id,curator_name,title,description,niche_tags,item_ids,source_kind,source_url FROM musubi_play_collections ORDER BY updated_at DESC LIMIT 150'),
 ]);
 const communityReviews=revRows.rows.map(mapPlayReviewRow);
 const cachedReviewsByVn=new Map<string,PlayReview[]>();
 for(const row of cachedRevRows.rows){
  if(Array.isArray(row.reviews)&&row.reviews.length)cachedReviewsByVn.set(String(row.vn_id),row.reviews as PlayReview[]);
 }
 const communityCollections=colRows.rows.map(r=>mapPlayCollectionRow(r,p.id));
 return buildPlayBridge({
  db,
  topGenres:dna.topGenres,
  topThemes:dna.topThemes,
  topVisual:dna.topVisual,
  nsfwEnabled:Boolean(p.nsfwEnabled),
  feedback,
  communityReviews,
  cachedReviewsByVn,
  communityCollections,
 });
});
app.post('/api/musubi/play/sync',async(_req,reply)=>{
 try{
  const vns=await fetchDiverseVndbCatalog({timeoutMs:35000,deep:true});
  const links=await enrichVndbReleaseLinks(vns.slice(0,180).map(v=>v.id),15000);
  for(const vn of vns){
   const hit=links.get(vn.id);
   if(hit){
    if(hit.steamAppId&&!vn.steamAppId)vn.steamAppId=hit.steamAppId;
    if(hit.storeUrl&&!vn.storeUrl)vn.storeUrl=hit.storeUrl;
   }
  }
  const savedCount=await upsertVisualNovels(db,vns);
  return {ok:true,synced:savedCount,withStoreLinks:links.size};
 }catch(e){
  return reply.code(502).send({error:`Không thể đồng bộ từ VNDB: ${e instanceof Error?e.message:String(e)}`});
 }
});
app.get('/api/musubi/play/:vnId/detail',async(req,reply)=>{
 const vnId=String((req.params as any)?.vnId||'').trim();
 if(!/^v\d+$/i.test(vnId))return reply.code(400).send({error:'Invalid VN id'});
 const q=z.object({steamAppId:z.coerce.number().int().positive().optional()}).safeParse(req.query);
 const p=getProfile(req);
 const revRows=await db.query('SELECT id,vn_id,author_name,recommended,score,hours_played,axes,summary,has_spoiler,created_at FROM musubi_play_reviews WHERE vn_id=$1 ORDER BY id DESC LIMIT 60',[vnId]);
 const localReviews=revRows.rows.map(mapPlayReviewRow);
 const detail=await fetchPlayVnDetail({
  db,
  vnId,
  steamAppId:q.success?q.data.steamAppId??null:null,
  nsfwEnabled:Boolean(p.nsfwEnabled),
  localReviews,
 });
 if(!detail)return reply.code(404).send({error:'Không tìm thấy thông tin chi tiết cho Visual Novel này.'});
 return detail;
});
app.get('/api/musubi/play/:vnId/reviews',async(req,reply)=>{
 const vnId=String((req.params as any)?.vnId||'').trim();
 if(!vnId||vnId.length>60)return reply.code(400).send({error:'Invalid VN id'});
 const q=z.object({steamAppId:z.coerce.number().int().positive().optional()}).safeParse(req.query);
 const revRows=await db.query('SELECT id,vn_id,author_name,recommended,score,hours_played,axes,summary,has_spoiler,created_at FROM musubi_play_reviews WHERE vn_id=$1 ORDER BY id DESC LIMIT 60',[vnId]);
 const localReviews=revRows.rows.map(mapPlayReviewRow);
 return getPlayItemReviews({db,vnId,steamAppId:q.success?q.data.steamAppId??null:null,localReviews});
});
app.get('/api/musubi/play/vndb-user/:userId/labels',async(req,reply)=>{
 const userId=String((req.params as any)?.userId||'').trim();
 try{
  const labels=await fetchVndbUserLabels(userId);
  return {userId:userId.toLowerCase(),labels};
 }catch(e){
  return reply.code(400).send({error:e instanceof Error?e.message:String(e)});
 }
});
app.post('/api/musubi/play/collections/import-vndb',async(req,reply)=>{
 const body=z.object({
  userId:z.string().trim().regex(/^u\d+$/i,'VNDB User ID phải có dạng u12345'),
  labelId:z.coerce.number().int().positive(),
  labelName:z.string().trim().min(1).max(80),
  description:z.string().trim().max(260).optional(),
 }).safeParse(req.body);
 if(!body.success)return reply.code(400).send({error:'Thiếu VNDB User ID (u...) hoặc danh sách công khai hợp lệ.'});
 const p=getProfile(req),d=body.data;
 const cleanUser=d.userId.toLowerCase();
 try{
  const {itemIds,vns}=await fetchVndbUserShelfItems(cleanUser,d.labelId);
  if(itemIds.length===0)return reply.code(404).send({error:`Danh sách "${d.labelName}" của ${cleanUser} không có VN công khai nào.`});
  if(vns.length>0)await upsertVisualNovels(db,vns).catch(()=>{});
  const tagCounts=new Map<string,number>();
  for(const vn of vns){
   for(const t of [...vn.genres,...vn.themes.slice(0,2)])tagCounts.set(t,(tagCounts.get(t)??0)+1);
  }
  const nicheTags=[...tagCounts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k])=>k);
  const id=`vndb-${cleanUser}-${d.labelId}`;
  const sourceUrl=`https://vndb.org/${cleanUser}/ulist`;
  const desc=d.description?.trim()||`Danh sách công khai "${d.labelName}" nhập trực tiếp từ tài khoản VNDB ${cleanUser}.`;
  const r=await db.query(
   `INSERT INTO musubi_play_collections(id,profile_id,curator_name,title,description,niche_tags,item_ids,source_kind,source_url)
    VALUES($1,$2,$3,$4,$5,$6,$7,'vndb-ulist',$8)
    ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, description=EXCLUDED.description, niche_tags=EXCLUDED.niche_tags, item_ids=EXCLUDED.item_ids, updated_at=NOW()
    RETURNING id,profile_id,curator_name,title,description,niche_tags,item_ids,source_kind,source_url`,
   [id,p.id,`VNDB ${cleanUser}`,`${d.labelName} (${cleanUser})`,desc,nicheTags,itemIds,sourceUrl],
  );
  return reply.code(201).send({ok:true,importedVns:vns.length,collection:mapPlayCollectionRow(r.rows[0],p.id)});
 }catch(e){
  return reply.code(502).send({error:`Không nhập được danh sách VNDB: ${e instanceof Error?e.message:String(e)}`});
 }
});
app.post('/api/musubi/play/reviews',async(req,reply)=>{
 const body=z.object({
  vnId:z.string().trim().min(1).max(60),
  recommended:z.boolean().default(true),
  score:z.coerce.number().int().min(1).max(100),
  hoursPlayed:z.coerce.number().int().min(0).max(2000).nullable().optional(),
  axes:z.object({
   story:z.coerce.number().int().min(1).max(5),
   art:z.coerce.number().int().min(1).max(5),
   ost:z.coerce.number().int().min(1).max(5),
   pacing:z.coerce.number().int().min(1).max(5),
  }).optional(),
  summary:z.string().trim().min(6).max(1400),
  hasSpoiler:z.boolean().default(false),
 }).safeParse(req.body);
 if(!body.success)return reply.code(400).send({error:'Review cần điểm (1–100) và nội dung tối thiểu 6 ký tự.'});
 const p=getProfile(req),d=body.data;
 const r=await db.query(
  'INSERT INTO musubi_play_reviews(profile_id,vn_id,author_name,recommended,score,hours_played,axes,summary,has_spoiler) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9) RETURNING id,vn_id,author_name,recommended,score,hours_played,axes,summary,has_spoiler,created_at',
  [p.id,d.vnId,p.displayName||'Player',d.recommended,d.score,d.hoursPlayed??null,JSON.stringify(d.axes??{}),d.summary,d.hasSpoiler],
 );
 return reply.code(201).send({ok:true,review:mapPlayReviewRow(r.rows[0])});
});
app.post('/api/musubi/play/collections',async(req,reply)=>{
 const body=z.object({
  title:z.string().trim().min(2).max(80),
  description:z.string().trim().max(260).default(''),
  nicheTags:z.array(z.string().trim().min(1).max(40)).max(8).default([]),
  itemIds:z.array(z.string().trim().min(1).max(60)).max(40).default([]),
 }).safeParse(req.body);
 if(!body.success)return reply.code(400).send({error:'Tên bộ sưu tập niche cần từ 2–80 ký tự.'});
 const p=getProfile(req),d=body.data;
 const id=`shelf-${randomUUID().slice(0,8)}`;
 const dedupItems=[...new Set(d.itemIds)];
 const dedupTags=[...new Set(d.nicheTags)];
 const r=await db.query(
  "INSERT INTO musubi_play_collections(id,profile_id,curator_name,title,description,niche_tags,item_ids,source_kind,source_url) VALUES($1,$2,$3,$4,$5,$6,$7,'animatch','') RETURNING id,profile_id,curator_name,title,description,niche_tags,item_ids,source_kind,source_url",
  [id,p.id,p.displayName||'Curator',d.title,d.description,dedupTags,dedupItems],
 );
 return reply.code(201).send({ok:true,collection:mapPlayCollectionRow(r.rows[0],p.id)});
});
app.post('/api/musubi/play/collections/:id/items',async(req,reply)=>{
 const id=String((req.params as any)?.id||'').trim();
 const body=z.object({vnId:z.string().trim().min(1).max(60),mode:z.enum(['toggle','add','remove']).default('toggle')}).safeParse(req.body);
 if(!id||!body.success)return reply.code(400).send({error:'Invalid collection update'});
 const p=getProfile(req);
 const existing=await db.query('SELECT id,profile_id,curator_name,title,description,niche_tags,item_ids FROM musubi_play_collections WHERE id=$1 AND profile_id=$2',[id,p.id]);
 if(!existing.rowCount)return reply.code(404).send({error:'Không tìm thấy bộ sưu tập thuộc quyền sở hữu của bạn.'});
 const cur:string[]=Array.isArray(existing.rows[0].item_ids)?existing.rows[0].item_ids.map(String):[];
 const has=cur.includes(body.data.vnId);
 let next=cur;
 if(body.data.mode==='add'&&!has)next=[...cur,body.data.vnId];
 else if(body.data.mode==='remove'&&has)next=cur.filter(x=>x!==body.data.vnId);
 else if(body.data.mode==='toggle')next=has?cur.filter(x=>x!==body.data.vnId):[...cur,body.data.vnId];
 const updated=await db.query(
  'UPDATE musubi_play_collections SET item_ids=$1, updated_at=NOW() WHERE id=$2 AND profile_id=$3 RETURNING id,profile_id,curator_name,title,description,niche_tags,item_ids,source_kind,source_url',
  [next.slice(0,40),id,p.id],
 );
 return {ok:true,added:!has&&next.includes(body.data.vnId),collection:mapPlayCollectionRow(updated.rows[0],p.id)};
});
app.delete('/api/musubi/play/collections/:id',async(req,reply)=>{
 const id=String((req.params as any)?.id||'').trim();
 if(!id)return reply.code(400).send({error:'Invalid collection id'});
 const p=getProfile(req);
 const deleted=await db.query('DELETE FROM musubi_play_collections WHERE id=$1 AND profile_id=$2 RETURNING id',[id,p.id]);
 if(!deleted.rowCount)return reply.code(404).send({error:'Collection not found'});
 return {ok:true,id};
});
app.get('/api/musubi/play/trailer',async(req,reply)=>{
 const q=z.object({
  id:z.string().trim().min(1).max(60),
  title:z.string().trim().min(1).max(200),
  year:z.coerce.number().int().min(1970).max(2035).optional(),
 }).safeParse(req.query);
 if(!q.success)return reply.code(400).send({error:'Invalid trailer query'});
 return resolvePlayTrailer(q.data.id,q.data.title,q.data.year??null);
});
app.get('/api/musubi/tabi',async(req)=>{
 const p=getProfile(req),h=await history(p.id);
 const dna=extractAnimeTasteDna(p,h,engine.byId);
 const feedback=await loadDomainFeedback(p.id,'tabi');
 return buildTabiBridge({topGenres:dna.topGenres,topThemes:dna.topThemes,topVisual:dna.topVisual,feedback});
});
app.post('/api/musubi/:domain/feedback',async(req,reply)=>{
 const domain=(req.params as any).domain;
 if(!['oto','play','tabi'].includes(domain))return reply.code(400).send({error:'Invalid domain'});
 const body=z.object({itemId:z.string().min(1).max(120),action:z.string().min(1).max(30),title:z.string().max(240).default(''),tags:z.array(z.string().max(60)).max(20).default([]),meta:z.record(z.string(),z.string()).default({})}).safeParse(req.body);
 if(!body.success)return reply.code(400).send({error:'Invalid feedback'});
 const p=getProfile(req);
 await db.query('INSERT INTO musubi_domain_feedback(profile_id,domain,item_id,action,title,tags,meta) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)',[p.id,domain,body.data.itemId,body.data.action,body.data.title,body.data.tags,JSON.stringify(body.data.meta)]);
 return {ok:true};
});
app.post('/api/musubi/:domain/undo',async(req,reply)=>{
 const domain=(req.params as any).domain;
 if(!['oto','play','tabi'].includes(domain))return reply.code(400).send({error:'Invalid domain'});
 const p=getProfile(req);
 const r=await db.query('DELETE FROM musubi_domain_feedback WHERE id=(SELECT MAX(id) FROM musubi_domain_feedback WHERE profile_id=$1 AND domain=$2) AND profile_id=$1 AND domain=$2 RETURNING item_id,action',[p.id,domain]);
 return {undone:r.rows[0]??null};
});

// ============================================================================
// Public Read-Only Data & Scraper API v1 (/api/public/v1/*)
// Clean paginated JSON + single-shot NDJSON bulk export for external scrapers,
// strictly read-only and isolated from private user/session/feedback tables.
// ============================================================================
const checkPublicApiAccess=(req:any,reply:any):boolean=>{
 const requiredKey=process.env.SCRAPER_API_KEY?.trim();
 if(requiredKey){
  const provided=String(req.headers['x-api-key']||(req.query as any)?.api_key||'').trim();
  if(provided!==requiredKey){
   reply.code(401).send({error:'Invalid or missing API key (send header x-api-key or ?api_key=...)'});
   return false;
  }
 }
 reply.header('Cache-Control','public, max-age=300');
 return true;
};

app.get('/api/public/v1/docs',async(req,reply)=>{
 if(!checkPublicApiAccess(req,reply))return;
 const base=`${req.protocol}://${req.headers['x-forwarded-host']||req.headers.host||''}`;
 return {
  name:'Project Musubi Public Data API',
  version:'1.0.5',
  readOnly:true,
  authRequired:Boolean(process.env.SCRAPER_API_KEY?.trim()),
  authHeader:'x-api-key',
  endpoints:[
   {method:'GET',path:'/api/public/v1/anime',description:'Paginated SFW anime catalog',query:'page=1&limit=50&genre=Action&theme=Space&type=TV&minScore=7.5&q=bebop'},
   {method:'GET',path:'/api/public/v1/anime/:id',description:'Single anime dossier + cached spoiler-free characters & review count',query:'fetch_characters=true'},
   {method:'GET',path:'/api/public/v1/export/anime.ndjson',description:'Single-request NDJSON bulk export of entire SFW anime catalog (12,000+ titles)',query:'include_cached_characters=true'},
   {method:'GET',path:'/api/public/v1/manga',description:'Paginated Manga & Light Novel catalog from YomiMatch cache',query:'page=1&limit=50&format=MANGA'},
   {method:'GET',path:'/api/public/v1/manga/:id/characters',description:'Spoiler-free characters & early-story relationships for a Manga/LN (AniList ID)'},
   {method:'GET',path:'/api/public/v1/vn',description:'Paginated Visual Novel catalog from VNDB/PostgreSQL',query:'page=1&limit=50&q=fate'},
   {method:'GET',path:'/api/public/v1/tracks',description:'Paginated Japanese music catalog from OtoMatch/PostgreSQL',query:'page=1&limit=50&genre=City+Pop'},
  ],
  examples:{
   curl:`curl -s "${base}/api/public/v1/anime?page=1&limit=20&genre=Sci-Fi"`,
   ndjson:`curl -s "${base}/api/public/v1/export/anime.ndjson" -o musubi_anime.ndjson`,
   python:`import requests; data = requests.get("${base}/api/public/v1/anime", params={"page": 1, "limit": 50}).json()`,
  },
 };
});

app.get('/api/public/v1/anime',async(req,reply)=>{
 if(!checkPublicApiAccess(req,reply))return;
 const q=z.object({
  page:z.coerce.number().int().min(1).default(1),
  limit:z.coerce.number().int().min(1).max(100).default(50),
  genre:z.string().trim().max(60).optional(),
  theme:z.string().trim().max(60).optional(),
  type:z.string().trim().max(40).optional(),
  q:z.string().trim().max(120).optional(),
  minScore:z.coerce.number().min(0).max(10).optional(),
 }).safeParse(req.query);
 if(!q.success)return reply.code(400).send({error:'Invalid query parameters'});
 const {page,limit,genre,theme,type,q:search,minScore}=q.data;
 const searchLower=search?.toLowerCase()||'';
 const genreLower=genre?.toLowerCase()||'';
 const themeLower=theme?.toLowerCase()||'';
 const typeLower=type?.toLowerCase()||'';

 const filtered=catalog.filter((a)=>{
  if(isNsfwAnime(a))return false;
  if(genreLower&&!a.genres.some((g)=>g.toLowerCase()===genreLower))return false;
  if(themeLower&&!a.themes.some((t)=>t.toLowerCase()===themeLower))return false;
  if(typeLower&&a.type.toLowerCase()!==typeLower)return false;
  if(minScore!==undefined&&(a.score===null||a.score<minScore))return false;
  if(searchLower&&!a.title.toLowerCase().includes(searchLower)&&!(a.titleEnglish||'').toLowerCase().includes(searchLower))return false;
  return true;
 });
 const total=filtered.length;
 const totalPages=Math.max(1,Math.ceil(total/limit));
 const offset=(page-1)*limit;
 const items=filtered.slice(offset,offset+limit);
 return {
  data:items,
  pagination:{page,limit,total,totalPages,hasMore:offset+items.length<total},
 };
});

app.get('/api/public/v1/anime/:id',async(req,reply)=>{
 if(!checkPublicApiAccess(req,reply))return;
 const id=Number((req.params as any).id);
 const item=engine.byId.get(id);
 if(!item||isNsfwAnime(item))return reply.code(404).send({error:'Anime not found'});
 const fetchChars=String((req.query as any)?.fetch_characters||'false')==='true';
 let charactersPayload:any=null;
 if(fetchChars){
  charactersPayload=await fetchMediaCharacters(db,'anime',id,item.synopsis||'');
 }else{
  const cRow=await db.query('SELECT payload FROM media_characters_cache WHERE media_type=$1 AND external_id=$2',['anime',id]);
  charactersPayload=cRow.rows[0]?.payload??null;
 }
 const rRow=await db.query('SELECT reviews, source FROM anime_reviews_cache WHERE anime_id=$1',[id]);
 const cachedReviews=Array.isArray(rRow.rows[0]?.reviews)?rRow.rows[0].reviews:[];
 return {
  data:item,
  characters:charactersPayload?.characters??[],
  relationships:charactersPayload?.relationships??[],
  reviewsSummary:{
   count:cachedReviews.length,
   source:rRow.rows[0]?.source??null,
  },
 };
});

app.get('/api/public/v1/export/anime.ndjson',async(req,reply)=>{
 if(!checkPublicApiAccess(req,reply))return;
 const includeChars=String((req.query as any)?.include_cached_characters||'false')==='true';
 const charMap=new Map<number,any>();
 if(includeChars){
  const cRows=await db.query("SELECT external_id, payload FROM media_characters_cache WHERE media_type='anime'");
  for(const r of cRows.rows)charMap.set(Number(r.external_id),r.payload);
 }
 reply.header('Content-Type','application/x-ndjson; charset=utf-8');
 reply.header('Content-Disposition','attachment; filename="musubi_anime_catalog.ndjson"');
 const lines:string[]=[];
 for(const a of catalog){
  if(isNsfwAnime(a))continue;
  if(includeChars){
   const cp=charMap.get(a.id);
   lines.push(JSON.stringify({...a,characters:cp?.characters??[],relationships:cp?.relationships??[]}));
  }else{
   lines.push(JSON.stringify(a));
  }
 }
 return reply.send(lines.join('\n')+'\n');
});

app.get('/api/public/v1/manga',async(req,reply)=>{
 if(!checkPublicApiAccess(req,reply))return;
 const page=Math.max(1,Number((req.query as any)?.page||1)||1);
 const limit=Math.max(1,Math.min(100,Number((req.query as any)?.limit||50)||50));
 const fmt=String((req.query as any)?.format||'').toUpperCase();
 const rows=await db.query('SELECT payload FROM musubi_yomi_cache ORDER BY fetched_at DESC LIMIT 40');
 const byId=new Map<number,any>();
 for(const row of rows.rows){
  const p=row.payload;
  for(const list of [p?.adaptations,p?.coldStart,p?.deck]){
   if(!Array.isArray(list))continue;
   for(const item of list){
    if(item&&Number.isInteger(item.id)&&!byId.has(item.id)){
     if(fmt&&String(item.format||'').toUpperCase()!==fmt)continue;
     byId.set(item.id,item);
    }
   }
  }
 }
 const all=[...byId.values()];
 const total=all.length;
 const offset=(page-1)*limit;
 return {
  data:all.slice(offset,offset+limit),
  pagination:{page,limit,total,totalPages:Math.max(1,Math.ceil(total/limit)),hasMore:offset+limit<total},
 };
});

app.get('/api/public/v1/manga/:id/characters',async(req,reply)=>{
 if(!checkPublicApiAccess(req,reply))return;
 const id=Number((req.params as any).id);
 if(!Number.isInteger(id)||id<=0)return reply.code(400).send({error:'Invalid Manga/LN ID'});
 return fetchMediaCharacters(db,'manga',id,'');
});

app.get('/api/public/v1/vn',async(req,reply)=>{
 if(!checkPublicApiAccess(req,reply))return;
 const page=Math.max(1,Number((req.query as any)?.page||1)||1);
 const limit=Math.max(1,Math.min(100,Number((req.query as any)?.limit||50)||50));
 const search=String((req.query as any)?.q||'').trim();
 const offset=(page-1)*limit;
 const where=search?'WHERE nsfw=false AND (title ILIKE $1 OR title_original ILIKE $1)':'WHERE nsfw=false';
 const countParams=search?[`%${search}%`]:[];
 const cntRes=await db.query(`SELECT COUNT(*)::int AS cnt FROM visual_novels ${where}`,countParams);
 const total=Number(cntRes.rows[0]?.cnt??0);
 const dataParams=search?[`%${search}%`,limit,offset]:[limit,offset];
 const dataRes=await db.query(
  `SELECT id,title,title_original,year,score,vote_count,length_label,platforms,genres,themes,developers,olang,has_vietnamese,hook,synopsis,image_url,hero_image_url,vndb_url,store_url
   FROM visual_novels ${where}
   ORDER BY COALESCE(vote_count,0) DESC, COALESCE(score,0) DESC
   LIMIT $${search?2:1} OFFSET $${search?3:2}`,
  dataParams
 );
 return {
  data:dataRes.rows,
  pagination:{page,limit,total,totalPages:Math.max(1,Math.ceil(total/limit)),hasMore:offset+dataRes.rows.length<total},
 };
});

app.get('/api/public/v1/tracks',async(req,reply)=>{
 if(!checkPublicApiAccess(req,reply))return;
 const page=Math.max(1,Number((req.query as any)?.page||1)||1);
 const limit=Math.max(1,Math.min(100,Number((req.query as any)?.limit||50)||50));
 const genre=String((req.query as any)?.genre||'').trim();
 const offset=(page-1)*limit;
 const where=genre?'WHERE $1 = ANY(music_genres)':'';
 const countParams=genre?[genre]:[];
 const cntRes=await db.query(`SELECT COUNT(*)::int AS cnt FROM oto_tracks ${where}`,countParams);
 const total=Number(cntRes.rows[0]?.cnt??0);
 const dataParams=genre?[genre,limit,offset]:[limit,offset];
 const dataRes=await db.query(
  `SELECT id,title,artist,album,year,music_genres,moods,era,bpm,camelot_key,energy,cultural_story,song_meaning,is_instrumental,artwork_url,apple_music_url,source
   FROM oto_tracks ${where}
   ORDER BY year DESC, title ASC
   LIMIT $${genre?2:1} OFFSET $${genre?3:2}`,
  dataParams
 );
 return {
  data:dataRes.rows,
  pagination:{page,limit,total,totalPages:Math.max(1,Math.ceil(total/limit)),hasMore:offset+dataRes.rows.length<total},
 };
});
const port=Number(process.env.PORT||3001);
const host=process.env.API_HOST||'127.0.0.1';
try {
 await app.listen({port,host});
} catch (error:any) {
 if(error?.code==='EADDRINUSE') {
  app.log.error(`Port ${port} đã được dùng bởi một tiến trình khác. Đóng terminal AniMatch API cũ hoặc kiểm tra: Get-NetTCPConnection -LocalPort ${port} -State Listen`);
 } else {
  app.log.error(error,'AniMatch backend không thể khởi động');
 }
 await db.end();
 process.exitCode=1;
}

