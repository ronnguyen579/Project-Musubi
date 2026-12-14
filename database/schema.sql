CREATE TABLE IF NOT EXISTS anime (
 id INTEGER PRIMARY KEY, title TEXT NOT NULL, title_english TEXT NOT NULL DEFAULT '',
 type TEXT NOT NULL DEFAULT 'TV', year INTEGER, episodes INTEGER, status TEXT NOT NULL DEFAULT '', aired_from DATE, score DOUBLE PRECISION, popularity INTEGER,
 genres TEXT[] NOT NULL DEFAULT '{}', themes TEXT[] NOT NULL DEFAULT '{}', demographics TEXT[] NOT NULL DEFAULT '{}',
 studios TEXT[] NOT NULL DEFAULT '{}', synopsis TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL DEFAULT '',
 artstyle_tags TEXT[] NOT NULL DEFAULT '{}', visual_tags TEXT[] NOT NULL DEFAULT '{}',
 franchise_ids INTEGER[] NOT NULL DEFAULT '{}', entry_id INTEGER, prereq_id INTEGER,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anime_score_idx ON anime(score DESC);
CREATE INDEX IF NOT EXISTS anime_genre_idx ON anime USING GIN(genres);
CREATE INDEX IF NOT EXISTS anime_title_search_idx ON anime USING GIN(to_tsvector('simple', title));
CREATE TABLE IF NOT EXISTS profiles (
 id UUID PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE,
 display_name TEXT NOT NULL DEFAULT 'Anime Explorer', mode TEXT NOT NULL DEFAULT 'content',
 genres TEXT[] NOT NULL DEFAULT '{}', themes TEXT[] NOT NULL DEFAULT '{}', demographics TEXT[] NOT NULL DEFAULT '{}', artstyles TEXT[] NOT NULL DEFAULT '{}', length_preference TEXT NOT NULL DEFAULT 'all', past_genres TEXT[] NOT NULL DEFAULT '{}', explore_genres TEXT[] NOT NULL DEFAULT '{}',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS interactions (
 id BIGSERIAL PRIMARY KEY, profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 anime_id INTEGER NOT NULL REFERENCES anime(id), action TEXT NOT NULL CHECK (action IN ('like','pass','watched')), source TEXT NOT NULL DEFAULT 'swipe',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS interactions_profile_idx ON interactions(profile_id,id DESC);
CREATE TABLE IF NOT EXISTS recommendation_events (
 id BIGSERIAL PRIMARY KEY, profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 anime_ids INTEGER[] NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS watchlist (
 profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 anime_id INTEGER NOT NULL REFERENCES anime(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(profile_id,anime_id)
);

CREATE TABLE IF NOT EXISTS reentry_queue (
 profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 anime_id INTEGER NOT NULL REFERENCES anime(id),
 eligible_after BIGINT NOT NULL DEFAULT 0,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(profile_id,anime_id)
);
ALTER TABLE anime ADD COLUMN IF NOT EXISTS episodes INTEGER;
ALTER TABLE anime ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT '';
ALTER TABLE anime ADD COLUMN IF NOT EXISTS aired_from DATE;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS length_preference TEXT NOT NULL DEFAULT 'all';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS past_genres TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS explore_genres TEXT[] NOT NULL DEFAULT '{}';
-- Safe incremental migration for profiles created with AniMatch 2.0 beta.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'content';

-- Updates for installations created by AniMatch 2.0/2.1.
ALTER TABLE anime ADD COLUMN IF NOT EXISTS demographics TEXT[] NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS anilist_relation_cache (
  anime_id INTEGER PRIMARY KEY REFERENCES anime(id) ON DELETE CASCADE,
  relations JSONB NOT NULL DEFAULT '[]'::jsonb,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS demographics TEXT[] NOT NULL DEFAULT '{}';

CREATE TABLE IF NOT EXISTS external_watched (
 profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 mal_id INTEGER NOT NULL CHECK (mal_id>0),
 title TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 PRIMARY KEY(profile_id,mal_id)
);
CREATE TABLE IF NOT EXISTS anime_media_cache (
 anime_id INTEGER PRIMARY KEY REFERENCES anime(id) ON DELETE CASCADE,
 payload JSONB NOT NULL,
 fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE interactions ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'swipe';
ALTER TABLE anime ADD COLUMN IF NOT EXISTS scored_by INTEGER;
ALTER TABLE anime ADD COLUMN IF NOT EXISTS banner_url TEXT NOT NULL DEFAULT '';
ALTER TABLE anime ADD COLUMN IF NOT EXISTS visual_palette TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS nsfw_enabled BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS tutorial_completed BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_seen_changelog_version TEXT NOT NULL DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS excluded_genres TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS excluded_themes TEXT[] NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS musubi_yomi_cache (
 cache_key TEXT PRIMARY KEY,
 payload JSONB NOT NULL,
 fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS musubi_yomi_feedback (
 id BIGSERIAL PRIMARY KEY,
 profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 yomi_id INTEGER NOT NULL CHECK (yomi_id > 0),
 action TEXT NOT NULL CHECK (action IN ('want','pass','read')),
 format TEXT NOT NULL DEFAULT 'MANGA',
 title TEXT NOT NULL DEFAULT '',
 genres TEXT[] NOT NULL DEFAULT '{}',
 themes TEXT[] NOT NULL DEFAULT '{}',
 image_url TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS musubi_yomi_feedback_profile_idx ON musubi_yomi_feedback(profile_id, id DESC);
CREATE TABLE IF NOT EXISTS musubi_yomi_reviews (
 id BIGSERIAL PRIMARY KEY,
 profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 yomi_id INTEGER NOT NULL CHECK (yomi_id > 0),
 author_name TEXT NOT NULL DEFAULT 'Reader',
 score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 100),
 summary TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS musubi_yomi_reviews_yomi_idx ON musubi_yomi_reviews(yomi_id, id DESC);
CREATE TABLE IF NOT EXISTS musubi_domain_feedback (
 id BIGSERIAL PRIMARY KEY,
 profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 domain TEXT NOT NULL CHECK (domain IN ('oto','play','tabi')),
 item_id TEXT NOT NULL,
 action TEXT NOT NULL,
 title TEXT NOT NULL DEFAULT '',
 tags TEXT[] NOT NULL DEFAULT '{}',
 meta JSONB NOT NULL DEFAULT '{}'::jsonb,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS musubi_domain_fb_idx ON musubi_domain_feedback(profile_id, domain, id DESC);
CREATE TABLE IF NOT EXISTS musubi_play_reviews (
 id BIGSERIAL PRIMARY KEY,
 profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 vn_id TEXT NOT NULL,
 author_name TEXT NOT NULL DEFAULT 'Player',
 recommended BOOLEAN NOT NULL DEFAULT true,
 score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 100),
 hours_played INTEGER,
 axes JSONB NOT NULL DEFAULT '{}'::jsonb,
 summary TEXT NOT NULL,
 has_spoiler BOOLEAN NOT NULL DEFAULT false,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS musubi_play_reviews_vn_idx ON musubi_play_reviews(vn_id, id DESC);
CREATE TABLE IF NOT EXISTS visual_novels (
 id TEXT PRIMARY KEY,
 title TEXT NOT NULL,
 title_original TEXT NOT NULL DEFAULT '',
 year INTEGER,
 score DOUBLE PRECISION,
 vote_count INTEGER NOT NULL DEFAULT 0,
 length_code INTEGER NOT NULL DEFAULT 3,
 length_label TEXT NOT NULL DEFAULT 'Medium (10–30h)',
 platforms TEXT[] NOT NULL DEFAULT '{}',
 genres TEXT[] NOT NULL DEFAULT '{}',
 themes TEXT[] NOT NULL DEFAULT '{}',
 developers TEXT[] NOT NULL DEFAULT '{}',
 olang TEXT NOT NULL DEFAULT 'ja',
 has_vietnamese BOOLEAN NOT NULL DEFAULT false,
 hook TEXT NOT NULL DEFAULT '',
 synopsis TEXT NOT NULL DEFAULT '',
 image_url TEXT NOT NULL DEFAULT '',
 hero_image_url TEXT NOT NULL DEFAULT '',
 screenshots JSONB NOT NULL DEFAULT '[]'::jsonb,
 vndb_url TEXT NOT NULL DEFAULT '',
 steam_app_id INTEGER,
 store_url TEXT NOT NULL DEFAULT '',
 nsfw BOOLEAN NOT NULL DEFAULT false,
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS visual_novels_votes_idx ON visual_novels(vote_count DESC, score DESC);
CREATE TABLE IF NOT EXISTS musubi_play_review_cache (
 vn_id TEXT PRIMARY KEY,
 reviews JSONB NOT NULL DEFAULT '[]'::jsonb,
 total_available INTEGER NOT NULL DEFAULT 0,
 fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS musubi_play_collections (
 id TEXT PRIMARY KEY,
 profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 curator_name TEXT NOT NULL DEFAULT 'Curator',
 title TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 niche_tags TEXT[] NOT NULL DEFAULT '{}',
 item_ids TEXT[] NOT NULL DEFAULT '{}',
 source_kind TEXT NOT NULL DEFAULT 'animatch',
 source_url TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE musubi_play_collections ADD COLUMN IF NOT EXISTS source_kind TEXT NOT NULL DEFAULT 'animatch';
ALTER TABLE musubi_play_collections ADD COLUMN IF NOT EXISTS source_url TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS musubi_play_collections_profile_idx ON musubi_play_collections(profile_id, updated_at DESC);
CREATE TABLE IF NOT EXISTS oto_tracks (
 id TEXT PRIMARY KEY,
 title TEXT NOT NULL,
 artist TEXT NOT NULL,
 album TEXT NOT NULL DEFAULT '',
 year INTEGER NOT NULL DEFAULT 2020,
 music_genres TEXT[] NOT NULL DEFAULT '{}',
 moods TEXT[] NOT NULL DEFAULT '{}',
 era TEXT NOT NULL DEFAULT '2020s',
 bpm_feel TEXT NOT NULL DEFAULT '112 BPM',
 bpm INTEGER NOT NULL DEFAULT 112,
 camelot_key TEXT NOT NULL DEFAULT '8A',
 energy DOUBLE PRECISION NOT NULL DEFAULT 0.6,
 visual_affinities TEXT[] NOT NULL DEFAULT '{}',
 anime_dna_hints TEXT[] NOT NULL DEFAULT '{}',
 cultural_story TEXT NOT NULL DEFAULT '',
 song_meaning TEXT,
 is_instrumental BOOLEAN NOT NULL DEFAULT false,
 preview_url TEXT,
 artwork_url TEXT NOT NULL DEFAULT '',
 apple_music_url TEXT,
 source TEXT NOT NULL DEFAULT 'itunes-jp',
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS oto_tracks_year_idx ON oto_tracks(year DESC);

CREATE TABLE IF NOT EXISTS user_accounts (
 id UUID PRIMARY KEY,
 email TEXT NOT NULL,
 auth_provider TEXT NOT NULL DEFAULT 'local' CHECK (auth_provider IN ('local','google')),
 password_hash TEXT,
 google_sub TEXT UNIQUE,
 avatar_url TEXT NOT NULL DEFAULT '',
 bio TEXT NOT NULL DEFAULT '',
 banner_color TEXT NOT NULL DEFAULT '#d94c3a',
 theme TEXT NOT NULL DEFAULT 'dark',
 language TEXT NOT NULL DEFAULT 'default',
 profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE user_accounts ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'local';
ALTER TABLE user_accounts DROP CONSTRAINT IF EXISTS user_accounts_email_key;
CREATE UNIQUE INDEX IF NOT EXISTS user_accounts_email_provider_uniq ON user_accounts(email, auth_provider);
CREATE TABLE IF NOT EXISTS auth_email_otps (
 challenge_id UUID PRIMARY KEY,
 email TEXT NOT NULL,
 auth_provider TEXT NOT NULL CHECK (auth_provider IN ('local','google')),
 purpose TEXT NOT NULL CHECK (purpose IN ('login','register','google')),
 code_hash TEXT NOT NULL,
 payload JSONB NOT NULL DEFAULT '{}'::jsonb,
 attempts INTEGER NOT NULL DEFAULT 0,
 expires_at TIMESTAMPTZ NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_email_otps_exp_idx ON auth_email_otps(expires_at);
CREATE TABLE IF NOT EXISTS user_sessions (
 token_hash TEXT PRIMARY KEY,
 account_id UUID NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
 profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS user_library_folders (
 id UUID PRIMARY KEY,
 profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 domain TEXT NOT NULL CHECK (domain IN ('anime','yomi','play','tabi','oto')),
 name TEXT NOT NULL,
 category TEXT NOT NULL DEFAULT '',
 color TEXT NOT NULL DEFAULT '#d94c3a',
 position INTEGER NOT NULL DEFAULT 0,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS user_library_folder_items (
 folder_id UUID NOT NULL REFERENCES user_library_folders(id) ON DELETE CASCADE,
 item_id TEXT NOT NULL,
 title TEXT NOT NULL DEFAULT '',
 subtitle TEXT NOT NULL DEFAULT '',
 image_url TEXT NOT NULL DEFAULT '',
 meta JSONB NOT NULL DEFAULT '{}'::jsonb,
 position INTEGER NOT NULL DEFAULT 0,
 added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY (folder_id, item_id)
);

CREATE TABLE IF NOT EXISTS anime_reviews_cache (
 anime_id INTEGER PRIMARY KEY REFERENCES anime(id) ON DELETE CASCADE,
 reviews JSONB NOT NULL DEFAULT '[]'::jsonb,
 source TEXT NOT NULL DEFAULT 'AniList',
 fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS media_characters_cache (
 media_type TEXT NOT NULL CHECK (media_type IN ('anime','manga')),
 external_id INTEGER NOT NULL,
 payload JSONB NOT NULL DEFAULT '{}'::jsonb,
 fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY (media_type, external_id)
);

CREATE TABLE IF NOT EXISTS media_story_arcs_cache (
 media_type TEXT NOT NULL CHECK (media_type IN ('anime','manga')),
 external_id INTEGER NOT NULL,
 title TEXT NOT NULL DEFAULT '',
 source TEXT NOT NULL DEFAULT 'none',
 source_url TEXT NOT NULL DEFAULT '',
 arcs JSONB NOT NULL DEFAULT '[]'::jsonb,
 cache_ver INTEGER NOT NULL DEFAULT 2,
 fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY (media_type, external_id)
);
ALTER TABLE media_story_arcs_cache ADD COLUMN IF NOT EXISTS cache_ver INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS media_story_arcs_community (
 id BIGSERIAL PRIMARY KEY,
 profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 media_type TEXT NOT NULL CHECK (media_type IN ('anime','manga')),
 external_id INTEGER NOT NULL,
 arc_order INTEGER NOT NULL DEFAULT 1,
 arc_title TEXT NOT NULL,
 range_label TEXT NOT NULL DEFAULT '',
 premise TEXT NOT NULL DEFAULT '',
 recap_summary TEXT NOT NULL,
 author_name TEXT NOT NULL DEFAULT 'Reader',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS media_story_arcs_comm_idx ON media_story_arcs_community(media_type, external_id, arc_order ASC, id ASC);

CREATE TABLE IF NOT EXISTS user_media_progress (
 profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 media_type TEXT NOT NULL CHECK (media_type IN ('anime','manga')),
 external_id INTEGER NOT NULL,
 title TEXT NOT NULL DEFAULT '',
 image_url TEXT NOT NULL DEFAULT '',
 current_unit INTEGER,
 total_units INTEGER,
 current_arc_title TEXT NOT NULL DEFAULT '',
 memory_note TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','on_hold','completed','dropped')),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY (profile_id, media_type, external_id)
);
CREATE INDEX IF NOT EXISTS user_media_progress_profile_idx ON user_media_progress(profile_id, updated_at DESC);
