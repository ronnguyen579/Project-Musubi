import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Toaster, toast } from 'sonner';
import {
  Compass,
  BookMarked,
  Settings2,
  Search,
  ArrowRight,
  ArrowUpRight,
  RotateCcw,
  Check,
  BookmarkPlus,
  Flame,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Sparkles,
  LogOut,
  RefreshCw,
  X,
  Star,
  Link2,
  Lock,
  Heart,
  BookOpen,
  Music,
  Gamepad2,
  MapPin,
  Tv,
  LayoutGrid,
  BookmarkCheck,
  Layers,
  Eye,
  LogIn,
  HelpCircle,
  Palette,
  Upload,
  PanelLeftClose,
  PanelLeftOpen,
  Globe,
  AlertTriangle,
  UserPlus,
} from 'lucide-react';
import {
  getAnimeVisualStyles,
  isNsfwAnime,
  isNsfwTag,
  type Anime,
  type Profile,
  type Recommendation,
  type Action,
  type DiscoveryMode,
} from '@animatch/shared';
import { SwipeExperience, AnimeDetailScreen, type VibeData } from './components/SwipeExperience';
import {
  RichGenrePicker,
  SortSegmented,
  TagHoverTooltip,
  sortTags,
  useTagTooltip,
  type GenreOptionsData,
  type TagSortMode,
} from './components/GenreSelector';
import { YomiExperience, type YomiSubTab } from './components/MusubiPortal';
import { OtoMatchOrbit, type OtoSubTab } from './components/OtoMatchOrbit';
import { PlayMatchExperience, type PlaySubTab } from './components/PlayMatchExperience';
import { TabiMatchView, type TabiSubTab } from './components/MusubiDomains';
import { AuthModal, type AccountInfo } from './components/AuthModal';
import { UnifiedLibraryHub, type LibraryDomain } from './components/UnifiedLibraryHub';
import { TutorialWalkthrough, type TourAppId } from './components/TutorialWalkthrough';
import { ChangelogModal, LATEST_CHANGELOG_VERSION } from './components/ChangelogModal';
import { LANGUAGE_OPTIONS, LanguageProvider, tr, type DisplayLanguage } from './lib/i18n';
import { GlobalApiProgressBar, InlineConceptProgress } from './components/ConceptProgressBar';
import { trackApiCall } from './lib/apiProgress';
import './style.css';

const ROOT = '';
const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

async function api<T>(path: string, opt: RequestInit = {}): Promise<T> {
  return trackApiCall(path, async () => {
    let res: Response;
    try {
      res = await fetch(ROOT + path, {
        ...opt,
        credentials: 'include',
        headers: {
          ...(opt.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...opt.headers,
        },
      });
    } catch (cause) {
      throw new Error(
        `Không kết nối được API (${path}). Kiểm tra terminal backend ở cổng 3001 và chỉ chạy frontend tại 5173. ${
          cause instanceof Error ? cause.message : String(cause)
        }`
      );
    }
    if (!res.ok) {
      let message = `${path}: API ${res.status} ${res.statusText}`;
      try {
        const body = await res.json();
        message = `${path}: ${body.error || message}${body.code ? ` (${body.code})` : ''}`;
      } catch {}
      if (res.status === 502 || res.status === 503 || res.status === 504)
        message = 'Backend chưa phản hồi qua Vite proxy (127.0.0.1:3001). Hãy khởi động API trước.';
      if (res.status === 401) message += ' — Phiên ẩn danh có thể đã hết hạn. Hãy tạo profile mới nếu cần.';
      throw new Error(message);
    }
    try {
      return (await res.json()) as T;
    } catch {
      throw new Error(`API ${path} trả dữ liệu không phải JSON. Có thể frontend đang trỏ sai server.`);
    }
  });
}

type Tab = 'discover' | 'swipe' | 'benchmark';
type AccountSubTab = 'library' | 'preferences';
type AppId = 'animatch' | 'yomi' | 'oto' | 'play' | 'tabi' | 'account';
type BrandId = AppId | 'musubi';
type ThemeId = 'dark' | 'light' | 'bauhaus' | 'washi' | 'matcha' | 'brutalism' | 'manga';

const THEME_OPTIONS: Array<{ id: ThemeId; label: string; desc: string; swatches: [string, string, string] }> = [
  { id: 'dark', label: 'Midnight Dark', desc: 'Sơn mài tối · mặc định', swatches: ['#0a0a0c', '#f4f2ec', '#d94c3a'] },
  { id: 'light', label: 'Studio Light', desc: 'Giấy sáng tối giản ban ngày', swatches: ['#f6f4ee', '#141418', '#c83e2b'] },
  { id: 'bauhaus', label: 'Bauhaus', desc: 'Hình học 1919 · Đỏ Vàng Xanh', swatches: ['#f4efe2', '#141414', '#d62828'] },
  { id: 'washi', label: 'Kyoto Washi', desc: 'Giấy dó ấm & đỏ son cổ điển', swatches: ['#efe7d6', '#231f1b', '#b83227'] },
  { id: 'matcha', label: 'Matcha Dusk', desc: 'Rêu tối thư giãn mắt', swatches: ['#0f1612', '#eef2e6', '#84b86c'] },
  { id: 'brutalism', label: 'Neo Brutalism', desc: 'Viền đen dày · bóng cứng · màu rực', swatches: ['#fffdf0', '#ffd60a', '#ff2e63'] },
  { id: 'manga', label: 'Manga Screentone', desc: 'Trang truyện in Nhật · chấm halftone & khung mực', swatches: ['#f7f5f0', '#0b0b0b', '#d61f26'] },
];

async function compressAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh (PNG, JPG, WebP, GIF).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ảnh quá lớn (tối đa 10 MB trước khi nén).');
  }
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không đọc được tệp ảnh từ máy.'));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Tệp ảnh không hợp lệ hoặc bị hỏng.'));
    el.src = rawDataUrl;
  });
  const size = 256;
  const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const sx = Math.max(0, Math.floor(((img.naturalWidth || img.width) - side) / 2));
  const sy = Math.max(0, Math.floor(((img.naturalHeight || img.height) - side) / 2));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh Canvas.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  const webp = canvas.toDataURL('image/webp', 0.84);
  if (webp.startsWith('data:image/webp') && webp.length < 220_000) return webp;
  return canvas.toDataURL('image/jpeg', 0.85);
}

const APP_META: Record<BrandId, { mark: string; name: string; subtitle: string; short: string }> = {
  musubi: { mark: '結', name: 'Project Musubi', subtitle: 'ONE TASTE · FIVE WORLDS', short: 'Musubi' },
  animatch: { mark: 'A', name: 'AniMatch', subtitle: 'CURATED ARCHIVE', short: 'Anime' },
  yomi: { mark: '読', name: 'YomiMatch', subtitle: 'MANGA & LIGHT NOVEL', short: 'Đọc' },
  oto: { mark: '音', name: 'OtoMatch', subtitle: 'MIDNIGHT SONIC ORBIT', short: 'Nghe' },
  play: { mark: '遊', name: 'PlayMatch', subtitle: 'VISUAL NOVEL CONSOLE', short: 'Chơi' },
  tabi: { mark: '旅', name: 'TabiMatch', subtitle: 'SEICHI JUNREI', short: 'Đi' },
  account: { mark: '◎', name: 'Account Profile', subtitle: 'LIBRARY & PREFERENCES', short: 'Account' },
};

function parseHashRoute(): {
  app: AppId;
  tab: Tab;
  accountTab: AccountSubTab;
  yomiTab: YomiSubTab;
  otoTab: OtoSubTab;
  playTab: PlaySubTab;
  tabiTab: TabiSubTab;
} {
  const defaults = {
    app: 'animatch' as AppId,
    tab: 'discover' as Tab,
    accountTab: 'library' as AccountSubTab,
    yomiTab: 'swipe' as YomiSubTab,
    otoTab: 'orbit' as OtoSubTab,
    playTab: 'discover' as PlaySubTab,
    tabiTab: 'streetview' as TabiSubTab,
  };
  if (typeof window === 'undefined') return defaults;
  const parts = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const rawApp = parts[0] as AppId | undefined;
  const rawSub = parts[1];
  if (rawApp === 'animatch' && (rawSub === 'library' || rawSub === 'profile')) {
    defaults.app = 'account';
    defaults.accountTab = rawSub === 'profile' ? 'preferences' : 'library';
    return defaults;
  }
  if (
    rawApp === 'animatch' ||
    rawApp === 'yomi' ||
    rawApp === 'oto' ||
    rawApp === 'play' ||
    rawApp === 'tabi' ||
    rawApp === 'account'
  ) {
    defaults.app = rawApp;
    if (rawApp === 'animatch' && (rawSub === 'discover' || rawSub === 'swipe' || rawSub === 'benchmark')) {
      defaults.tab = rawSub;
    } else if (rawApp === 'account' && (rawSub === 'library' || rawSub === 'preferences')) {
      defaults.accountTab = rawSub;
    } else if (rawApp === 'yomi' && (rawSub === 'swipe' || rawSub === 'catalog')) {
      defaults.yomiTab = rawSub;
    } else if (rawApp === 'oto' && (rawSub === 'orbit' || rawSub === 'catalog')) {
      defaults.otoTab = rawSub;
    } else if (rawApp === 'play' && (rawSub === 'discover' || rawSub === 'shelves')) {
      defaults.playTab = rawSub;
    } else if (rawApp === 'tabi' && (rawSub === 'streetview' || rawSub === 'map')) {
      defaults.tabiTab = rawSub;
    }
  }
  return defaults;
}
type SortOption = 'default' | 'score' | 'popular' | 'newest' | 'title';
type OptionsData = GenreOptionsData;

const EMPTY_OPTIONS: OptionsData = {
  totalCount: 0,
  genres: [],
  nsfwGenres: [],
  nsfwCount: 0,
  themes: [],
  popularThemes: [],
  nsfwThemes: [],
  popularNsfwThemes: [],
  tagCounts: {},
  nsfwTagCounts: {},
  demographics: [],
  types: [],
  nsfwTypes: [],
  artstyles: [],
};
const score = (x: number | null) => (x === null ? 'N/A' : x.toFixed(2));
const DISCOVER_LIMIT = 32;
const modeLabel = (m: DiscoveryMode) => (m === 'eyecandy' ? 'Eye-Candy First' : m === 'content' ? 'Content First' : 'Lapsed User');

/** Gallery-style Poster: unobstructed artwork with clean typographic caption underneath. */
function Poster({ anime }: { anime: Anime }) {
  return (
    <div className="poster-card">
      <div className="poster-frame">
        {anime.imageUrl ? (
          <img className="poster-img" src={anime.imageUrl} alt="" loading="lazy" decoding="async" />
        ) : (
          <div className="poster-fallback">A</div>
        )}
        {isNsfwAnime(anime) && <span className="nsfw-badge">18+</span>}
      </div>
      <div className="poster-caption">
        <h3>{anime.title}</h3>
        <div className="poster-meta-row">
          <span className="poster-score-inline">
            <Star size={10} fill="currentColor" strokeWidth={1.5} /> {score(anime.score)}
          </span>
          <span>·</span>
          <span>{anime.year || 'N/A'}</span>
          <span>·</span>
          <span>{anime.type}</span>
        </div>
      </div>
    </div>
  );
}

function Logo({
  app = 'musubi',
  onSelectHome,
}: {
  app?: BrandId;
  onSelectHome?: () => void;
}) {
  const meta = APP_META[app];
  return (
    <button
      type="button"
      className={'brand brand-interactive app-brand-' + app}
      onClick={onSelectHome}
      aria-label={meta.name}
    >
      <motion.div
        key={app}
        className="brand-mark"
        initial={{ scale: 0.9, opacity: 0.7 }}
        animate={{ scale: 1, opacity: 1 }}
        whileTap={{ scale: 0.92 }}
        transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
      >
        {meta.mark}
      </motion.div>
      <div className="brand-wordmark">
        <strong>{meta.name}</strong>
        <small>{meta.subtitle}</small>
      </div>
    </button>
  );
}

const LENGTHS = [
  ['all', 'All-length · Không giới hạn'],
  ['one', '1 tập · Movie / Special'],
  ['short', '2–12 tập · Mini / Short'],
  ['medium', '13–26 tập · Standard'],
  ['long', '27–52 tập · Long'],
  ['epic', '53+ tập · Extended'],
];

function LengthPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="field length-picker">
      Độ dài anime mong muốn
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {LENGTHS.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
      <small>Các tựa chưa rõ số tập chỉ hiển thị khi chọn All-length.</small>
    </label>
  );
}

function DiscoverHero({
  featured,
  totalAnime,
  totalGenresCount,
  onStartSwipe,
  onInspect,
}: {
  featured: Anime[];
  totalAnime: number;
  totalGenresCount: number;
  onStartSwipe: () => void;
  onInspect: (id: number) => void;
}) {
  const spotlight = featured[0];
  return (
    <section className="hero">
      <div className="hero-copy">
        <div className="hero-meta-line">
          {`${totalAnime > 0 ? totalAnime.toLocaleString() : '12,000+'} TÁC PHẨM · ${totalGenresCount}+ THỂ LOẠI & SUB-GENRES`}
        </div>
        <h1>
          Every great story starts with a <em>match.</em>
        </h1>
        <p>
          Khám phá thư viện anime tuyển chọn theo thể loại, mô típ, thời kỳ — hoặc chuyển sang Swipe để hệ thống tự học gu hình ảnh và nội dung của bạn.
        </p>
        <div className="hero-actions">
          <button className="primary" onClick={onStartSwipe}>
            Discover my matches <ArrowRight size={15} strokeWidth={1.5} />
          </button>
          {spotlight && (
            <button type="button" className="quiet" onClick={() => onInspect(spotlight.id)}>
              {`Xem nổi bật: ${spotlight.title.slice(0, 26)}${spotlight.title.length > 26 ? '…' : ''}`}
            </button>
          )}
        </div>
      </div>

      {spotlight && (
        <button type="button" className="hero-spotlight" onClick={() => onInspect(spotlight.id)} aria-label={`Xem chi tiết ${spotlight.title}`}>
          <div className="hero-spotlight-media">
            {spotlight.imageUrl ? (
              <img src={spotlight.imageUrl} alt={spotlight.title} />
            ) : (
              <div className="poster-fallback">A</div>
            )}
          </div>
          <div className="hero-spotlight-copy">
            <span className="hero-spotlight-label">Spotlight</span>
            <strong>{spotlight.title}</strong>
            <span className="hero-spotlight-meta">
              ★ {score(spotlight.score)} · {spotlight.year ?? '—'} · {spotlight.type}
            </span>
            <span className="hero-spotlight-cta">
              Mở hồ sơ tác phẩm <ArrowUpRight size={13} strokeWidth={1.5} />
            </span>
          </div>
        </button>
      )}
    </section>
  );
}

function Intro({
  options,
  defaultName = 'Anime Explorer',
  onCreate,
  onLogout,
  busy,
}: {
  options: OptionsData;
  defaultName?: string;
  onCreate: (p: Omit<Profile, 'id'> & { watchedAnimeIds?: number[] }) => void;
  onLogout?: () => void;
  busy: boolean;
}) {
  const [name, setName] = useState(defaultName);
  const [mode, setMode] = useState<DiscoveryMode>('content');
  const [genres, setGenres] = useState<string[]>([]);
  const [themes, setThemes] = useState<string[]>([]);
  const [demographics, setDemographics] = useState<string[]>([]);
  const [pastGenres, setPastGenres] = useState<string[]>([]);
  const [exploreGenres, setExploreGenres] = useState<string[]>([]);
  const [length, setLength] = useState('all');
  const [nsfwEnabled, setNsfwEnabled] = useState(false);
  const [search, setSearch] = useState('');
  const [found, setFound] = useState<{ id: number; title: string; year: number | null; imageUrl: string; genres: string[] }[]>([]);
  const [watched, setWatched] = useState<typeof found>([]);

  useEffect(() => {
    if (mode !== 'lapsed' || search.trim().length < 2) {
      setFound([]);
      return;
    }
    let active = true;
    const t = setTimeout(() => {
      api<{ items: typeof found }>(`/api/onboarding/anime?q=${encodeURIComponent(search)}`)
        .then((x) => {
          if (active) setFound(x.items);
        })
        .catch(() => {});
    }, 220);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [mode, search]);

  const toggle = (v: string[], setter: (value: string[]) => void, x: string) =>
    setter(v.includes(x) ? v.filter((t) => t !== x) : [...v, x]);
  const availableGenres = useMemo(
    () => (nsfwEnabled ? [...new Set([...options.genres, ...(options.nsfwGenres ?? [])])].sort() : options.genres),
    [options.genres, options.nsfwGenres, nsfwEnabled]
  );
  const nsfwThemeSet = useMemo(() => new Set(options.nsfwThemes ?? []), [options.nsfwThemes]);

  const onSwitchNsfw = () => {
    const next = !nsfwEnabled;
    if (next && !confirm('Cảnh báo nội dung 18+: Xác nhận bạn đủ 18 tuổi để bật NSFW Mode (Hentai / Erotica / Ecchi) ngay từ bước khởi tạo?')) return;
    setNsfwEnabled(next);
    if (!next) {
      setGenres((old) => old.filter((x) => !isNsfwTag(x)));
      setPastGenres((old) => old.filter((x) => !isNsfwTag(x)));
      setExploreGenres((old) => old.filter((x) => !isNsfwTag(x)));
      setThemes((old) => old.filter((x) => !isNsfwTag(x) && !nsfwThemeSet.has(x)));
    }
  };

  const modes: { id: DiscoveryMode; name: string; desc: string }[] = [
    { id: 'eyecandy', name: 'Eye-Candy First', desc: 'Không cần chọn thể loại. Quẹt trực tiếp để hệ thống học gu thị giác bằng SigLIP.' },
    { id: 'content', name: 'Content First', desc: 'Chọn từ 60+ thể loại & sub-genre cùng Demographics để xây deck khởi đầu chuẩn xác.' },
    { id: 'lapsed', name: 'Lapsed User', desc: 'Nhập các bộ từng xem, gu trước đây và thể loại mới bạn muốn khám phá lại.' },
  ];

  const chips = (all: string[], value: string[], set: (x: string[]) => void) => (
    <div className="chipset selectable-chips">
      {all.map((x) => (
        <button key={x} type="button" className={'chip ' + (value.includes(x) ? 'picked' : '')} onClick={() => toggle(value, set, x)}>
          {x}
        </button>
      ))}
    </div>
  );

  return (
    <div className="intro">
      <header>
        <Logo app="musubi" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="mono muted" style={{ fontSize: 11, letterSpacing: '0.1em' }}>
            BƯỚC 1 · KHỞI TẠO ANIME DNA CHO 5 THẾ GIỚI
          </span>
          {onLogout && (
            <button type="button" className="quiet" onClick={onLogout}>
              <LogOut size={13} strokeWidth={1.5} /> Đăng xuất
            </button>
          )}
        </div>
      </header>
      <motion.div
        className="new-intro"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
      >
        <div className="intro-top">
          <h1>
            Thiết lập <em>Anime DNA</em> đầu tiên.
          </h1>
          <p>
            AniMatch học gu thưởng thức của bạn trước — sau đó dùng chính DNA này làm sợi chỉ đỏ kết nối sang{' '}
            <strong>YomiMatch · OtoMatch · PlayMatch · TabiMatch</strong>.
          </p>
        </div>

        <div className="intro-stepper" aria-label="Tiến trình khởi tạo">
          <div className="intro-step done">
            <span className="intro-step-num">1</span>
            <span>Chọn chế độ</span>
          </div>
          <span className="intro-step-line" />
          <div className="intro-step active">
            <span className="intro-step-num">2</span>
            <span>Tinh chỉnh DNA</span>
          </div>
          <span className="intro-step-line" />
          <div className="intro-step">
            <span className="intro-step-num">3</span>
            <span>Mở khóa 5 thế giới</span>
          </div>
        </div>

        <div className="mode-grid">
          {modes.map((x) => (
            <button
              type="button"
              key={x.id}
              aria-pressed={mode === x.id}
              className={'mode-option ' + (mode === x.id ? 'chosen' : '')}
              onClick={() => setMode(x.id)}
            >
              <div className="mode-option-head">
                <strong>{x.name}</strong>
                <span className="mode-check">{mode === x.id ? 'SELECTED' : '—'}</span>
              </div>
              <span>{x.desc}</span>
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.form
            key={mode}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
            className="taste-form mode-setup"
            onSubmit={(e) => {
              e.preventDefault();
              onCreate({
                displayName: name,
                mode,
                genres: mode === 'content' ? genres : [],
                themes: mode === 'eyecandy' ? [] : themes,
                demographics: mode === 'eyecandy' ? [] : demographics,
                artstyles: [],
                pastGenres: mode === 'lapsed' ? pastGenres : [],
                exploreGenres: mode === 'lapsed' ? exploreGenres : [],
                watchedAnimeIds: mode === 'lapsed' ? watched.map((a) => a.id) : [],
                lengthPreference: length,
                nsfwEnabled,
              });
            }}
          >
            <div className="setup-head">
              <div>
                <h2>
                  {mode === 'eyecandy'
                    ? 'Quẹt ngay bằng trực giác hình ảnh.'
                    : mode === 'content'
                    ? 'What stories are your type?'
                    : 'Your past meets new discoveries.'}
                </h2>
                <p>
                  {mode === 'eyecandy'
                    ? 'Không cần chọn thể loại trước. Xác nhận tên hiển thị rồi bắt đầu quẹt — SigLIP sẽ tự học gu thẩm mỹ của bạn.'
                    : mode === 'content'
                    ? 'Chọn tự do theo 6 nhóm thể loại — hệ thống kết hợp cả Genre chính lẫn Sub-Genre cho deck khởi đầu.'
                    : 'Nhập các bộ đã xem, gu trước đây và các thể loại bạn muốn thử sức.'}
                </p>
              </div>
              <label className="field">
                Tên hiển thị
                <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
              </label>
            </div>

            {mode !== 'eyecandy' && (() => {
              const pickedCount =
                mode === 'content'
                  ? genres.length + themes.length
                  : watched.length + pastGenres.length + exploreGenres.length + themes.length;
              const pct = Math.min(100, Math.round((pickedCount / 5) * 100));
              return (
                <div className="intro-readiness" aria-live="polite">
                  <div className="intro-readiness-row">
                    <span>
                      {pickedCount === 0
                        ? 'Khuyến nghị chọn 3–5 tín hiệu để deck khởi đầu chuẩn gu nhất (có thể bỏ qua)'
                        : pickedCount < 3
                        ? `Đã chọn ${pickedCount}/3 tín hiệu gợi ý · Chọn thêm ${3 - pickedCount} để tăng độ chính xác`
                        : `Đã sẵn sàng · ${pickedCount} tín hiệu DNA đã được ghi nhận`}
                    </span>
                    <strong className="mono">{pct}%</strong>
                  </div>
                  <div className="intro-readiness-track">
                    <div className="intro-readiness-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })()}

              {(options.nsfwCount ?? 0) > 0 && (
                <div className="nsfw-panel compact">
                  <div>
                    <b>18+ NSFW MODE (TÙY CHỌN)</b>
                    <p>Mở khóa nhóm thể loại &amp; Themes 18+ ({options.nsfwCount} bộ trong database) ngay từ lúc thiết lập.</p>
                  </div>
                  <button
                    type="button"
                    className={'nsfw-toggle ' + (nsfwEnabled ? 'on' : '')}
                    onClick={onSwitchNsfw}
                    aria-pressed={nsfwEnabled}
                  >
                    <span className="nsfw-pill" />
                    <span>{nsfwEnabled ? '18+ ON' : '18+ OFF'}</span>
                  </button>
                </div>
              )}

              {mode === 'content' && (
                <>
                  <RichGenrePicker
                    options={options}
                    selectedGenres={genres}
                    selectedThemes={themes}
                    onChangeGenres={setGenres}
                    onChangeThemes={setThemes}
                    nsfwEnabled={nsfwEnabled}
                  />
                  {options.demographics.length > 0 && (
                    <div className="tag-picker">
                      <div className="tag-picker-title">
                        <b>DEMOGRAPHICS · {demographics.length} SELECTED</b>
                        <span>NHÓM ĐỐI TƯỢNG</span>
                      </div>
                      {chips(options.demographics, demographics, setDemographics)}
                    </div>
                  )}
                </>
              )}

              {mode === 'lapsed' && (
                <div className="lapsed-setup">
                  <div className="tag-picker">
                    <div className="tag-picker-title">
                      <b>ANIME ĐÃ XEM TRƯỚC ĐÂY ({watched.length})</b>
                    </div>
                    <input placeholder="Tìm tên anime đã xem…" value={search} onChange={(e) => setSearch(e.target.value)} />
                    <div className="lapsed-search-results">
                      {found
                        .filter((x) => !watched.some((w) => w.id === x.id))
                        .map((a) => (
                          <button
                            type="button"
                            key={a.id}
                            onClick={() => {
                              setWatched((old) => [...old, a]);
                              setSearch('');
                              setFound([]);
                            }}
                          >
                            + {a.title} <small className="muted">{a.year ?? ''}</small>
                          </button>
                        ))}
                    </div>
                    <div className="selected-anime">
                      {watched.map((a) => (
                        <button type="button" key={a.id} onClick={() => setWatched((old) => old.filter((w) => w.id !== a.id))}>
                          {a.title} ×
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="tag-picker">
                    <div className="tag-picker-title">
                      <b>THỂ LOẠI THÍCH TRONG QUÁ KHỨ</b>
                      <span>{pastGenres.length} SELECTED</span>
                    </div>
                    {chips(availableGenres, pastGenres, setPastGenres)}
                  </div>
                  <div className="tag-picker">
                    <div className="tag-picker-title">
                      <b>THỂ LOẠI MUỐN THỬ SỨC</b>
                      <span>{exploreGenres.length} SELECTED</span>
                    </div>
                    {chips(availableGenres, exploreGenres, setExploreGenres)}
                  </div>
                  <div className="lapsed-full">
                    <RichGenrePicker
                      options={options}
                      selectedGenres={exploreGenres}
                      selectedThemes={themes}
                      onChangeGenres={setExploreGenres}
                      onChangeThemes={setThemes}
                      nsfwEnabled={nsfwEnabled}
                      title="SUB-GENRES & MÔ TÍP QUAN TÂM"
                      subtitle="Chọn thêm các chủ đề cụ thể như Isekai, Cyberpunk, Historical, CGDCT…"
                      showDeepThemes={false}
                    />
                  </div>
                  {options.demographics.length > 0 && (
                    <div className="tag-picker lapsed-full">
                      <div className="tag-picker-title">
                        <b>DEMOGRAPHICS · {demographics.length} SELECTED</b>
                        <span>TÙY CHỌN</span>
                      </div>
                      {chips(options.demographics, demographics, setDemographics)}
                    </div>
                  )}
                </div>
              )}

              <LengthPicker value={length} onChange={setLength} />
              <div className="start-row">
                <span>
                  ACTIVE MODE · <b>{modes.find((x) => x.id === mode)?.name}</b>
                </span>
                <button disabled={busy} className="primary" type="submit">
                  {busy ? 'Calibrating…' : 'Start swiping'} <ArrowRight size={15} strokeWidth={1.5} />
                </button>
              </div>
            </motion.form>
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

type FranchiseGateInfo = {
  animeId: number;
  title: string;
  source: string;
  warning: string | null;
  locked: boolean;
  prequels: { idMal: number | null; title: string; watched: boolean }[];
  datasetPrerequisites: { idMal: number | null; title: string; watched: boolean }[];
};

function FranchiseNotice({ animeId, onChanged }: { animeId: number; onChanged: () => void }) {
  const [data, setData] = useState<FranchiseGateInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const reload = useCallback(() => {
    api<FranchiseGateInfo>(`/api/franchise/${animeId}`)
      .then(setData)
      .catch((e) => setError(String(e)));
  }, [animeId]);
  useEffect(reload, [reload]);
  const mustWatch = [...(data?.prequels || []), ...(data?.datasetPrerequisites || [])].filter(
    (v, i, all) => !v.watched && all.findIndex((x) => x.idMal === v.idMal) === i
  );
  async function markWatched(entry: { idMal: number | null; title: string }) {
    if (!entry.idMal) return;
    setBusy(true);
    try {
      await api('/api/franchise/external-watched', { method: 'POST', body: JSON.stringify({ malId: entry.idMal, title: entry.title }) });
      toast.success(`Đã đánh dấu đã xem: ${entry.title}`);
      reload();
      onChanged();
      setError('');
    } catch (e) {
      setError(String(e));
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="franchise-notice">
      <h3>
        <Link2 size={16} strokeWidth={1.5} /> AniList Franchise Graph
      </h3>
      {!data ? (
        <InlineConceptProgress gerund="Tracing" caption="Đang đối chiếu quan hệ PREQUEL từ AniList…" compact />
      ) : (
        <>
          <p className="muted">
            Nguồn: {data.source === 'anilist' ? 'AniList GraphQL + dataset' : 'Dataset'} ·{' '}
            {data.locked ? 'Chưa đủ điều kiện phần trước' : 'Đã mở khóa theo quan hệ hiện có'}
          </p>
          {data.warning && <p className="muted">{data.warning}</p>}
          {mustWatch.map((x) => (
            <div className="franchise-prereq" key={x.idMal ?? x.title}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Lock size={13} strokeWidth={1.5} /> {x.title}
              </span>
              {x.idMal && (
                <button type="button" className="quiet" disabled={busy} onClick={() => void markWatched(x)}>
                  Đã xem phần này
                </button>
              )}
            </div>
          ))}
        </>
      )}
      {error && <p className="muted">{error}</p>}
    </section>
  );
}

type TonightResult = {
  anime: Anime | null;
  eligibleCount: number;
  date: string;
  reason: string;
  factors?: {
    mode: string;
    weights: { genre: number; theme: number; visual: number };
    channels: { name: string; weight: number; value: number | null }[];
    quality: number;
    discovery: number;
  } | null;
};

function PickTonight({ onBookmark }: { onBookmark: (id: number) => Promise<void> }) {
  const [pick, setPick] = useState<TonightResult | null>(null);
  const [reroll, setReroll] = useState(0);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let live = true;
    setLoading(true);
    api<TonightResult>(`/api/library/pick-tonight?reroll=${reroll}`)
      .then((d) => {
        if (live) setPick(d);
      })
      .catch((e) => {
        if (live) toast.error(String(e));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [reroll]);

  const save = async () => {
    if (!pick?.anime) return;
    setLoading(true);
    try {
      await onBookmark(pick.anime.id);
      setReroll((n) => n + 1);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="tonight-pick">
      <div className="tonight-copy">
        <span className="kicker">CURATOR SELECTION</span>
        <h2>Pick 1 Tonight</h2>
        <p>Gợi ý một tác phẩm từ danh sách đã Like nhưng chưa nằm trong Watchlist, ưu tiên điểm số và gu cá nhân.</p>
        {loading && !pick ? (
          <InlineConceptProgress gerund="Curating" caption="Đang tuyển chọn tác phẩm phù hợp nhất cho tối nay…" compact />
        ) : pick?.anime ? (
          <>
            <h3>{pick.anime.title}</h3>
            <p className="mono" style={{ fontSize: 12 }}>
              ★ {pick.anime.score?.toFixed(2) ?? 'N/A'} · {pick.anime.type} · {pick.anime.episodes ?? '?'} tập · {pick.eligibleCount} ứng viên
            </p>
            <details className="tonight-why" open>
              <summary>Lý do lựa chọn</summary>
              <p>{pick.reason}</p>
              {pick.factors && (
                <p className="muted">
                  Mode: {pick.factors.mode} · Genre {Math.round(pick.factors.weights.genre * 100)}% · Themes{' '}
                  {Math.round(pick.factors.weights.theme * 100)}% · Visual {Math.round(pick.factors.weights.visual * 100)}%.
                </p>
              )}
            </details>
            <div className="tonight-actions">
              <button className="primary" disabled={loading} onClick={() => void save()}>
                <BookmarkPlus size={15} strokeWidth={1.5} /> Add to Watchlist
              </button>
              <button className="quiet" disabled={loading || pick.eligibleCount < 2} onClick={() => setReroll((n) => n + 1)}>
                <RotateCcw size={14} strokeWidth={1.5} /> Pick another
              </button>
            </div>
          </>
        ) : (
          <p>Hãy Like vài anime chưa nằm trong Watchlist để bắt đầu.</p>
        )}
      </div>
      {pick?.anime?.imageUrl && <img className="tonight-cover" alt={pick.anime.title} src={pick.anime.imageUrl} />}
    </section>
  );
}

function applyOptimisticAxes(
  axes: VibeData['genres'],
  tags: string[],
  action: Action
): VibeData['genres'] {
  const delta = action === 'like' ? 1.0 : action === 'watched' ? 0.2 : -0.75;
  const map = new Map(axes.map((a) => [a.name, { ...a }]));
  for (const tag of new Set(tags)) {
    const cur = map.get(tag) ?? { name: tag, count: 0, passes: 0, score: 0 };
    const nextScore = Number((cur.score + delta).toFixed(2));
    map.set(tag, {
      name: tag,
      count: cur.count + (action === 'like' ? 1 : 0),
      passes: cur.passes + (action === 'pass' ? 1 : 0),
      score: nextScore,
    });
  }
  return [...map.values()]
    .filter((a) => a.score > 0.05)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, 12);
}

function applyOptimisticVibe(prev: VibeData, anime: Anime | undefined, action: Action): VibeData {
  if (!anime) {
    return {
      ...prev,
      likes: prev.likes + (action === 'like' ? 1 : 0),
      passes: prev.passes + (action === 'pass' ? 1 : 0),
      total: prev.total + 1,
      lastAction: action,
    };
  }
  const visTags = getAnimeVisualStyles(anime);
  return {
    ...prev,
    genres: applyOptimisticAxes(prev.genres, anime.genres, action),
    themes: applyOptimisticAxes(prev.themes, anime.themes, action),
    visual: applyOptimisticAxes(prev.visual, visTags, action),
    visualCoverage:
      (prev.visualCoverage ?? 0) + ((action === 'like' || action === 'pass') && visTags.length > 0 ? 1 : 0),
    lastLikeGenres: action === 'like' ? anime.genres : prev.lastLikeGenres,
    likes: prev.likes + (action === 'like' ? 1 : 0),
    passes: prev.passes + (action === 'pass' ? 1 : 0),
    total: prev.total + 1,
    lastAction: action,
  };
}

const DECK_SIZE = 14;

function App() {
  const initialRoute = useMemo(() => parseHashRoute(), []);
  const [activeApp, setActiveApp] = useState<AppId>(initialRoute.app);
  const [tab, setTab] = useState<Tab>(initialRoute.tab);
  const [accountTab, setAccountTab] = useState<AccountSubTab>(initialRoute.accountTab);
  const [yomiTab, setYomiTab] = useState<YomiSubTab>(initialRoute.yomiTab);
  const [otoTab, setOtoTab] = useState<OtoSubTab>(initialRoute.otoTab);
  const [playTab, setPlayTab] = useState<PlaySubTab>(initialRoute.playTab);
  const [tabiTab, setTabiTab] = useState<TabiSubTab>(initialRoute.tabiTab);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [theme, setTheme] = useState<ThemeId>('dark');
  const [language, setLanguage] = useState<DisplayLanguage>('default');
  const [onboardingCompleted, setOnboardingCompleted] = useState(true);
  const [tutorialCompleted, setTutorialCompleted] = useState(true);
  const [lastSeenChangelogVersion, setLastSeenChangelogVersion] = useState(LATEST_CHANGELOG_VERSION);
  const [changelogModalDismissed, setChangelogModalDismissed] = useState(false);
  const [replayTutorial, setReplayTutorial] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language === 'en' ? 'en' : 'vi';
  }, [language]);

  const applyTheme = useCallback(
    async (nextTheme: ThemeId) => {
      setTheme(nextTheme);
      setAccount((prev) => (prev ? { ...prev, theme: nextTheme } : prev));
      try {
        await api('/api/account', { method: 'PUT', body: JSON.stringify({ theme: nextTheme }) });
      } catch {}
    },
    []
  );

  const applyLanguage = useCallback(
    async (nextLang: DisplayLanguage) => {
      setLanguage(nextLang);
      setAccount((prev) => (prev ? { ...prev, language: nextLang } : prev));
      try {
        await api('/api/account', { method: 'PUT', body: JSON.stringify({ language: nextLang }) });
      } catch {}
    },
    []
  );
  const [options, setOptions] = useState<OptionsData>(EMPTY_OPTIONS);
  const [deck, setDeck] = useState<Recommendation[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [library, setLibrary] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [genreFilter, setGenreFilter] = useState('');
  const [themeFilter, setThemeFilter] = useState('');
  const [demographicFilter, setDemographicFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [sortFilter, setSortFilter] = useState<SortOption>('default');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [showAllQuickThemes, setShowAllQuickThemes] = useState(false);
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [catalog, setCatalog] = useState<Anime[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);

  const [expanded, setExpanded] = useState<number | null>(null);

  const activeSubKey =
    activeApp === 'animatch'
      ? tab
      : activeApp === 'account'
      ? accountTab
      : activeApp === 'yomi'
      ? yomiTab
      : activeApp === 'oto'
      ? otoTab
      : activeApp === 'play'
      ? playTab
      : tabiTab;

  useEffect(() => {
    const nextHash = `#/${activeApp}/${activeSubKey}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  }, [activeApp, activeSubKey]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      setActiveApp(parsed.app);
      setTab(parsed.tab);
      setAccountTab(parsed.accountTab);
      setYomiTab(parsed.yomiTab);
      setOtoTab(parsed.otoTab);
      setPlayTab(parsed.playTab);
      setTabiTab(parsed.tabiTab);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const [vibe, setVibe] = useState<VibeData>({ genres: [], themes: [], visual: [], lastLikeGenres: [], likes: 0, passes: 0, total: 0 });
  const [pivot, setPivot] = useState<{ active: boolean; reason: string | null }>({ active: false, reason: null });

  const swipedIdsRef = useRef<Set<number>>(new Set());
  const syncChainRef = useRef<Promise<void>>(Promise.resolve());
  const syncEpochRef = useRef(0);
  const pendingSwipesRef = useRef(0);

  const refresh = useCallback(async (silentUnauth = false) => {
    syncEpochRef.current += 1;
    setBusy(true);
    try {
      await syncChainRef.current.catch(() => {});
      swipedIdsRef.current.clear();
      const p = await api<{
        profile: Profile;
        account?: AccountInfo | null;
        history: any[];
        onboardingCompleted?: boolean;
        tutorialCompleted?: boolean;
        lastSeenChangelogVersion?: string;
      }>('/api/profile');
      const [r, l, v] = await Promise.all([
        api<{ items: Recommendation[]; pivot: { active: boolean; reason: string | null } }>(`/api/recommendations?size=${DECK_SIZE}`),
        api<any>('/api/library'),
        api<VibeData>('/api/vibe'),
      ]);
      setProfile(p.profile);
      setAccount(p.account ?? null);
      const serverTheme = p.account?.theme as ThemeId | undefined;
      if (serverTheme && THEME_OPTIONS.some((t) => t.id === serverTheme)) {
        setTheme(serverTheme);
      }
      const serverLang = p.account?.language as DisplayLanguage | undefined;
      if (serverLang && LANGUAGE_OPTIONS.some((l) => l.id === serverLang)) {
        setLanguage(serverLang);
      }
      setOnboardingCompleted(p.onboardingCompleted ?? true);
      setTutorialCompleted(p.tutorialCompleted ?? true);
      setLastSeenChangelogVersion(String(p.lastSeenChangelogVersion ?? ''));
      setChangelogModalDismissed(false);
      setHistory(p.history);
      setDeck(r.items);
      setPivot(r.pivot ?? { active: false, reason: null });
      setLibrary(l);
      setVibe(v);
    } catch (e) {
      if (!silentUnauth) toast.error(String(e));
    } finally {
      setBusy(false);
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    if (activeApp !== 'account' || accountTab !== 'library' || !profile) return;
    let active = true;
    void syncChainRef.current
      .catch(() => {})
      .then(() => api<any>('/api/library'))
      .then((l) => {
        if (active) setLibrary(l);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeApp, accountTab, profile?.id]);

  useEffect(() => {
    let active = true,
      timer: number | undefined;
    const loadOptions = (attempt = 0) => {
      api<OptionsData>('/api/options')
        .then((data) => {
          if (!active) return;
          setOptions(data);
          void refresh(true);
        })
        .catch((e) => {
          if (!active) return;
          if (attempt < 10) {
            timer = window.setTimeout(() => loadOptions(attempt + 1), 800);
            return;
          }
          toast.error('Không tải được danh sách tag từ /api/options: ' + String(e));
        });
    };
    loadOptions();
    return () => {
      active = false;
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [refresh]);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search), 220);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setCatalogPage(1);
  }, [debouncedSearch, genreFilter, themeFilter, demographicFilter, typeFilter, yearFilter, sortFilter, profile?.nsfwEnabled]);

  useEffect(() => {
    if (tab !== 'discover' || !profile) return;
    let active = true;
    setCatalogLoading(true);
    const params = new URLSearchParams({ limit: String(DISCOVER_LIMIT), page: String(catalogPage) });
    if (debouncedSearch.trim()) params.set('q', debouncedSearch.trim());
    if (genreFilter) params.set('genre', genreFilter);
    if (themeFilter) params.set('theme', themeFilter);
    if (demographicFilter) params.set('demographic', demographicFilter);
    if (typeFilter) params.set('type', typeFilter);
    if (yearFilter) params.set('year', yearFilter);
    if (sortFilter !== 'default') params.set('sort', sortFilter);
    api<{ total: number; items: Anime[] }>('/api/anime?' + params.toString())
      .then((r) => {
        if (active) {
          setCatalog(r.items);
          setCatalogTotal(r.total);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedSearch, genreFilter, themeFilter, demographicFilter, typeFilter, yearFilter, sortFilter, catalogPage, tab, profile?.id, profile?.nsfwEnabled]);

  const nsfwThemeSet = useMemo(() => new Set(options.nsfwThemes ?? []), [options.nsfwThemes]);

  const completeOnboarding = async (p: Omit<Profile, 'id'> & { watchedAnimeIds?: number[] }) => {
    setBusy(true);
    try {
      await api('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ ...p, onboardingCompleted: true }),
      });
      setOnboardingCompleted(true);
      setActiveApp('animatch');
      setTab('swipe');
      await refresh(true);
      toast.success(`Đã khởi tạo Anime DNA cho ${p.displayName}!`);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  };

  const completeTutorial = async (goToSwipe: boolean) => {
    setTutorialCompleted(true);
    setReplayTutorial(false);
    if (goToSwipe) {
      setActiveApp('animatch');
      setTab('swipe');
    }
    try {
      await api('/api/account/tutorial', { method: 'POST', body: JSON.stringify({ completed: true }) });
    } catch {}
  };

  const dismissOneTimeChangelog = useCallback(() => {
    setChangelogModalDismissed(true);
    setLastSeenChangelogVersion(LATEST_CHANGELOG_VERSION);
    void api('/api/account/changelog-seen', {
      method: 'POST',
      body: JSON.stringify({ version: LATEST_CHANGELOG_VERSION }),
    }).catch(() => {});
  }, []);

  const handleNewProfile = useCallback(async () => {
    setBusy(true);
    try {
      await api('/api/profile/new', { method: 'POST', body: JSON.stringify({}) });
      setOnboardingCompleted(false);
      setActiveApp('animatch');
      setTab('discover');
      await refresh(true);
      toast.success('Đã tạo hồ sơ mới hoàn toàn! Hãy thiết lập lại Anime DNA của bạn.');
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  }, [refresh]);

  const likedCount = useMemo(() => {
    const latest = new Map<number, string>();
    for (const h of history) latest.set(Number(h.animeId), String(h.action));
    let n = 0;
    for (const actVal of latest.values()) if (actVal === 'like') n++;
    return Math.max(n, library?.liked?.length ?? 0);
  }, [history, library?.liked]);
  const hasLikedAnime = likedCount > 0;
  const hasLikedRef = useRef(hasLikedAnime);
  hasLikedRef.current = hasLikedAnime;

  useEffect(() => {
    if (authChecked && profile && onboardingCompleted && !hasLikedAnime && (activeApp === 'yomi' || activeApp === 'oto' || activeApp === 'play' || activeApp === 'tabi')) {
      setActiveApp('animatch');
      setTab('swipe');
    }
  }, [authChecked, profile, onboardingCompleted, hasLikedAnime, activeApp]);

  const deckRef = useRef<Recommendation[]>([]);
  deckRef.current = deck;

  /** 0ms Optimistic Swipe: advance card & update Vibe Radar immediately, persist & soft-rerank in background. */
  const act = useCallback(
    async (animeId: number, action: Action) => {
      const epoch = syncEpochRef.current;
      const swipedAnime = deckRef.current.find((r) => r.anime.id === animeId)?.anime;
      const wasLocked = !hasLikedRef.current;
      swipedIdsRef.current.add(animeId);
      setDeck((prev) => prev.filter((r) => r.anime.id !== animeId));
      setHistory((prev) => [...prev, { id: Date.now(), animeId, action, createdAt: new Date().toISOString() }]);
      setVibe((prev) => applyOptimisticVibe(prev, swipedAnime, action));
      if (wasLocked && action === 'like') {
        toast.success('🎉 Bạn đã Like bộ Anime đầu tiên! 4 thế giới Project Musubi (YomiMatch · OtoMatch · PlayMatch · TabiMatch) đã được mở khóa!', {
          duration: 6500,
        });
      }

      pendingSwipesRef.current += 1;
      syncChainRef.current = syncChainRef.current
        .catch(() => {})
        .then(async () => {
          try {
            const res = await api<{ ok: boolean; unlocked?: Array<{ id: number; title: string }> }>('/api/feedback', {
              method: 'POST',
              body: JSON.stringify({ animeId, action }),
            });
            if (action === 'watched' && res.unlocked?.length) {
              const list =
                res.unlocked.slice(0, 3).map((x) => x.title).join(', ') +
                (res.unlocked.length > 3 ? ` (+${res.unlocked.length - 3})` : '');
              toast.success(`Đã mở khóa & nạp vào deck: ${list}`, { duration: 6500 });
            }
          } catch (e) {
            swipedIdsRef.current.delete(animeId);
            toast.error(String(e));
            void refresh();
            return;
          } finally {
            pendingSwipesRef.current = Math.max(0, pendingSwipesRef.current - 1);
          }

          if (epoch !== syncEpochRef.current) return;
          // Coalesce re-rank fetches when user swipes rapidly; always fetch on the last queued swipe.
          if (pendingSwipesRef.current > 0) return;

          try {
            const [r, v] = await Promise.all([
              api<{ items: Recommendation[]; pivot: { active: boolean; reason: string | null } }>(`/api/recommendations?size=${DECK_SIZE}`),
              api<VibeData>('/api/vibe'),
            ]);
            if (epoch !== syncEpochRef.current) return;
            setVibe(v);
            setPivot(r.pivot ?? { active: false, reason: null });
            // Soft re-rank: preserve deck[0] currently visible under the user's hand, refresh tail seamlessly.
            setDeck((prev) => {
              const top = prev[0] && !swipedIdsRef.current.has(prev[0].anime.id) ? prev[0] : null;
              const fresh = r.items.filter(
                (item) => !swipedIdsRef.current.has(item.anime.id) && item.anime.id !== top?.anime.id
              );
              return top ? [top, ...fresh] : fresh;
            });
          } catch {}
        });
    },
    [refresh]
  );

  const undo = async () => {
    syncEpochRef.current += 1;
    setBusy(true);
    try {
      await syncChainRef.current.catch(() => {});
      swipedIdsRef.current.clear();
      await api('/api/feedback/undo', { method: 'POST' });
      const [p, r, v] = await Promise.all([
        api<{ profile: Profile; history: any[] }>('/api/profile'),
        api<{ items: Recommendation[]; pivot: { active: boolean; reason: string | null } }>(`/api/recommendations?size=${DECK_SIZE}`),
        api<VibeData>('/api/vibe'),
      ]);
      setProfile(p.profile);
      setHistory(p.history);
      setDeck(r.items);
      setPivot(r.pivot ?? { active: false, reason: null });
      setVibe(v);
      toast.info('Đã hoàn tác lượt quẹt gần nhất');
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  };

  const bookmark = async (id: number) => {
    try {
      await api('/api/watchlist/' + id, { method: 'POST', body: '{}' });
      toast.success('Đã thêm vào Watchlist');
      api<any>('/api/library').then(setLibrary).catch(() => {});
    } catch (e) {
      toast.error(String(e));
    }
  };

  const libraryTransition = async (id: number, to: 'requeue' | 'like' | 'pass' | 'watched') => {
    setBusy(true);
    try {
      await api(`/api/library/${id}/transition`, { method: 'POST', body: JSON.stringify({ to }) });
      await refresh();
      toast.info(to === 'requeue' ? 'Đã đưa lại vào hàng chờ Swipe' : `Đã chuyển sang ${to}`);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  };

  const removeBookmark = async (id: number) => {
    try {
      await api(`/api/watchlist/${id}`, { method: 'DELETE' });
      await refresh();
      toast.info('Đã gỡ khỏi Watchlist');
    } catch (e) {
      toast.error(String(e));
    }
  };

  const saveProfile = async (next: Profile, silent = false) => {
    setBusy(true);
    try {
      await api('/api/profile', { method: 'PUT', body: JSON.stringify(next) });
      if (!next.nsfwEnabled) {
        if (isNsfwTag(genreFilter)) setGenreFilter('');
        if (isNsfwTag(themeFilter) || nsfwThemeSet.has(themeFilter)) setThemeFilter('');
      }
      await refresh();
      if (!silent) toast.success('Đã lưu sở thích · Deck mới đã cập nhật');
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  };

  const handlePrepareTourSubTab = useCallback((app: TourAppId, subTab: string) => {
    // Only switch sub-tabs inside the SAME active app — never force-jump back to AniMatch!
    if (app === 'animatch') {
      if (subTab === 'discover' || subTab === 'swipe' || subTab === 'benchmark') setTab(subTab);
    } else if (app === 'yomi') {
      if (subTab === 'swipe' || subTab === 'catalog') setYomiTab(subTab);
    } else if (app === 'oto') {
      if (subTab === 'orbit' || subTab === 'catalog') setOtoTab(subTab);
    } else if (app === 'play') {
      if (subTab === 'discover' || subTab === 'shelves') setPlayTab(subTab);
    } else if (app === 'tabi') {
      if (subTab === 'streetview' || subTab === 'map') setTabiTab(subTab);
    } else if (app === 'account') {
      if (subTab === 'library' || subTab === 'preferences') setAccountTab(subTab);
    }
  }, []);

  const handleLogout = async () => {
    try {
      await api('/api/auth/logout', { method: 'POST', body: '{}' });
    } catch {}
    setProfile(null);
    setAccount(null);
    setHistory([]);
    setLibrary(null);
    setDeck([]);
    toast.info('Đã đăng xuất khỏi tài khoản.');
  };

  const toaster = (
    <Toaster theme="dark" position="bottom-right" closeButton toastOptions={{ className: 'animatch-sonner-toast' }} />
  );
  if (!authChecked) {
    return (
      <MotionConfig reducedMotion="user">
        <GlobalApiProgressBar />
        <div className="auth-gate-screen">
          <div className="auth-gate-loading">
            <Logo app="musubi" />
            <p className="muted">Đang kiểm tra phiên đăng nhập…</p>
          </div>
        </div>
        {toaster}
      </MotionConfig>
    );
  }
  if (!profile)
    return (
      <LanguageProvider language={language}>
      <MotionConfig reducedMotion="user">
        <GlobalApiProgressBar />
        <div className="auth-gate-screen">
          <header className="auth-gate-header">
            <Logo app="musubi" />
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span className="mono muted" style={{ fontSize: 11, letterSpacing: '0.12em' }}>
                ANIMATCH · YOMIMATCH · OTOMATCH · PLAYMATCH · TABIMATCH
              </span>
              <label className="topbar-theme-picker" title={tr(language, 'topbar.langTitle')}>
                <Globe size={13} strokeWidth={1.6} />
                <select
                  aria-label={tr(language, 'topbar.langTitle')}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as DisplayLanguage)}
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </header>
          <div className="auth-gate-grid">
            <div className="auth-gate-copy">
              <span className="auth-eyebrow">{tr(language, 'auth.badge')}</span>
              <h1>
                {tr(language, 'auth.headline')} <em>{tr(language, 'auth.headlineEm')}</em>
              </h1>
              <p>{tr(language, 'auth.sub')}</p>
              <div className="auth-gate-pills">
                <span>HttpOnly Session Cookie</span>
                <span>Google Sign-In</span>
                <span>5-Domain Library &amp; Playlists</span>
              </div>
            </div>
            <AuthModal
              apiFetch={api}
              initialMode="login"
              embedded
              onSuccess={(acc) => {
                setAccount(acc);
                void refresh(true);
              }}
            />
          </div>
        </div>
        {toaster}
      </MotionConfig>
      </LanguageProvider>
    );
  if (!onboardingCompleted)
    return (
      <MotionConfig reducedMotion="user">
        <GlobalApiProgressBar />
        <Intro
          options={options}
          defaultName={profile.displayName}
          onCreate={completeOnboarding}
          onLogout={() => void handleLogout()}
          busy={busy}
        />
        {toaster}
      </MotionConfig>
    );

  const visibleGenres = profile.nsfwEnabled
    ? [...new Set([...options.genres, ...(options.nsfwGenres ?? [])])].sort()
    : options.genres;
  const visibleThemes = profile.nsfwEnabled
    ? [...new Set([...options.themes, ...(options.nsfwThemes ?? [])])].sort((a, b) => a.localeCompare(b))
    : options.themes;
  const popularSubGenres = (options.popularThemes ?? []).filter((t) => !visibleGenres.includes(t)).slice(0, 20);
  const counts = profile.nsfwEnabled ? options.nsfwTagCounts ?? options.tagCounts ?? {} : options.tagCounts ?? {};
  const popularDiscoverThemes = profile.nsfwEnabled
    ? [...(options.popularNsfwThemes ?? []).slice(0, 10), ...(options.popularThemes ?? []).slice(0, 6)]
        .filter((v, i, a) => a.indexOf(v) === i)
        .slice(0, 12)
    : (options.popularThemes ?? options.themes).slice(0, 12);
  const visibleTypes = profile.nsfwEnabled
    ? options.nsfwTypes?.length
      ? options.nsfwTypes
      : ['TV', 'Movie', 'OVA', 'ONA', 'Special', 'TV Short']
    : options.types?.length
    ? options.types
    : ['TV', 'Movie'];
  const maxYear = Math.min(new Date().getFullYear() + 1, options.years?.max ?? new Date().getFullYear());
  const recentYears = Array.from({ length: 7 }, (_, i) => maxYear - i).filter((y) => y >= 2018);
  const hasActiveFilters = Boolean(
    search.trim() || genreFilter || themeFilter || demographicFilter || typeFilter || yearFilter || sortFilter !== 'default'
  );
  const clearDiscoverFilters = () => {
    setSearch('');
    setGenreFilter('');
    setThemeFilter('');
    setDemographicFilter('');
    setTypeFilter('');
    setYearFilter('');
    setSortFilter('default');
    setCatalogPage(1);
  };
  const totalPages = Math.max(1, Math.ceil(catalogTotal / DISCOVER_LIMIT));
  const heroFeatured = deck.length >= 3 ? deck.slice(0, 3).map((d) => d.anime) : catalog.slice(0, 3);

  const expandedAnime =
    expanded !== null
      ? [
          ...catalog,
          ...deck.map((x) => x.anime),
          ...(library?.liked || []),
          ...(library?.passed || []),
          ...(library?.watched || []),
          ...(library?.watchlist || []),
        ].find((x) => x.id === expanded)
      : null;

  const appSuite: [Exclude<AppId, 'account'>, React.ReactNode, string][] = [
    ['animatch', <Tv size={15} strokeWidth={1.5} />, 'AniMatch'],
    ['yomi', <BookOpen size={15} strokeWidth={1.5} />, 'YomiMatch'],
    ['oto', <Music size={15} strokeWidth={1.5} />, 'OtoMatch'],
    ['play', <Gamepad2 size={15} strokeWidth={1.5} />, 'PlayMatch'],
    ['tabi', <MapPin size={15} strokeWidth={1.5} />, 'TabiMatch'],
  ];

  const handleSwitchApp = (appId: Exclude<AppId, 'account'>) => {
    if (appId !== 'animatch' && !hasLikedAnime) {
      toast.info('Hãy bấm Like ít nhất 1 bộ Anime ở Swipe Mode để tạo Anime DNA và mở khóa 4 thế giới Project Musubi!');
      setActiveApp('animatch');
      setTab('swipe');
      return;
    }
    setActiveApp(appId);
  };

  const currentSidebarNav: Array<{ key: string; icon: React.ReactNode; label: string; active: boolean; onSelect: () => void }> =
    activeApp === 'animatch'
      ? [
          { key: 'discover', icon: <Compass size={16} strokeWidth={1.5} />, label: tr(language, 'nav.discover'), active: tab === 'discover', onSelect: () => setTab('discover') },
          { key: 'swipe', icon: <Flame size={16} strokeWidth={1.5} />, label: tr(language, 'nav.swipe'), active: tab === 'swipe', onSelect: () => setTab('swipe') },
          { key: 'benchmark', icon: <ChartColumn size={16} strokeWidth={1.5} />, label: tr(language, 'nav.benchmark'), active: tab === 'benchmark', onSelect: () => setTab('benchmark') },
        ]
      : activeApp === 'account'
      ? [
          { key: 'library', icon: <BookMarked size={16} strokeWidth={1.5} />, label: tr(language, 'nav.library'), active: accountTab === 'library', onSelect: () => setAccountTab('library') },
          { key: 'preferences', icon: <Settings2 size={16} strokeWidth={1.5} />, label: tr(language, 'nav.preferences'), active: accountTab === 'preferences', onSelect: () => setAccountTab('preferences') },
        ]
      : activeApp === 'yomi'
      ? [
          { key: 'swipe', icon: <Flame size={16} strokeWidth={1.5} />, label: tr(language, 'nav.yomi.swipe'), active: yomiTab === 'swipe', onSelect: () => setYomiTab('swipe') },
          { key: 'catalog', icon: <LayoutGrid size={16} strokeWidth={1.5} />, label: tr(language, 'nav.yomi.catalog'), active: yomiTab === 'catalog', onSelect: () => setYomiTab('catalog') },
        ]
      : activeApp === 'oto'
      ? [
          { key: 'orbit', icon: <Music size={16} strokeWidth={1.5} />, label: tr(language, 'nav.oto.orbit'), active: otoTab === 'orbit', onSelect: () => setOtoTab('orbit') },
          { key: 'catalog', icon: <LayoutGrid size={16} strokeWidth={1.5} />, label: tr(language, 'nav.oto.catalog'), active: otoTab === 'catalog', onSelect: () => setOtoTab('catalog') },
        ]
      : activeApp === 'play'
      ? [
          { key: 'discover', icon: <SlidersHorizontal size={16} strokeWidth={1.5} />, label: tr(language, 'nav.play.discover'), active: playTab === 'discover', onSelect: () => setPlayTab('discover') },
          { key: 'shelves', icon: <Layers size={16} strokeWidth={1.5} />, label: tr(language, 'nav.play.shelves'), active: playTab === 'shelves', onSelect: () => setPlayTab('shelves') },
        ]
      : [
          { key: 'streetview', icon: <Eye size={16} strokeWidth={1.5} />, label: tr(language, 'nav.tabi.streetview'), active: tabiTab === 'streetview', onSelect: () => setTabiTab('streetview') },
          { key: 'map', icon: <MapPin size={16} strokeWidth={1.5} />, label: tr(language, 'nav.tabi.map'), active: tabiTab === 'map', onSelect: () => setTabiTab('map') },
        ];

  const handleSelectHome = () => {
    if (activeApp === 'animatch') setTab('discover');
    else if (activeApp === 'account') setAccountTab('library');
    else if (activeApp === 'yomi') setYomiTab('swipe');
    else if (activeApp === 'oto') setOtoTab('orbit');
    else if (activeApp === 'play') setPlayTab('discover');
    else setTabiTab('streetview');
  };

  const showOneTimeChangelog = Boolean(
    profile &&
      onboardingCompleted &&
      tutorialCompleted &&
      !replayTutorial &&
      lastSeenChangelogVersion !== LATEST_CHANGELOG_VERSION &&
      !changelogModalDismissed
  );

  return (
    <LanguageProvider language={language}>
    <MotionConfig reducedMotion="user">
      <GlobalApiProgressBar />
      <div className="layout">
        <aside className={'sidebar' + (sidebarCollapsed ? ' is-collapsed' : '')}>
          <div className="sidebar-head-row">
            <Logo app={activeApp} onSelectHome={handleSelectHome} />
            <button
              type="button"
              className="sidebar-collapse-btn"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              title={sidebarCollapsed ? tr(language, 'sidebar.expand') : tr(language, 'sidebar.collapse')}
              aria-label={sidebarCollapsed ? tr(language, 'sidebar.expand') : tr(language, 'sidebar.collapse')}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={15} strokeWidth={1.6} /> : <PanelLeftClose size={15} strokeWidth={1.6} />}
            </button>
          </div>

          {currentSidebarNav.length > 0 && (
            <div className="sidebar-subnav-block" data-tour="subnav-group">
              <div className="sidebar-section-label">{APP_META[activeApp].name.toUpperCase()}</div>
              <nav aria-label={`Menu ${APP_META[activeApp].name}`}>
                {currentSidebarNav.map((item) => (
                  <button
                    key={`${activeApp}-${item.key}`}
                    type="button"
                    data-tour={`subnav-${activeApp}-${item.key}`}
                    aria-label={item.label}
                    title={item.label}
                    className={'nav-button ' + (item.active ? 'active' : '')}
                    onClick={item.onSelect}
                  >
                    <div className="nav-content">
                      {item.icon}
                      <span className="nav-label-text">{item.label}</span>
                    </div>
                    {item.active && (
                      <motion.div
                        layoutId="sidebar-nav-indicator"
                        className="nav-indicator"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      />
                    )}
                  </button>
                ))}
              </nav>
            </div>
          )}

          <div className="sidebar-apps-block" data-tour="musubi-suite">
            <div className="sidebar-section-label">{tr(language, 'suite.label')}</div>
            {!hasLikedAnime && (
              <button
                type="button"
                className="sidebar-unlock-cue"
                onClick={() => {
                  setActiveApp('animatch');
                  setTab('swipe');
                }}
              >
                <div className="sidebar-unlock-top">
                  <Sparkles size={11} strokeWidth={1.7} />
                  <span>0/1 Like · Mở khóa 4 thế giới</span>
                </div>
                <div className="sidebar-unlock-bar">
                  <span style={{ width: '12%' }} />
                </div>
              </button>
            )}
            <div className="sidebar-app-switcher" role="tablist" aria-label="Chuyển đổi phân hệ">
              {appSuite.map(([appId, icon, label]) => {
                const isLocked = appId !== 'animatch' && !hasLikedAnime;
                return (
                  <button
                    key={appId}
                    type="button"
                    role="tab"
                    aria-selected={activeApp === appId}
                    aria-label={isLocked ? `${label} (Cần Like 1 Anime để mở khóa)` : label}
                    title={isLocked ? `${label} — Like ít nhất 1 Anime trong AniMatch để mở khóa` : label}
                    className={'nav-button app-switch-btn ' + (activeApp === appId ? 'active ' : '') + (isLocked ? 'is-locked' : '')}
                    onClick={() => handleSwitchApp(appId)}
                  >
                    <div className="nav-content">
                      {icon}
                      <span className="nav-label-text">{label}</span>
                    </div>
                    {isLocked && <Lock size={11} strokeWidth={1.6} className="app-lock-icon" />}
                    {activeApp === appId && (
                      <motion.div
                        layoutId="sidebar-app-indicator"
                        className="nav-indicator nav-indicator-musubi"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sidebar-bottom">
            <div className="sidebar-stats">
              <div>
                <b>{history.length}</b>
                <span>{tr(language, 'sidebar.swipes')}</span>
              </div>
              <div>
                <b>{library?.liked?.length ?? 0}</b>
                <span>{tr(language, 'sidebar.liked')}</span>
              </div>
              <div>
                <b>{library?.watchlist?.length ?? 0}</b>
                <span>{tr(language, 'sidebar.saved')}</span>
              </div>
            </div>
            <button
              data-tour="account-profile"
              className={'profile-button ' + (activeApp === 'account' ? 'active' : '')}
              onClick={() => {
                setActiveApp('account');
                setAccountTab('library');
              }}
            >
              {account?.avatarUrl ? (
                <img src={account.avatarUrl} alt="" className="avatar avatar-img" referrerPolicy="no-referrer" />
              ) : (
                <div className="avatar" style={account?.bannerColor ? { borderColor: account.bannerColor } : undefined}>
                  {profile.displayName.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <b>{profile.displayName}</b>
                <small>{tr(language, 'sidebar.accountProfile')}</small>
              </div>
              <ChevronRight size={15} strokeWidth={1.5} />
            </button>
          </div>
        </aside>

        <main>
          <div className="topbar">
            <div className="breadcrumb">
              {APP_META[activeApp].name.toUpperCase()} <span>/</span> {activeSubKey.toUpperCase()}
            </div>
            <div className="topbar-right" data-tour="topbar-tools">
              <span className="topbar-mode">{modeLabel(profile.mode)}</span>
              <button
                type="button"
                data-tour="topbar-help"
                className="quiet topbar-tour-btn"
                onClick={() => setReplayTutorial(true)}
                title={tr(language, 'topbar.helpTitle')}
              >
                <HelpCircle size={13} strokeWidth={1.6} /> {tr(language, 'topbar.help')}
              </button>
              <label className="topbar-theme-picker" data-tour="topbar-theme" title={tr(language, 'topbar.themeTitle')}>
                <Palette size={13} strokeWidth={1.6} />
                <select
                  aria-label={tr(language, 'topbar.themeTitle')}
                  value={theme}
                  onChange={(e) => void applyTheme(e.target.value as ThemeId)}
                >
                  {THEME_OPTIONS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              {account ? (
                <button
                  type="button"
                  className="topbar-account-btn"
                  onClick={() => {
                    setActiveApp('account');
                    setAccountTab('library');
                  }}
                  title="Mở Account Profile (My Library & Preferences)"
                >
                  {account.avatarUrl ? (
                    <img src={account.avatarUrl} alt="" className="topbar-account-avatar" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="topbar-account-dot" style={{ background: account.bannerColor || '#4ade80' }} />
                  )}
                  <span className="topbar-account-email">{profile.displayName}</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="quiet topbar-login-btn"
                  onClick={() => setAuthModalMode('login')}
                  title={tr(language, 'topbar.login')}
                >
                  <LogIn size={13} strokeWidth={1.5} /> {tr(language, 'topbar.login')}
                </button>
              )}
              <label className="topbar-theme-picker topbar-lang-picker" title={tr(language, 'topbar.langTitle')}>
                <Globe size={13} strokeWidth={1.6} />
                <select
                  aria-label={tr(language, 'topbar.langTitle')}
                  value={language}
                  onChange={(e) => void applyLanguage(e.target.value as DisplayLanguage)}
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="page" data-tour="main-stage">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeApp === 'animatch' ? 'animatch-' + tab : activeApp === 'account' ? 'account-' + accountTab : 'app-' + activeApp}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
              >
                {activeApp === 'account' && accountTab === 'library' && (
                  <UnifiedLibraryHub
                    apiFetch={api}
                    onInspectAnime={(id) => setExpanded(id)}
                    onAnimeTransition={libraryTransition}
                    onRemoveWatchlist={removeBookmark}
                    onOpenDomainApp={(dom: LibraryDomain) => {
                      if (dom === 'anime') {
                        setActiveApp('animatch');
                        setTab('swipe');
                      } else {
                        handleSwitchApp(dom);
                      }
                    }}
                    busy={busy}
                  />
                )}

                {activeApp === 'account' && accountTab === 'preferences' && (
                  <ProfileEditor
                    profile={profile}
                    account={account}
                    theme={theme}
                    onSelectTheme={applyTheme}
                    language={language}
                    onSelectLanguage={applyLanguage}
                    apiFetch={api}
                    options={options}
                    save={saveProfile}
                    onAccountUpdated={(nextAcc, nextDisplayName) => {
                      setAccount(nextAcc);
                      if (nextDisplayName) setProfile((prev) => (prev ? { ...prev, displayName: nextDisplayName } : prev));
                    }}
                    onReplayTutorial={() => setReplayTutorial(true)}
                    onNewProfile={handleNewProfile}
                    logout={handleLogout}
                    busy={busy}
                  />
                )}
                {activeApp === 'yomi' && (
                  <YomiExperience apiFetch={api} activeTab={yomiTab} onTabChange={setYomiTab} />
                )}

                {activeApp === 'oto' && (
                  <OtoMatchOrbit apiFetch={api} activeTab={otoTab} onTabChange={setOtoTab} />
                )}

                {activeApp === 'play' && (
                  <PlayMatchExperience apiFetch={api} activeTab={playTab} onTabChange={setPlayTab} />
                )}

                {activeApp === 'tabi' && (
                  <TabiMatchView apiFetch={api} activeTab={tabiTab} onTabChange={setTabiTab} />
                )}

                {activeApp === 'animatch' && tab === 'discover' && (
                  <>
                    <DiscoverHero
                      featured={heroFeatured}
                      totalAnime={(options.totalCount ?? 0) + (profile.nsfwEnabled ? options.nsfwCount ?? 0 : 0)}
                      totalGenresCount={visibleGenres.length + popularSubGenres.length}
                      onStartSwipe={() => setTab('swipe')}
                      onInspect={(id) => setExpanded(id)}
                    />
                    <div className="section-head">
                      <h2>{tr(language, 'discover.browse')}</h2>
                      <span className="section-count">
                        {catalogTotal.toLocaleString()} RESULTS{totalPages > 1 ? ` · PAGE ${catalogPage}/${totalPages}` : ''}
                      </span>
                    </div>
                    <div className="discover-filters" data-tour="discover-filters">
                      <div className="filters-top">
                        <label className="filter-search">
                          <Search size={15} strokeWidth={1.5} />
                          <input placeholder={tr(language, 'discover.searchPlaceholder')} value={search} onChange={(e) => setSearch(e.target.value)} />
                        </label>
                        <label className="filter-select filter-select-genre">
                          <select aria-label="Filter by genre" value={genreFilter} onChange={(e) => setGenreFilter(e.target.value)}>
                            <option value="">{tr(language, 'discover.allGenres')} ({visibleGenres.length + popularSubGenres.length})</option>
                            <optgroup label="Core Genres">
                              {visibleGenres.map((g) => (
                                <option key={'g:' + g} value={g}>
                                  {g}
                                  {counts[g] ? ` (${counts[g]})` : ''}
                                </option>
                              ))}
                            </optgroup>
                            {popularSubGenres.length > 0 && (
                              <optgroup label="Popular Sub-Genres">
                                {popularSubGenres.map((t) => (
                                  <option key={'sg:' + t} value={t}>
                                    {t}
                                    {counts[t] ? ` (${counts[t]})` : ''}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                          </select>
                        </label>
                        <label className="filter-select compact">
                          <SlidersHorizontal size={14} strokeWidth={1.5} />
                          <select aria-label="Sort order" value={sortFilter} onChange={(e) => setSortFilter(e.target.value as SortOption)}>
                            <option value="default">{tr(language, 'discover.sortDefault')}</option>
                            <option value="score">{tr(language, 'discover.sortScore')}</option>
                            <option value="popular">{tr(language, 'discover.sortPopular')}</option>
                            <option value="newest">{tr(language, 'discover.sortNewest')}</option>
                            <option value="title">{tr(language, 'discover.sortTitle')}</option>
                          </select>
                        </label>
                        {(() => {
                          const advCount = [themeFilter, demographicFilter, typeFilter, yearFilter].filter(Boolean).length;
                          const isAdvOpen = showAdvancedFilters || advCount > 0;
                          return (
                            <button
                              type="button"
                              className={'quiet filters-adv-btn ' + (isAdvOpen ? 'active' : '')}
                              aria-expanded={isAdvOpen}
                              onClick={() => setShowAdvancedFilters((v) => !v)}
                            >
                              {isAdvOpen ? <ChevronUp size={14} strokeWidth={1.6} /> : <ChevronDown size={14} strokeWidth={1.6} />}
                              <span>Lọc nâng cao</span>
                              {advCount > 0 && <em className="filters-adv-badge">{advCount}</em>}
                            </button>
                          );
                        })()}
                        {hasActiveFilters && (
                          <button type="button" className="quiet clear-filters" onClick={clearDiscoverFilters}>
                            <X size={14} strokeWidth={1.5} /> {tr(language, 'discover.reset')}
                          </button>
                        )}
                      </div>
                      {(showAdvancedFilters || Boolean(themeFilter || demographicFilter || typeFilter || yearFilter)) && (
                        <div className="filters-grid filters-grid-adv">
                          <label className="filter-select">
                            <select aria-label="Filter by theme" value={themeFilter} onChange={(e) => setThemeFilter(e.target.value)}>
                              <option value="">{tr(language, 'discover.allThemes')} ({visibleThemes.length})</option>
                              {(options.popularThemes?.length ?? 0) > 0 && (
                                <optgroup label="Popular Themes">
                                  {(options.popularThemes ?? []).slice(0, 24).map((t) => (
                                    <option key={'pop:' + t} value={t}>
                                      {t}
                                      {counts[t] ? ` (${counts[t]})` : ''}
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                              {profile.nsfwEnabled && (options.popularNsfwThemes?.length ?? 0) > 0 && (
                                <optgroup label="18+ Popular Themes">
                                  {(options.popularNsfwThemes ?? []).slice(0, 24).map((t) => (
                                    <option key={'npop:' + t} value={t}>
                                      {t}
                                      {counts[t] ? ` (${counts[t]})` : ''}
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                              <optgroup label="All Themes (A–Z)">
                                {visibleThemes.map((t) => (
                                  <option key={'all:' + t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </optgroup>
                            </select>
                          </label>
                          <label className="filter-select">
                            <select aria-label="Filter by demographic" value={demographicFilter} onChange={(e) => setDemographicFilter(e.target.value)}>
                              <option value="">All demographics</option>
                              {options.demographics.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="filter-select">
                            <select aria-label="Filter by type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                              <option value="">All types</option>
                              {visibleTypes.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="filter-select">
                            <select aria-label="Filter by year" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
                              <option value="">All years</option>
                              <optgroup label="By Decade">
                                <option value="2020s">2020s (2020–2029)</option>
                                <option value="2010s">2010s (2010–2019)</option>
                                <option value="2000s">2000s (2000–2009)</option>
                                <option value="1990s">1990s (1990–1999)</option>
                                <option value="classic">Classic (&lt;1990)</option>
                              </optgroup>
                              <optgroup label="Recent Years">
                                {recentYears.map((y) => (
                                  <option key={y} value={String(y)}>
                                    {y}
                                  </option>
                                ))}
                              </optgroup>
                            </select>
                          </label>
                        </div>
                      )}
                      {popularDiscoverThemes.length > 0 && (
                        <div className="quick-themes">
                          <span className="quick-themes-label">{profile.nsfwEnabled ? '18+ / THEMES:' : 'SUB-GENRES:'}</span>
                          {(showAllQuickThemes ? popularDiscoverThemes : popularDiscoverThemes.slice(0, 6)).map((t) => (
                            <button
                              key={t}
                              type="button"
                              className={'chip mini ' + (themeFilter === t ? 'picked' : '')}
                              onClick={() => setThemeFilter((cur) => (cur === t ? '' : t))}
                            >
                              {t}
                            </button>
                          ))}
                          {popularDiscoverThemes.length > 6 && (
                            <button
                              type="button"
                              className="chip mini quick-themes-more"
                              onClick={() => setShowAllQuickThemes((v) => !v)}
                            >
                              {showAllQuickThemes ? 'Thu gọn' : `+${popularDiscoverThemes.length - 6} thêm`}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    {catalogLoading ? (
                      <div className="anime-grid" aria-busy="true" aria-label="Đang tải danh sách anime">
                        {Array.from({ length: 12 }).map((_, idx) => (
                          <div className="anime-skeleton-tile" key={idx}>
                            <div className="anime-skeleton-poster" />
                            <div className="anime-skeleton-line" />
                            <div className="anime-skeleton-line short" />
                          </div>
                        ))}
                      </div>
                    ) : catalog.length > 0 ? (
                      <div className="anime-grid">
                        {catalog.map((a) => (
                          <button className="anime-tile" key={a.id} onClick={() => setExpanded(a.id)}>
                            <Poster anime={a} />
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="empty">Không tìm thấy anime phù hợp với bộ lọc hiện tại.</div>
                    )}
                    {totalPages > 1 && (
                      <div className="pagination-bar">
                        <button type="button" className="quiet" disabled={catalogPage <= 1} onClick={() => setCatalogPage((p) => Math.max(1, p - 1))}>
                          <ChevronLeft size={14} strokeWidth={1.5} /> Prev
                        </button>
                        <span className="muted">
                          Trang {catalogPage} / {totalPages} ({catalogTotal.toLocaleString()} anime)
                        </span>
                        <button
                          type="button"
                          className="quiet"
                          disabled={catalogPage >= totalPages}
                          onClick={() => setCatalogPage((p) => Math.min(totalPages, p + 1))}
                        >
                          Next <ChevronRight size={14} strokeWidth={1.5} />
                        </button>
                      </div>
                    )}
                  </>
                )}

                {activeApp === 'animatch' && tab === 'swipe' && (
                  <SwipeExperience
                    deck={deck}
                    vibe={vibe}
                    pivot={pivot}
                    busy={busy}
                    onAction={act}
                    onUndo={undo}
                    onBookmark={bookmark}
                    historyCount={history.length}
                    renderFranchise={(id) => <FranchiseNotice animeId={id} onChanged={() => void refresh()} />}
                  />
                )}

                {activeApp === 'animatch' && tab === 'benchmark' && (
                  <>
                    <h1>Benchmark Suite.</h1>
                    <p className="muted">Benchmark chuyên sâu chạy độc lập bằng Node.js, không ảnh hưởng tới profile của bạn.</p>
                    <div className="benchmark-grid">
                      {[
                        ['Eye-Candy First', 'Ưu tiên thẩm mỹ, phong cách hình ảnh và đặc trưng thị giác.'],
                        ['Content First', 'Ưu tiên thể loại, mô típ và chiều sâu nội dung.'],
                        ['Lapsed User', 'Giả lập người dùng quay lại khám phá sau thời gian dài.'],
                      ].map(([a, b]) => (
                        <div className="benchmark-box" key={a}>
                          <h2>{a}</h2>
                          <p>{b}</p>
                        </div>
                      ))}
                    </div>
                    <div className="why">
                      <b>Chạy bằng CLI</b>
                      <pre>npm run benchmark</pre>
                      <p>
                        Kết quả nhật ký tuần tự được xuất dạng CSV trong thư mục benchmarks/results. Đây là phản hồi synthetic, không phải hành vi người dùng thật.
                      </p>
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        <AnimatePresence>
          {expandedAnime && (
            <AnimeDetailScreen
              key={expandedAnime.id}
              anime={expandedAnime}
              explanation={deck.find((x) => x.anime.id === expandedAnime.id)?.explanation}
              onClose={() => setExpanded(null)}
              onBookmark={() => void bookmark(expandedAnime.id)}
              franchise={<FranchiseNotice animeId={expandedAnime.id} onChanged={() => void refresh()} />}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {authModalMode && (
            <AuthModal
              apiFetch={api}
              initialMode={authModalMode}
              hasAnonProgress={history.length > 0}
              onClose={() => setAuthModalMode(null)}
              onSuccess={(acc) => {
                setAccount(acc);
                setAuthModalMode(null);
                void refresh();
              }}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {(!tutorialCompleted || replayTutorial) && (
            <TutorialWalkthrough
              key={replayTutorial ? `replay-${activeApp}` : 'onboarding-tour'}
              activeApp={replayTutorial ? activeApp : 'animatch'}
              activeSubTab={activeSubKey}
              hasLikedAnime={hasLikedAnime}
              likedCount={likedCount}
              replayMode={replayTutorial}
              onPrepareSubTab={handlePrepareTourSubTab}
              onComplete={(goToSwipe) => void completeTutorial(goToSwipe)}
              onCloseReplay={() => setReplayTutorial(false)}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {showOneTimeChangelog && <ChangelogModal lang={language} onClose={dismissOneTimeChangelog} />}
        </AnimatePresence>
        {toaster}
      </div>
    </MotionConfig>
    </LanguageProvider>
  );
}

const BANNER_SWATCHES = ['#d94c3a', '#c9a962', '#5b8def', '#4ade80', '#b37feb', '#f472b6'];

function ProfileEditor({
  profile,
  account,
  theme,
  onSelectTheme,
  language,
  onSelectLanguage,
  apiFetch,
  options,
  save,
  onAccountUpdated,
  onReplayTutorial,
  onNewProfile,
  logout,
  busy,
}: {
  profile: Profile;
  account: AccountInfo | null;
  theme: ThemeId;
  onSelectTheme: (t: ThemeId) => Promise<void>;
  language: DisplayLanguage;
  onSelectLanguage: (l: DisplayLanguage) => Promise<void>;
  apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T>;
  options: OptionsData;
  save: (p: Profile) => void;
  onAccountUpdated: (acc: AccountInfo, displayName?: string) => void;
  onReplayTutorial: () => void;
  onNewProfile: () => Promise<void>;
  logout: () => void;
  busy: boolean;
}) {
  const [name, setName] = useState(profile.displayName);
  const [bio, setBio] = useState(account?.bio ?? '');
  const [avatarUrl, setAvatarUrl] = useState(account?.avatarUrl ?? '');
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [bannerColor, setBannerColor] = useState(account?.bannerColor ?? '#d94c3a');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [accBusy, setAccBusy] = useState(false);
  const [newProfileOpen, setNewProfileOpen] = useState(false);
  const [newProfileConfirmed, setNewProfileConfirmed] = useState(false);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarUploading(true);
    try {
      const dataUrl = await compressAvatarFile(file);
      setAvatarUrl(dataUrl);
      const res = await apiFetch<{ account: AccountInfo; displayName: string }>('/api/account', {
        method: 'PUT',
        body: JSON.stringify({ avatarUrl: dataUrl }),
      });
      onAccountUpdated(res.account, res.displayName);
      toast.success('Đã tải ảnh đại diện từ máy lên tài khoản!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setAvatarUploading(false);
    }
  };

  const [g, setG] = useState(profile.genres);
  const [themes, setThemes] = useState(profile.themes);
  const [excludedGenres, setExcludedGenres] = useState(profile.excludedGenres || []);
  const [excludedThemes, setExcludedThemes] = useState(profile.excludedThemes || []);
  const [excludeOpen, setExcludeOpen] = useState(
    (profile.excludedGenres?.length ?? 0) + (profile.excludedThemes?.length ?? 0) > 0
  );
  const [demographics, setDemographics] = useState(profile.demographics || []);
  const [mode, setMode] = useState<DiscoveryMode>(profile.mode);
  const [length, setLength] = useState(profile.lengthPreference ?? 'all');
  const [nsfw, setNsfw] = useState(Boolean(profile.nsfwEnabled));
  const [demoSort, setDemoSort] = useState<TagSortMode>('count');
  const demoTooltip = useTagTooltip();
  const nsfwThemeSet = useMemo(() => new Set(options.nsfwThemes ?? []), [options.nsfwThemes]);
  const demoCounts = options.demographicCounts ?? options.tagCounts ?? {};
  const sortedDemographics = useMemo(
    () => sortTags(options.demographics, demoSort, demoCounts),
    [options.demographics, demoSort, demoCounts]
  );

  useEffect(() => {
    setNsfw(Boolean(profile.nsfwEnabled));
    setG(profile.genres);
    setThemes(profile.themes);
    setExcludedGenres(profile.excludedGenres || []);
    setExcludedThemes(profile.excludedThemes || []);
    setDemographics(profile.demographics || []);
    setName(profile.displayName);
  }, [profile.nsfwEnabled, profile.genres, profile.themes, profile.excludedGenres, profile.excludedThemes, profile.demographics, profile.displayName]);

  useEffect(() => {
    setBio(account?.bio ?? '');
    setAvatarUrl(account?.avatarUrl ?? '');
    setBannerColor(account?.bannerColor ?? '#d94c3a');
  }, [account?.bio, account?.avatarUrl, account?.bannerColor]);

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccBusy(true);
    try {
      const payload: Record<string, string> = {
        displayName: name.trim() || profile.displayName,
        bio: bio.trim(),
        avatarUrl: avatarUrl.trim(),
        bannerColor,
      };
      if (newPassword) {
        payload.newPassword = newPassword;
        if (currentPassword) payload.currentPassword = currentPassword;
      }
      const res = await apiFetch<{ account: AccountInfo; displayName: string }>('/api/account', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      onAccountUpdated(res.account, res.displayName);
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Đã cập nhật hồ sơ tài khoản!');
    } catch (err) {
      toast.error(String(err));
    } finally {
      setAccBusy(false);
    }
  };

  const tog = (items: string[], set: (v: string[]) => void, s: string) =>
    set(items.includes(s) ? items.filter((x) => x !== s) : [...items, s]);

  const onSwitchNsfw = () => {
    const next = !nsfw;
    if (next && !confirm('Cảnh báo nội dung 18+: Xác nhận bạn đủ 18 tuổi để bật NSFW Mode?')) return;
    setNsfw(next);
    if (!next) {
      setG((old) => old.filter((x) => !isNsfwTag(x)));
      setThemes((old) => old.filter((x) => !isNsfwTag(x) && !nsfwThemeSet.has(x)));
    }
  };

  return (
    <div className="preferences">
      <h1>{tr(language, 'prefs.title')}</h1>
      <p>{tr(language, 'prefs.subtitle')}</p>

      {account && (
        <form className="account-profile-card" data-tour="account-avatar-upload" onSubmit={handleSaveAccount}>
          <div className="account-banner" style={{ borderColor: bannerColor, background: `linear-gradient(120deg, ${bannerColor}24, transparent 70%)` }}>
            {avatarUrl ? (
              <img src={avatarUrl} alt={name} className="account-avatar-lg" referrerPolicy="no-referrer" />
            ) : (
              <div className="account-avatar-lg account-avatar-fallback" style={{ borderColor: bannerColor }}>
                {(name || account.email).slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong>{name || 'Anime Explorer'}</strong>
                <span className={'auth-provider-pill ' + (account.authProvider === 'google' ? 'google' : 'web')}>
                  {account.authProvider === 'google' ? 'GOOGLE ACCOUNT' : 'WEB ACCOUNT'}
                </span>
              </div>
              <div className="mono muted" style={{ fontSize: 12 }}>
                {account.email}
              </div>
              {bio && <p className="account-bio-preview">{bio}</p>}
            </div>
          </div>

          <div className="account-grid">
            <label className="field">
              Tên hiển thị
              <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
            </label>
            <div className="field">
              <span>Ảnh đại diện (Tải từ máy hoặc dán URL)</span>
              <div className="avatar-upload-row">
                <input
                  ref={avatarFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  style={{ display: 'none' }}
                  onChange={(e) => void handleAvatarFileChange(e)}
                />
                <button
                  type="button"
                  className="quiet"
                  disabled={avatarUploading}
                  onClick={() => avatarFileInputRef.current?.click()}
                >
                  <Upload size={13} strokeWidth={1.6} /> {avatarUploading ? 'Đang nén ảnh…' : 'Tải ảnh từ máy'}
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => setAvatarUrl('')}
                    title="Gỡ ảnh đại diện"
                  >
                    <X size={13} strokeWidth={1.6} /> Gỡ ảnh
                  </button>
                )}
              </div>
              {!avatarUrl.startsWith('data:image/') && (
                <input
                  value={avatarUrl}
                  maxLength={500}
                  placeholder="Hoặc dán link ảnh https://..."
                  onChange={(e) => setAvatarUrl(e.target.value)}
                />
              )}
            </div>
          </div>

          <div className="theme-selector-section">
            <span className="muted" style={{ fontSize: 12 }}>
              <Palette size={13} strokeWidth={1.6} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Giao diện Theme (đồng bộ theo tài khoản):
            </span>
            <div className="theme-card-grid">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={'theme-card ' + (theme === t.id ? 'active' : '')}
                  onClick={() => void onSelectTheme(t.id)}
                >
                  <div className="theme-swatches">
                    {t.swatches.map((hex) => (
                      <span key={hex} style={{ background: hex }} />
                    ))}
                  </div>
                  <strong>{t.label}</strong>
                  <small>{t.desc}</small>
                </button>
              ))}
            </div>
          </div>

          <label className="field">
            Giới thiệu ngắn (Bio)
            <textarea
              rows={2}
              maxLength={240}
              placeholder="Ví dụ: Mê cyberpunk 90s, City Pop đêm muộn và Visual Novel trinh thám…"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </label>

          <div className="account-color-row">
            <span className="muted" style={{ fontSize: 12 }}>
              Màu đại diện hồ sơ:
            </span>
            <div className="lib-color-row">
              {BANNER_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={c}
                  className={'lib-color-dot ' + (bannerColor === c ? 'picked' : '')}
                  style={{ background: c }}
                  onClick={() => setBannerColor(c)}
                />
              ))}
            </div>
          </div>

          <div className="account-grid">
            {account.hasPassword && (
              <label className="field">
                Mật khẩu hiện tại (nếu muốn đổi)
                <input
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </label>
            )}
            <label className="field">
              {account.hasPassword ? 'Mật khẩu mới (tối thiểu 6 ký tự)' : 'Tạo mật khẩu đăng nhập Email (tùy chọn)'}
              <input
                type="password"
                minLength={6}
                autoComplete="new-password"
                placeholder="Để trống nếu không đổi"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>
          </div>

          <div className="action-row" style={{ marginTop: 4 }}>
            <button type="submit" className="primary" disabled={accBusy}>
              {accBusy ? 'Đang lưu…' : 'Lưu hồ sơ tài khoản'} <Check size={14} strokeWidth={1.5} />
            </button>
          </div>
        </form>
      )}
      <div className="nsfw-panel">
        <div>
          <b>NSFW MODE (18+)</b>
          <p>
            Khi tắt, toàn bộ anime Hentai / Erotica / Ecchi và Themes 18+ bị ẩn. Khi bật, dữ liệu 18+ ({options.nsfwCount ?? 0} bộ) sẽ được mở khóa.
          </p>
        </div>
        <button type="button" className={'nsfw-toggle ' + (nsfw ? 'on' : '')} onClick={onSwitchNsfw} aria-pressed={nsfw}>
          <span className="nsfw-pill" />
          <span>{nsfw ? 'ĐANG BẬT' : 'ĐANG TẮT'}</span>
        </button>
      </div>

      <RichGenrePicker
        options={options}
        selectedGenres={g}
        selectedThemes={themes}
        onChangeGenres={setG}
        onChangeThemes={setThemes}
        nsfwEnabled={nsfw}
      />

      <div className="pref-section-card" data-tour="exclude-tags">
        <div className="pref-section-head">
          <div>
            <h3>EXCLUDE TAGS · LOẠI TRỪ KHÔNG MONG MUỐN ({excludedGenres.length + excludedThemes.length} ĐÃ CHẶN)</h3>
            <p className="muted" style={{ marginTop: 0, marginBottom: 0, fontSize: 12.5 }}>
              Các thể loại hoặc chủ đề được chọn sẽ bị <strong>loại hoàn toàn</strong> khỏi deck gợi ý Swipe Mode.
            </p>
          </div>
          <button
            type="button"
            className="quiet"
            aria-expanded={excludeOpen}
            onClick={() => setExcludeOpen((v) => !v)}
          >
            {excludeOpen ? <ChevronUp size={14} strokeWidth={1.6} /> : <ChevronDown size={14} strokeWidth={1.6} />}
            {excludeOpen ? 'Thu gọn' : 'Tùy chỉnh chặn tag'}
          </button>
        </div>
        {excludeOpen && (
          <div style={{ marginTop: 14 }}>
            <div className="chipset" style={{ marginBottom: 12 }}>
              {(nsfw ? [...new Set([...options.genres, ...(options.nsfwGenres ?? [])])].sort() : options.genres).map((x) => (
                <button
                  type="button"
                  className={'chip ' + (excludedGenres.includes(x) ? 'excluded' : '')}
                  key={`ex-g-${x}`}
                  onClick={() => tog(excludedGenres, setExcludedGenres, x)}
                >
                  {excludedGenres.includes(x) ? `✕ ${x}` : x}
                </button>
              ))}
            </div>
            <div className="chipset">
              {(nsfw ? [...new Set([...(options.popularThemes ?? options.themes), ...(options.popularNsfwThemes ?? [])])].slice(0, 32) : (options.popularThemes ?? options.themes).slice(0, 26)).map((x) => (
                <button
                  type="button"
                  className={'chip ' + (excludedThemes.includes(x) ? 'excluded' : '')}
                  key={`ex-t-${x}`}
                  onClick={() => tog(excludedThemes, setExcludedThemes, x)}
                >
                  {excludedThemes.includes(x) ? `✕ ${x}` : x}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="pref-section-card">
        <div className="pref-section-head">
          <h3>DEMOGRAPHICS · {demographics.length} SELECTED</h3>
          <SortSegmented value={demoSort} onChange={setDemoSort} label="Sắp xếp Demographics" />
        </div>
        <div className="chipset">
          {sortedDemographics.map((x) => {
            const cnt = demoCounts[x];
            return (
              <button
                type="button"
                className={'chip ' + (demographics.includes(x) ? 'picked' : '')}
                key={x}
                onClick={() => tog(demographics, setDemographics, x)}
                {...demoTooltip.bind(x)}
              >
                {x}
                {cnt ? <em className="chip-num">{cnt >= 1000 ? `${(cnt / 1000).toFixed(1)}k` : cnt}</em> : null}
              </button>
            );
          })}
        </div>
        <TagHoverTooltip tip={demoTooltip.tip} />
      </div>

      <div className="pref-section-card">
        <h3>DISCOVERY MODE</h3>
        <div className="chipset">
          {(['eyecandy', 'content', 'lapsed'] as DiscoveryMode[]).map((x) => (
            <button type="button" className={'chip ' + (mode === x ? 'picked' : '')} key={x} onClick={() => setMode(x)}>
              {modeLabel(x)}
            </button>
          ))}
        </div>
        <LengthPicker value={length} onChange={setLength} />
        <p className="muted" style={{ marginBottom: 0 }}>
          Visual Vibe (Style, Palette, Lighting, Tone, Era) được học tự động từ SigLIP &amp; poster sau mỗi lượt tương tác.
        </p>
      </div>

      <div className="pref-section-card">
        <h3>DISPLAY LANGUAGE · NGÔN NGỮ HIỂN THỊ</h3>
        <div className="chipset">
          {LANGUAGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={'chip ' + (language === opt.id ? 'picked' : '')}
              onClick={() => void onSelectLanguage(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="pref-section-card pref-danger-zone">
        <div className="pref-section-head">
          <div>
            <h3>NEW PROFILE · TẠO HỒ SƠ TASTE DNA MỚI</h3>
            <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>
              Xóa trắng toàn bộ lịch sử quẹt, Taste DNA, Watchlist và thư viện 5 phân hệ hiện tại để khởi tạo lại hồ sơ mới từ bước Onboarding.
            </p>
          </div>
          <button
            type="button"
            className="quiet danger-quiet"
            disabled={busy}
            onClick={() => {
              setNewProfileConfirmed(false);
              setNewProfileOpen(true);
            }}
          >
            <UserPlus size={14} strokeWidth={1.6} /> New Profile
          </button>
        </div>
      </div>

      <div className="action-row">
        <button
          className="primary"
          disabled={busy}
          onClick={() =>
            save({
              ...profile,
              displayName: name,
              mode,
              genres: nsfw ? g : g.filter((x) => !isNsfwTag(x)),
              themes: nsfw ? themes : themes.filter((x) => !isNsfwTag(x) && !nsfwThemeSet.has(x)),
              demographics,
              excludedGenres,
              excludedThemes,
              artstyles: profile.artstyles ?? [],
              lengthPreference: length,
              nsfwEnabled: nsfw,
            })
          }
        >
          {tr(language, 'prefs.save')} <Check size={15} strokeWidth={1.5} />
        </button>
        <button type="button" className="quiet" onClick={onReplayTutorial}>
          <Compass size={14} strokeWidth={1.5} /> {tr(language, 'prefs.replayTour')}
        </button>
        <button
          type="button"
          className="quiet danger-quiet action-row-end"
          onClick={() => {
            if (confirm('Đăng xuất khỏi tài khoản trên trình duyệt này?')) logout();
          }}
        >
          <LogOut size={14} strokeWidth={1.5} /> {tr(language, 'prefs.logout')}
        </button>
      </div>

      <AnimatePresence>
        {newProfileOpen && (
          <motion.div
            className="danger-confirm-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Xác nhận tạo hồ sơ mới"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !busy && setNewProfileOpen(false)}
          >
            <motion.div
              className="danger-confirm-modal"
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="danger-confirm-head">
                <span className="danger-confirm-icon">
                  <AlertTriangle size={20} strokeWidth={1.8} />
                </span>
                <div>
                  <span className="auth-eyebrow">CẢNH BÁO · KHÔNG THỂ HOÀN TÁC</span>
                  <h2>Tạo Hồ Sơ Mới (New Profile)?</h2>
                </div>
              </div>
              <p className="muted" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55 }}>
                Hành động này sẽ <strong>xóa vĩnh viễn</strong> hồ sơ hiện tại và <strong>không thể khôi phục lại</strong>:
              </p>
              <ul className="danger-confirm-list">
                <li>Toàn bộ lịch sử quẹt Anime, điểm Vibe Radar &amp; Taste DNA sẽ bị đặt lại về 0.</li>
                <li>Toàn bộ Watchlist, Reading List (YomiMatch), Nhạc (OtoMatch), Visual Novel (PlayMatch), Địa điểm (TabiMatch) và các Folder/Playlist sẽ bị xóa sạch.</li>
                <li>Tài khoản đăng nhập của bạn vẫn được giữ nguyên và sẽ chuyển thẳng sang bước Onboarding để tạo hồ sơ mới.</li>
              </ul>
              <label className="danger-confirm-check">
                <input
                  type="checkbox"
                  checked={newProfileConfirmed}
                  onChange={(e) => setNewProfileConfirmed(e.target.checked)}
                />
                <span>Tôi hiểu rõ hành động này không thể hoàn tác và đồng ý xóa hồ sơ hiện tại.</span>
              </label>
              <div className="danger-confirm-actions">
                <button type="button" className="quiet" disabled={busy} onClick={() => setNewProfileOpen(false)}>
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  className="danger-solid-btn"
                  disabled={!newProfileConfirmed || busy}
                  onClick={async () => {
                    await onNewProfile();
                    setNewProfileOpen(false);
                  }}
                >
                  <AlertTriangle size={14} strokeWidth={1.8} />
                  {busy ? 'Đang khởi tạo…' : 'Xác nhận tạo hồ sơ mới'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
