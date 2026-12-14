import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Clock,
  FolderPlus,
  Gamepad2,
  ListMusic,
  MapPin,
  Music,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { tr, useLanguage } from '../lib/i18n';
import type { Anime, PlayAction, PlayVnItem } from '@animatch/shared';
import { PlayVnDetailModal } from './PlayVnDetailModal';
import { LibraryItemDetailModal } from './LibraryItemDetailModal';

export type LibraryDomain = 'anime' | 'yomi' | 'oto' | 'play' | 'tabi';

export type FolderItemRecord = {
  itemId: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  meta?: Record<string, unknown>;
  position: number;
};

export type LibraryFolderRecord = {
  id: string;
  domain: LibraryDomain;
  name: string;
  category: string;
  color: string;
  position: number;
  items: FolderItemRecord[];
};

export type UnifiedLibraryPayload = {
  anime: {
    liked: Anime[];
    watched: Anime[];
    passed: Anime[];
    watchlist: Anime[];
  };
  yomi: {
    want: Array<{ id: string; title: string; format: string; genres: string[]; themes: string[]; imageUrl: string; action: string }>;
    read: Array<{ id: string; title: string; format: string; genres: string[]; themes: string[]; imageUrl: string; action: string }>;
    pass: Array<{ id: string; title: string; format: string; genres: string[]; themes: string[]; imageUrl: string; action: string }>;
  };
  play: {
    saved: Array<{ id: string; title: string; subtitle: string; imageUrl: string; action: string; tags: string[] }>;
    pass: Array<{ id: string; title: string; subtitle: string; imageUrl: string; action: string; tags: string[] }>;
  };
  tabi: {
    saved: Array<{ id: string; title: string; subtitle: string; imageUrl: string; action: string; tags: string[] }>;
    pass: Array<{ id: string; title: string; subtitle: string; imageUrl: string; action: string; tags: string[] }>;
  };
  oto: {
    liked: Array<{ id: string; title: string; subtitle: string; imageUrl: string; action: string; tags: string[] }>;
    pass: Array<{ id: string; title: string; subtitle: string; imageUrl: string; action: string; tags: string[] }>;
  };
  folders: LibraryFolderRecord[];
  progressMap?: Record<
    string,
    {
      currentUnit: number | null;
      totalUnits: number | null;
      currentArcTitle: string;
      memoryNote: string;
      status: string;
      updatedAt: string;
      newUnitsAvailable: number;
      daysSinceUpdate: number;
      isLapsed: boolean;
    }
  >;
};

type ResumeProgressItem = {
  mediaType: 'anime' | 'manga';
  externalId: number;
  title: string;
  imageUrl: string;
  currentUnit: number | null;
  totalUnits: number | null;
  currentArcTitle: string;
  memoryNote: string;
  status: string;
  updatedAt: string;
  newUnitsAvailable: number;
  daysSinceUpdate: number;
  isLapsed: boolean;
};

type PickTonightResult = {
  domain: LibraryDomain;
  anime: Anime | null;
  item: { id: string; title: string; subtitle: string; imageUrl: string; meta?: Record<string, unknown> } | null;
  eligibleCount: number;
  date: string;
  reason: string;
  factors: any;
};

const DOMAIN_TABS: Array<{ id: LibraryDomain; label: string; unit: string; folderNoun: string; icon: React.ReactNode }> = [
  { id: 'anime', label: 'Anime', unit: 'bộ', folderNoun: 'Folder', icon: <Tv size={15} strokeWidth={1.5} /> },
  { id: 'yomi', label: 'Manga / Light Novel', unit: 'bộ', folderNoun: 'Folder', icon: <BookOpen size={15} strokeWidth={1.5} /> },
  { id: 'oto', label: 'Âm Nhạc', unit: 'bài', folderNoun: 'Playlist', icon: <Music size={15} strokeWidth={1.5} /> },
  { id: 'play', label: 'Visual Novel', unit: 'game', folderNoun: 'Folder', icon: <Gamepad2 size={15} strokeWidth={1.5} /> },
  { id: 'tabi', label: 'Địa điểm', unit: 'nơi', folderNoun: 'Folder', icon: <MapPin size={15} strokeWidth={1.5} /> },
];

const FOLDER_COLORS = ['#d94c3a', '#c9a962', '#5b8def', '#4ade80', '#b37feb', '#f472b6'];

interface UnifiedLibraryHubProps {
  apiFetch: <T>(path: string, opt?: RequestInit) => Promise<T>;
  onInspectAnime: (id: number) => void;
  onAnimeTransition: (id: number, to: 'requeue' | 'like' | 'pass' | 'watched') => Promise<void>;
  onRemoveWatchlist: (id: number) => Promise<void>;
  onOpenDomainApp: (domain: LibraryDomain) => void;
  busy?: boolean;
}

export function UnifiedLibraryHub({
  apiFetch,
  onInspectAnime,
  onAnimeTransition,
  onRemoveWatchlist,
  onOpenDomainApp,
  busy = false,
}: UnifiedLibraryHubProps) {
  const lang = useLanguage();
  const [activeDomain, setActiveDomain] = useState<LibraryDomain>('anime');
  const [data, setData] = useState<UnifiedLibraryPayload | null>(null);
  const [resumeItems, setResumeItems] = useState<ResumeProgressItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [sortMode, setSortMode] = useState<'recent' | 'alpha'>('recent');

  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderCategory, setNewFolderCategory] = useState('');
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0]);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editFolderName, setEditFolderName] = useState('');
  const [editFolderCategory, setEditFolderCategory] = useState('');

  const [pickResult, setPickResult] = useState<PickTonightResult | null>(null);
  const [pickReroll, setPickReroll] = useState(0);
  const [pickBusy, setPickBusy] = useState(false);

  const [inspectedPlayVnId, setInspectedPlayVnId] = useState<string | null>(null);
  const [inspectedItem, setInspectedItem] = useState<{
    domain: 'yomi' | 'oto' | 'tabi';
    id: string;
    title: string;
    imageUrl?: string;
    subtitle?: string;
  } | null>(null);

  const openItemDetail = (
    domain: LibraryDomain,
    item: { id: string; title: string; imageUrl?: string; subtitle?: string }
  ) => {
    if (domain === 'anime') {
      const numId = Number(item.id);
      if (Number.isInteger(numId) && numId > 0) onInspectAnime(numId);
      return;
    }
    if (domain === 'play') {
      setInspectedPlayVnId(item.id);
      return;
    }
    setInspectedItem({
      domain,
      id: item.id,
      title: item.title,
      imageUrl: item.imageUrl,
      subtitle: item.subtitle,
    });
  };

  const handlePlayModalFeedback = async (vn: PlayVnItem, action: PlayAction) => {
    try {
      await apiFetch('/api/musubi/play/feedback', {
        method: 'POST',
        body: JSON.stringify({
          itemId: vn.id,
          action,
          title: vn.title,
          tags: [...vn.genres, ...vn.themes.slice(0, 3)],
          meta: { imageUrl: vn.imageUrl, lengthLabel: vn.lengthLabel },
        }),
      });
      await loadUnified();
      toast.success(
        action === 'want'
          ? `Đã thêm "${vn.title}" vào Wishlist`
          : action === 'played'
          ? `Đã đánh dấu Đã chơi "${vn.title}"`
          : `Đã cập nhật "${vn.title}"`
      );
    } catch (e) {
      toast.error(String(e));
    }
  };

  const loadUnified = useCallback(async () => {
    setLoading(true);
    try {
      const [res, resumeRes] = await Promise.all([
        apiFetch<UnifiedLibraryPayload>('/api/library/unified'),
        apiFetch<{ items: ResumeProgressItem[] }>('/api/library/resume').catch(() => ({ items: [] })),
      ]);
      setData(res);
      setResumeItems(resumeRes.items ?? []);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadUnified();
  }, [loadUnified]);

  const domainMeta = DOMAIN_TABS.find((t) => t.id === activeDomain)!;
  const domainFolders = useMemo(
    () => (data?.folders ?? []).filter((f) => f.domain === activeDomain),
    [data?.folders, activeDomain]
  );

  const activeFolder = useMemo(
    () => domainFolders.find((f) => f.id === selectedFolderId) ?? null,
    [domainFolders, selectedFolderId]
  );

  useEffect(() => {
    setSelectedFolderId(null);
    setPickResult(null);
    setPickReroll(0);
    setSearchText('');
  }, [activeDomain]);

  const runPickTonight = async (nextReroll = 0, folderIdOverride?: string | null) => {
    setPickBusy(true);
    try {
      const fid = folderIdOverride !== undefined ? folderIdOverride : selectedFolderId;
      const qs = new URLSearchParams({ domain: activeDomain, reroll: String(nextReroll) });
      if (fid) qs.set('folderId', fid);
      const res = await apiFetch<PickTonightResult>('/api/library/pick-tonight?' + qs.toString());
      setPickResult(res);
      setPickReroll(nextReroll);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setPickBusy(false);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    try {
      const res = await apiFetch<{ folder: LibraryFolderRecord }>('/api/library/folders', {
        method: 'POST',
        body: JSON.stringify({
          domain: activeDomain,
          name: newFolderName.trim(),
          category: newFolderCategory.trim(),
          color: newFolderColor,
        }),
      });
      setNewFolderName('');
      setNewFolderCategory('');
      setCreatingFolder(false);
      await loadUnified();
      setSelectedFolderId(res.folder.id);
      toast.success(`Đã tạo ${domainMeta.folderNoun} "${res.folder.name}"`);
    } catch (err) {
      toast.error(String(err));
    }
  };

  const handleSaveEditFolder = async (folderId: string) => {
    if (!editFolderName.trim()) return;
    try {
      await apiFetch(`/api/library/folders/${folderId}`, {
        method: 'PUT',
        body: JSON.stringify({ name: editFolderName.trim(), category: editFolderCategory.trim() }),
      });
      setEditingFolderId(null);
      await loadUnified();
      toast.success(`Đã cập nhật ${domainMeta.folderNoun}`);
    } catch (err) {
      toast.error(String(err));
    }
  };

  const handleDeleteFolder = async (folder: LibraryFolderRecord) => {
    if (!confirm(`Xóa ${domainMeta.folderNoun} "${folder.name}"? (Các mục trong thư viện gốc vẫn được giữ nguyên)`)) return;
    try {
      await apiFetch(`/api/library/folders/${folder.id}`, { method: 'DELETE' });
      if (selectedFolderId === folder.id) setSelectedFolderId(null);
      await loadUnified();
      toast.info(`Đã xóa "${folder.name}"`);
    } catch (err) {
      toast.error(String(err));
    }
  };

  const handleAddToFolder = async (folderId: string, item: { itemId: string; title: string; subtitle: string; imageUrl: string }) => {
    if (!folderId) return;
    try {
      await apiFetch(`/api/library/folders/${folderId}/items`, {
        method: 'POST',
        body: JSON.stringify(item),
      });
      await loadUnified();
      const folder = domainFolders.find((f) => f.id === folderId);
      toast.success(`Đã thêm "${item.title}" vào ${folder?.name ?? domainMeta.folderNoun}`);
    } catch (err) {
      toast.error(String(err));
    }
  };

  const handleRemoveFromFolder = async (folderId: string, itemId: string) => {
    try {
      await apiFetch(`/api/library/folders/${folderId}/items/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
      await loadUnified();
    } catch (err) {
      toast.error(String(err));
    }
  };

  const handleMoveFolderItem = async (folder: LibraryFolderRecord, idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= folder.items.length) return;
    const nextItems = [...folder.items];
    const [moved] = nextItems.splice(idx, 1);
    nextItems.splice(targetIdx, 0, moved);
    setData((prev) =>
      prev
        ? {
            ...prev,
            folders: prev.folders.map((f) => (f.id === folder.id ? { ...f, items: nextItems } : f)),
          }
        : prev
    );
    try {
      await apiFetch(`/api/library/folders/${folder.id}/reorder`, {
        method: 'PUT',
        body: JSON.stringify({ itemIds: nextItems.map((x) => x.itemId) }),
      });
    } catch (err) {
      toast.error(String(err));
      void loadUnified();
    }
  };

  const domainCounts: Record<LibraryDomain, number> = {
    anime: (data?.anime.liked.length ?? 0) + (data?.anime.watchlist.length ?? 0) + (data?.anime.watched.length ?? 0),
    yomi: (data?.yomi.want.length ?? 0) + (data?.yomi.read.length ?? 0),
    oto: data?.oto.liked.length ?? 0,
    play: data?.play.saved.length ?? 0,
    tabi: data?.tabi.saved.length ?? 0,
  };

  const filterAndSort = <T extends { title: string }>(arr: T[]): T[] => {
    const q = searchText.trim().toLowerCase();
    const filtered = q ? arr.filter((x) => x.title.toLowerCase().includes(q)) : arr;
    return sortMode === 'alpha' ? [...filtered].sort((a, b) => a.title.localeCompare(b.title)) : filtered;
  };

  const renderFolderPicker = (item: { itemId: string; title: string; subtitle: string; imageUrl: string }) => {
    if (!domainFolders.length) return null;
    return (
      <select
        className="lib-folder-select"
        aria-label={`Thêm ${item.title} vào ${domainMeta.folderNoun}`}
        defaultValue=""
        onChange={(e) => {
          const fid = e.target.value;
          e.target.value = '';
          if (fid) void handleAddToFolder(fid, item);
        }}
      >
        <option value="">+ {domainMeta.folderNoun}…</option>
        {domainFolders.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
            {f.category ? ` (${f.category})` : ''}
          </option>
        ))}
      </select>
    );
  };

  const mediaAspectClass = activeDomain === 'oto' ? 'lib-poster-media is-square' : 'lib-poster-media';

  return (
    <div className="unified-lib">
      <div className="unified-lib-header">
        <div>
          <span className="auth-eyebrow">ACCOUNT ARCHIVE · 5 WORLDS</span>
          <h1>My Library.</h1>
          <p className="muted">
            Toàn bộ thư viện đồng bộ của tài khoản chia theo 5 mục: <strong>Anime · Manga/Light Novel · Âm Nhạc · Visual Novel · Địa điểm</strong> — kèm{' '}
            <strong>Pick 1 Tonight</strong> và <strong>Folder / Playlist</strong> tự sắp xếp.
          </p>
        </div>
        <button type="button" className="quiet" onClick={() => void loadUnified()} disabled={loading}>
          <RefreshCw size={13} strokeWidth={1.5} /> {tr(lang, 'lib.refresh')}
        </button>
      </div>

      {/* 5 Domain Switcher Tabs */}
      <div className="unified-domain-tabs" data-tour="unified-domains" role="tablist" aria-label="5 mục thư viện">
        {DOMAIN_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeDomain === t.id}
            className={'unified-dtab ' + (activeDomain === t.id ? 'active' : '')}
            onClick={() => setActiveDomain(t.id)}
          >
            {t.icon}
            <span>{tr(lang, `lib.domain.${t.id}`)}</span>
            <b>{domainCounts[t.id]}</b>
          </button>
        ))}
      </div>

      {/* Pick 1 Tonight Card */}
      <section className="tonight-pick-card" data-tour="tonight-pick">
        <div className="tonight-pick-head">
          <div>
            <span className="tonight-kicker">
              <Sparkles size={13} strokeWidth={1.5} /> PICK 1 TONIGHT · {domainMeta.label.toUpperCase()}
              {activeFolder ? ` / ${activeFolder.name.toUpperCase()}` : ''}
            </span>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>
              {activeFolder
                ? `Chọn ngẫu nhiên thông minh 1 mục ngay trong ${domainMeta.folderNoun} "${activeFolder.name}".`
                : `Chọn nhanh 1 ${domainMeta.unit} hợp tâm trạng tối nay từ thư viện ${domainMeta.label} của bạn.`}
            </p>
          </div>
          <div className="tonight-pick-actions">
            <button
              type="button"
              className="primary"
              disabled={pickBusy}
              onClick={() => void runPickTonight(pickResult ? pickReroll + 1 : 0)}
            >
              <Sparkles size={14} strokeWidth={1.5} />
              {pickBusy ? tr(lang, 'lib.pickBusy') : pickResult ? tr(lang, 'lib.pickReroll') : tr(lang, 'lib.pickNow')}
            </button>
          </div>
        </div>

        {pickResult && (
          <div className="tonight-pick-body">
            {pickResult.item ? (
              <div className="tonight-result-row">
                {pickResult.item.imageUrl ? (
                  <img src={pickResult.item.imageUrl} alt={pickResult.item.title} className="tonight-thumb" />
                ) : (
                  <div className="tonight-thumb tonight-thumb-empty">{domainMeta.icon}</div>
                )}
                <div className="tonight-result-info">
                  <strong>{pickResult.item.title}</strong>
                  {pickResult.item.subtitle && <div className="muted" style={{ fontSize: 12 }}>{pickResult.item.subtitle}</div>}
                  <p className="tonight-reason">{pickResult.reason}</p>
                </div>
                <button
                  type="button"
                  className="quiet"
                  onClick={() =>
                    openItemDetail(pickResult.domain, {
                      id: pickResult.item!.id,
                      title: pickResult.item!.title,
                      imageUrl: pickResult.item!.imageUrl,
                      subtitle: pickResult.item!.subtitle,
                    })
                  }
                >
                  {tr(lang, 'lib.viewDetails')}
                </button>
              </div>
            ) : (
              <div className="muted" style={{ fontSize: 13 }}>
                {pickResult.reason}{' '}
                <button type="button" className="quiet" style={{ marginLeft: 8 }} onClick={() => onOpenDomainApp(activeDomain)}>
                  Mở {domainMeta.label} →
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Lapsed User Catch-Up & Memory Anchor Strip (for Anime & Manga/Manhwa/Manhua) */}
      {(activeDomain === 'anime' || activeDomain === 'yomi') && (() => {
        const targetType = activeDomain === 'anime' ? 'anime' : 'manga';
        const catchupList = resumeItems.filter((r) => r.mediaType === targetType && r.status !== 'completed');
        if (catchupList.length === 0) return null;
        return (
          <section className="lapsed-catchup-panel">
            <div className="lapsed-catchup-head">
              <div>
                <span className="tonight-kicker">
                  <Bookmark size={12} strokeWidth={1.7} /> LAPSED CATCH-UP · ĐỌC &amp; XEM TIẾP TỪ ĐIỂM DỪNG ({catchupList.length})
                </span>
                <p className="muted" style={{ margin: '4px 0 0', fontSize: 12.5 }}>
                  Mở nhanh hồ sơ để xem lại <strong>Tóm tắt theo Arc (không spoil trước)</strong> &amp; ghi chú trí nhớ của bạn.
                </p>
              </div>
            </div>
            <div className="lapsed-catchup-grid">
              {catchupList.slice(0, 6).map((r) => (
                <button
                  key={`${r.mediaType}-${r.externalId}`}
                  type="button"
                  className="lapsed-catchup-card"
                  onClick={() =>
                    openItemDetail(activeDomain, {
                      id: String(r.externalId),
                      title: r.title,
                      imageUrl: r.imageUrl,
                      subtitle: r.currentArcTitle || undefined,
                    })
                  }
                >
                  {r.imageUrl ? (
                    <img src={r.imageUrl} alt={r.title} className="lapsed-catchup-thumb" loading="lazy" />
                  ) : (
                    <div className="lapsed-catchup-thumb poster-fallback">{domainMeta.icon}</div>
                  )}
                  <div className="lapsed-catchup-info">
                    <strong title={r.title}>{r.title}</strong>
                    <div className="lapsed-catchup-meta">
                      {r.currentUnit !== null && (
                        <span className="lapsed-unit-pill">
                          {targetType === 'manga' ? `Ch. ${r.currentUnit}` : `Ep. ${r.currentUnit}`}
                          {r.totalUnits ? `/${r.totalUnits}` : ''}
                        </span>
                      )}
                      {r.newUnitsAvailable > 0 && (
                        <span className="catchup-delta-pill">
                          +{r.newUnitsAvailable} mới
                        </span>
                      )}
                      {r.currentArcTitle && <span className="lapsed-arc-tag">{r.currentArcTitle}</span>}
                    </div>
                    {r.memoryNote && <p className="lapsed-note-preview">“{r.memoryNote}”</p>}
                    <small className="muted">
                      <Clock size={10} strokeWidth={1.6} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      {r.daysSinceUpdate === 0 ? 'Cập nhật hôm nay' : `${r.daysSinceUpdate} ngày trước`} · Mở Recap →
                    </small>
                  </div>
                </button>
              ))}
            </div>
          </section>
        );
      })()}

      {/* Main Split: Left = Folders / Playlists, Right = Vertical Poster Grid */}
      <div className="unified-lib-layout">
        <aside className="lib-folders-panel" data-tour="lib-folders">
          <div className="lib-folders-head">
            <span>
              {activeDomain === 'oto' ? <ListMusic size={14} strokeWidth={1.5} /> : <FolderPlus size={14} strokeWidth={1.5} />}{' '}
              {activeDomain === 'oto' ? tr(lang, 'lib.playlists') : tr(lang, 'lib.folders')}
            </span>
            <button type="button" className="quiet lib-mini-btn" onClick={() => setCreatingFolder((v) => !v)}>
              <Plus size={13} strokeWidth={1.5} /> {tr(lang, 'lib.createNew')}
            </button>
          </div>

          {creatingFolder && (
            <form className="lib-folder-form" onSubmit={handleCreateFolder}>
              <input
                type="text"
                placeholder={activeDomain === 'oto' ? 'Tên playlist (vd: Late Night City Pop)' : 'Tên folder (vd: Cày cuối tuần)'}
                value={newFolderName}
                maxLength={80}
                onChange={(e) => setNewFolderName(e.target.value)}
                required
              />
              <input
                type="text"
                placeholder="Nhãn phân loại (tùy chọn, vd: Chill / Top 10)"
                value={newFolderCategory}
                maxLength={40}
                onChange={(e) => setNewFolderCategory(e.target.value)}
              />
              <div className="lib-color-row">
                {FOLDER_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={c}
                    className={'lib-color-dot ' + (newFolderColor === c ? 'picked' : '')}
                    style={{ background: c }}
                    onClick={() => setNewFolderColor(c)}
                  />
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="submit" className="primary lib-mini-btn" style={{ flex: 1, justifyContent: 'center' }}>
                  Lưu {domainMeta.folderNoun}
                </button>
                <button type="button" className="quiet lib-mini-btn" onClick={() => setCreatingFolder(false)}>
                  Hủy
                </button>
              </div>
            </form>
          )}

          <div className="lib-folder-list">
            <button
              type="button"
              className={'lib-folder-row ' + (selectedFolderId === null ? 'active' : '')}
              onClick={() => {
                setSelectedFolderId(null);
                setPickResult(null);
              }}
            >
              <span className="lib-folder-swatch" style={{ background: 'var(--ink-secondary)' }} />
              <div className="lib-folder-copy">
                <strong>Tất cả {domainMeta.label}</strong>
                <small>{domainCounts[activeDomain]} mục đã lưu</small>
              </div>
            </button>

            {domainFolders.map((folder) =>
              editingFolderId === folder.id ? (
                <div key={folder.id} className="lib-folder-edit-box">
                  <input
                    type="text"
                    value={editFolderName}
                    onChange={(e) => setEditFolderName(e.target.value)}
                    placeholder="Tên mới"
                  />
                  <input
                    type="text"
                    value={editFolderCategory}
                    onChange={(e) => setEditFolderCategory(e.target.value)}
                    placeholder="Phân loại"
                  />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="primary lib-mini-btn" onClick={() => void handleSaveEditFolder(folder.id)}>
                      Lưu
                    </button>
                    <button type="button" className="quiet lib-mini-btn" onClick={() => setEditingFolderId(null)}>
                      Hủy
                    </button>
                  </div>
                </div>
              ) : (
                <div key={folder.id} className={'lib-folder-row ' + (selectedFolderId === folder.id ? 'active' : '')}>
                  <button
                    type="button"
                    className="lib-folder-main-btn"
                    onClick={() => {
                      setSelectedFolderId(folder.id);
                      setPickResult(null);
                    }}
                  >
                    <span className="lib-folder-swatch" style={{ background: folder.color }} />
                    <div className="lib-folder-copy">
                      <strong>{folder.name}</strong>
                      <small>
                        {folder.items.length} {domainMeta.unit}
                        {folder.category ? ` · ${folder.category}` : ''}
                      </small>
                    </div>
                  </button>
                  <div className="lib-folder-tools">
                    <button
                      type="button"
                      title="Đổi tên / phân loại"
                      onClick={() => {
                        setEditingFolderId(folder.id);
                        setEditFolderName(folder.name);
                        setEditFolderCategory(folder.category);
                      }}
                    >
                      <Pencil size={12} strokeWidth={1.5} />
                    </button>
                    <button type="button" title="Xóa" onClick={() => void handleDeleteFolder(folder)}>
                      <Trash2 size={12} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        </aside>

        {/* Right Panel: Vertical Poster Grid (like original AniMatch Library) */}
        <div className="lib-main-panel">
          {activeFolder ? (
            <div className="lib-folder-detail">
              <div className="lib-folder-detail-head">
                <div>
                  <span className="lib-folder-badge" style={{ borderColor: activeFolder.color, color: activeFolder.color }}>
                    {activeDomain === 'oto' ? 'PLAYLIST' : 'FOLDER'}
                    {activeFolder.category ? ` · ${activeFolder.category.toUpperCase()}` : ''}
                  </span>
                  <h2>{activeFolder.name}</h2>
                  <p className="muted" style={{ margin: 0, fontSize: 12 }}>
                    Dùng nút ← / → trên từng thẻ poster để tự sắp xếp thứ tự bên trong {domainMeta.folderNoun}.
                  </p>
                </div>
                <button type="button" className="quiet" onClick={() => setSelectedFolderId(null)}>
                  ← Về tất cả {domainMeta.label}
                </button>
              </div>

              {activeFolder.items.length === 0 ? (
                <div className="yomi-empty-note">
                  {domainMeta.folderNoun} này đang trống. Chọn <strong>Tất cả {domainMeta.label}</strong> bên trái rồi bấm{' '}
                  <code>+ {domainMeta.folderNoun}…</code> dưới bất kỳ poster nào để thêm vào.
                </div>
              ) : (
                <div className="lib-poster-grid">
                  {activeFolder.items.map((it, idx) => (
                    <div key={it.itemId} className="lib-poster-card">
                      <button
                        type="button"
                        className="lib-poster-btn"
                        onClick={() =>
                          openItemDetail(activeDomain, {
                            id: it.itemId,
                            title: it.title,
                            imageUrl: it.imageUrl,
                            subtitle: it.subtitle,
                          })
                        }
                      >
                        <div className={mediaAspectClass}>
                          {it.imageUrl ? (
                            <img src={it.imageUrl} alt={it.title} loading="lazy" />
                          ) : (
                            <div className="poster-fallback">{domainMeta.icon}</div>
                          )}
                          <span className="lib-poster-badge">#{idx + 1}</span>
                        </div>
                        <div className="lib-poster-meta">
                          <strong title={it.title}>{it.title}</strong>
                          {it.subtitle && <small>{it.subtitle}</small>}
                        </div>
                      </button>
                      <div className="lib-poster-tools">
                        <button
                          type="button"
                          className="quiet lib-mini-btn"
                          disabled={idx === 0}
                          title="Chuyển sang trái"
                          onClick={() => void handleMoveFolderItem(activeFolder, idx, -1)}
                        >
                          <ArrowLeft size={12} strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          className="quiet lib-mini-btn"
                          disabled={idx === activeFolder.items.length - 1}
                          title="Chuyển sang phải"
                          onClick={() => void handleMoveFolderItem(activeFolder, idx, 1)}
                        >
                          <ArrowRight size={12} strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          className="quiet lib-mini-btn"
                          title={`Gỡ khỏi ${domainMeta.folderNoun}`}
                          onClick={() => void handleRemoveFromFolder(activeFolder.id, it.itemId)}
                        >
                          <X size={12} strokeWidth={1.5} /> Gỡ
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="lib-toolbar">
                <div className="lib-search-wrap">
                  <Search size={14} strokeWidth={1.5} />
                  <input
                    type="text"
                    placeholder={`Tìm trong thư viện ${domainMeta.label}…`}
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                  />
                </div>
                <div className="lib-sort-group">
                  <button
                    type="button"
                    className={'chip mini ' + (sortMode === 'recent' ? 'picked' : '')}
                    onClick={() => setSortMode('recent')}
                  >
                    Mới nhất
                  </button>
                  <button
                    type="button"
                    className={'chip mini ' + (sortMode === 'alpha' ? 'picked' : '')}
                    onClick={() => setSortMode('alpha')}
                  >
                    A → Z
                  </button>
                </div>
              </div>

              {loading && !data ? (
                <div className="yomi-empty-note">Đang tải thư viện hợp nhất 5 phân hệ…</div>
              ) : activeDomain === 'anime' ? (
                <div className="lib-sections">
                  {(
                    [
                      ['Liked Anime', data?.anime.liked ?? [], 'liked'],
                      ['Watchlist', data?.anime.watchlist ?? [], 'watchlist'],
                      ['Watched Anime', data?.anime.watched ?? [], 'watched'],
                      ['Passed Anime', data?.anime.passed ?? [], 'passed'],
                    ] as [string, Anime[], string][]
                  ).map(([title, items, kind]) => {
                    const list = filterAndSort(items);
                    return (
                      <section key={kind} className="lib-group">
                        <div className="lib-group-head">
                          <h3>
                            {title} <span>({list.length})</span>
                          </h3>
                        </div>
                        {list.length === 0 ? (
                          <div className="muted" style={{ fontSize: 12 }}>
                            Chưa có anime trong mục {title}.
                          </div>
                        ) : (
                          <div className="lib-poster-grid">
                            {list.map((a) => (
                              <div key={`${kind}-${a.id}`} className="lib-poster-card">
                                <button type="button" className="lib-poster-btn" onClick={() => onInspectAnime(a.id)}>
                                  <div className="lib-poster-media">
                                    {a.imageUrl ? (
                                      <img src={a.imageUrl} alt={a.title} loading="lazy" />
                                    ) : (
                                      <div className="poster-fallback">A</div>
                                    )}
                                    {a.score ? (
                                      <span className="lib-poster-badge">
                                        <Star size={10} fill="currentColor" strokeWidth={1.5} /> {a.score.toFixed(2)}
                                      </span>
                                    ) : null}
                                    {data?.progressMap?.[`anime:${a.id}`]?.currentUnit !== null &&
                                      data?.progressMap?.[`anime:${a.id}`]?.currentUnit !== undefined && (
                                        <span className="lib-progress-chip">
                                          Ep. {data.progressMap[`anime:${a.id}`].currentUnit}
                                        </span>
                                      )}
                                  </div>
                                  <div className="lib-poster-meta">
                                    <strong title={a.title}>{a.title}</strong>
                                    <small>
                                      {a.year ?? '—'} · {a.type}
                                    </small>
                                  </div>
                                </button>
                                <div className="lib-poster-tools">
                                  {renderFolderPicker({
                                    itemId: String(a.id),
                                    title: a.title,
                                    subtitle: `★ ${a.score ? a.score.toFixed(2) : '—'} · ${a.year ?? '—'} · ${a.type}`,
                                    imageUrl: a.imageUrl,
                                  })}
                                  {kind === 'watchlist' ? (
                                    <button
                                      type="button"
                                      className="quiet lib-mini-btn"
                                      disabled={busy}
                                      onClick={() => void onRemoveWatchlist(a.id).then(loadUnified)}
                                    >
                                      Gỡ
                                    </button>
                                  ) : (
                                    <>
                                      {kind !== 'watched' && (
                                        <button
                                          type="button"
                                          className="quiet lib-mini-btn"
                                          disabled={busy}
                                          onClick={() => void onAnimeTransition(a.id, 'watched').then(loadUnified)}
                                        >
                                          Watched
                                        </button>
                                      )}
                                      {kind !== 'liked' && (
                                        <button
                                          type="button"
                                          className="quiet lib-mini-btn"
                                          disabled={busy}
                                          onClick={() => void onAnimeTransition(a.id, 'like').then(loadUnified)}
                                        >
                                          Like
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        className="quiet lib-mini-btn"
                                        disabled={busy}
                                        onClick={() => void onAnimeTransition(a.id, 'requeue').then(loadUnified)}
                                      >
                                        Deck
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              ) : activeDomain === 'yomi' ? (
                <div className="lib-sections">
                  {(
                    [
                      ['Muốn đọc (Reading List)', data?.yomi.want ?? []],
                      ['Đã đọc', data?.yomi.read ?? []],
                    ] as const
                  ).map(([heading, items]) => {
                    const list = filterAndSort([...items]);
                    return (
                      <section key={heading} className="lib-group">
                        <div className="lib-group-head">
                          <h3>
                            {heading} <span>({list.length})</span>
                          </h3>
                        </div>
                        {list.length === 0 ? (
                          <div className="muted" style={{ fontSize: 12 }}>
                            Chưa có mục nào.{' '}
                            <button type="button" className="quiet lib-mini-btn" onClick={() => onOpenDomainApp('yomi')}>
                              Khám phá YomiMatch →
                            </button>
                          </div>
                        ) : (
                          <div className="lib-poster-grid">
                            {list.map((it) => (
                              <div key={it.id} className="lib-poster-card">
                                <button
                                  type="button"
                                  className="lib-poster-btn"
                                  onClick={() =>
                                    openItemDetail('yomi', {
                                      id: it.id,
                                      title: it.title,
                                      imageUrl: it.imageUrl,
                                      subtitle: it.genres.slice(0, 2).join(' · ') || 'YomiMatch',
                                    })
                                  }
                                >
                                  <div className="lib-poster-media">
                                    {it.imageUrl ? (
                                      <img src={it.imageUrl} alt={it.title} loading="lazy" />
                                    ) : (
                                      <div className="poster-fallback">読</div>
                                    )}
                                    <span className="lib-poster-badge">{it.format === 'NOVEL' ? 'LN' : 'MANGA'}</span>
                                    {data?.progressMap?.[`manga:${it.id}`]?.currentUnit !== null &&
                                      data?.progressMap?.[`manga:${it.id}`]?.currentUnit !== undefined && (
                                        <span className="lib-progress-chip">
                                          Ch. {data.progressMap[`manga:${it.id}`].currentUnit}
                                        </span>
                                      )}
                                  </div>
                                  <div className="lib-poster-meta">
                                    <strong title={it.title}>{it.title}</strong>
                                    <small>{it.genres.slice(0, 2).join(' · ') || 'YomiMatch'}</small>
                                  </div>
                                </button>
                                <div className="lib-poster-tools">
                                  {renderFolderPicker({
                                    itemId: it.id,
                                    title: it.title,
                                    subtitle: `${it.format === 'NOVEL' ? 'Light Novel' : 'Manga'} · ${it.genres.slice(0, 3).join(', ')}`,
                                    imageUrl: it.imageUrl,
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              ) : (
                <div className="lib-sections">
                  {(() => {
                    const rawItems =
                      activeDomain === 'play'
                        ? data?.play.saved ?? []
                        : activeDomain === 'tabi'
                        ? data?.tabi.saved ?? []
                        : data?.oto.liked ?? [];
                    const list = filterAndSort(rawItems);
                    return (
                      <section className="lib-group">
                        <div className="lib-group-head">
                          <h3>
                            Đã lưu <span>({list.length})</span>
                          </h3>
                          <button type="button" className="quiet lib-mini-btn" onClick={() => onOpenDomainApp(activeDomain)}>
                            Mở {domainMeta.label} →
                          </button>
                        </div>
                        {list.length === 0 ? (
                          <div className="yomi-empty-note">
                            Chưa có {domainMeta.unit} nào được lưu trong {domainMeta.label}. Hãy trải nghiệm và đánh dấu yêu thích để
                            thêm vào thư viện &amp; tạo {domainMeta.folderNoun} riêng.
                          </div>
                        ) : (
                          <div className="lib-poster-grid">
                            {list.map((it) => (
                              <div key={it.id} className="lib-poster-card">
                                <button
                                  type="button"
                                  className="lib-poster-btn"
                                  onClick={() =>
                                    openItemDetail(activeDomain, {
                                      id: it.id,
                                      title: it.title,
                                      imageUrl: it.imageUrl,
                                      subtitle: it.subtitle || it.tags.slice(0, 2).join(' · '),
                                    })
                                  }
                                >
                                  <div className={mediaAspectClass}>
                                    {it.imageUrl ? (
                                      <img src={it.imageUrl} alt={it.title} loading="lazy" />
                                    ) : (
                                      <div className="poster-fallback">{domainMeta.icon}</div>
                                    )}
                                  </div>
                                  <div className="lib-poster-meta">
                                    <strong title={it.title}>{it.title}</strong>
                                    <small>{it.subtitle || it.tags.slice(0, 2).join(' · ')}</small>
                                  </div>
                                </button>
                                <div className="lib-poster-tools">
                                  {renderFolderPicker({
                                    itemId: it.id,
                                    title: it.title,
                                    subtitle: it.subtitle || it.tags.slice(0, 3).join(' · '),
                                    imageUrl: it.imageUrl,
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    );
                  })()}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <AnimatePresence>
        {inspectedPlayVnId && (
          <PlayVnDetailModal
            key={inspectedPlayVnId}
            vnId={inspectedPlayVnId}
            apiFetch={apiFetch}
            savedAction={
              (data?.play.saved.find((x) => x.id === inspectedPlayVnId)?.action as PlayAction | undefined) || undefined
            }
            isPinnedSeed={false}
            collections={[]}
            busy={busy}
            onClose={() => setInspectedPlayVnId(null)}
            onFeedback={handlePlayModalFeedback}
            onToggleSeed={() => {
              setInspectedPlayVnId(null);
              onOpenDomainApp('play');
            }}
            onSelectCollection={() => {
              setInspectedPlayVnId(null);
              onOpenDomainApp('play');
            }}
            onOpenRelatedVn={(nextId) => setInspectedPlayVnId(nextId)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {inspectedItem && (
          <LibraryItemDetailModal
            key={`${inspectedItem.domain}-${inspectedItem.id}`}
            domain={inspectedItem.domain}
            itemId={inspectedItem.id}
            fallbackTitle={inspectedItem.title}
            fallbackImage={inspectedItem.imageUrl}
            fallbackSubtitle={inspectedItem.subtitle}
            apiFetch={apiFetch}
            onClose={() => setInspectedItem(null)}
            onOpenDomainApp={() => onOpenDomainApp(inspectedItem.domain)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
