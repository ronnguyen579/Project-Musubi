import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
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
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Anime } from '@animatch/shared';

export type LibraryDomain = 'anime' | 'yomi' | 'play' | 'tabi' | 'oto';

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
  { id: 'play', label: 'Visual Novel', unit: 'game', folderNoun: 'Folder', icon: <Gamepad2 size={15} strokeWidth={1.5} /> },
  { id: 'tabi', label: 'Địa điểm', unit: 'nơi', folderNoun: 'Folder', icon: <MapPin size={15} strokeWidth={1.5} /> },
  { id: 'oto', label: 'Âm nhạc', unit: 'bài', folderNoun: 'Playlist', icon: <Music size={15} strokeWidth={1.5} /> },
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
  const [activeDomain, setActiveDomain] = useState<LibraryDomain>('anime');
  const [data, setData] = useState<UnifiedLibraryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [sortMode, setSortMode] = useState<'recent' | 'alpha'>('recent');

  // Folder / Playlist management state
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderCategory, setNewFolderCategory] = useState('');
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0]);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editFolderName, setEditFolderName] = useState('');
  const [editFolderCategory, setEditFolderCategory] = useState('');

  // Pick 1 Tonight state (per domain + optional folder)
  const [pickResult, setPickResult] = useState<PickTonightResult | null>(null);
  const [pickReroll, setPickReroll] = useState(0);
  const [pickBusy, setPickBusy] = useState(false);

  const loadUnified = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<UnifiedLibraryPayload>('/api/library/unified');
      setData(res);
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
    play: data?.play.saved.length ?? 0,
    tabi: data?.tabi.saved.length ?? 0,
    oto: data?.oto.liked.length ?? 0,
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

  return (
    <div className="unified-lib">
      <div className="unified-lib-header">
        <div>
          <span className="auth-eyebrow">UNIFIED ACCOUNT ARCHIVE</span>
          <h1>My Library.</h1>
          <p className="muted">
            Toàn bộ thư viện đồng bộ của 5 phân hệ: Anime, Manga/Light Novel, Visual Novel, Địa điểm &amp; Âm nhạc — kèm{' '}
            <strong>Pick 1 Tonight</strong> và <strong>Folder / Playlist</strong> tự sắp xếp.
          </p>
        </div>
        <button type="button" className="quiet" onClick={() => void loadUnified()} disabled={loading}>
          <RefreshCw size={13} strokeWidth={1.5} /> Làm mới
        </button>
      </div>

      {/* 5 Domain Switcher Tabs */}
      <div className="unified-domain-tabs" role="tablist" aria-label="5 mục thư viện">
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
            <span>{t.label}</span>
            <b>{domainCounts[t.id]}</b>
          </button>
        ))}
      </div>

      {/* Pick 1 Tonight Banner for the active domain (or selected folder/playlist) */}
      <section className="tonight-pick-card">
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
              {pickBusy ? 'Đang chọn…' : pickResult ? 'Đổi gợi ý khác (Reroll)' : 'Pick 1 Tonight'}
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
                {pickResult.anime && (
                  <button type="button" className="quiet" onClick={() => onInspectAnime(pickResult.anime!.id)}>
                    Xem chi tiết
                  </button>
                )}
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

      {/* Main Split: Left = Custom Folders / Playlists, Right = Active View */}
      <div className="unified-lib-layout">
        <aside className="lib-folders-panel">
          <div className="lib-folders-head">
            <span>
              {activeDomain === 'oto' ? <ListMusic size={14} strokeWidth={1.5} /> : <FolderPlus size={14} strokeWidth={1.5} />}{' '}
              {activeDomain === 'oto' ? 'Playlists của bạn' : 'Folders tùy chỉnh'}
            </span>
            <button type="button" className="quiet lib-mini-btn" onClick={() => setCreatingFolder((v) => !v)}>
              <Plus size={13} strokeWidth={1.5} /> Tạo mới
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

        {/* Right Panel: Selected Folder/Playlist OR Full Domain Archive */}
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
                    Dùng nút ↑ / ↓ để tự sắp xếp thứ tự các mục bên trong {domainMeta.folderNoun} này.
                  </p>
                </div>
                <button type="button" className="quiet" onClick={() => setSelectedFolderId(null)}>
                  ← Về tất cả {domainMeta.label}
                </button>
              </div>

              {activeFolder.items.length === 0 ? (
                <div className="yomi-empty-note">
                  {domainMeta.folderNoun} này đang trống. Quay lại mục <strong>Tất cả {domainMeta.label}</strong> bên trái rồi chọn{' '}
                  <code>+ {domainMeta.folderNoun}…</code> trên bất kỳ mục nào để thêm vào.
                </div>
              ) : (
                <div className="lib-sortable-list">
                  {activeFolder.items.map((it, idx) => (
                    <div key={it.itemId} className="lib-sortable-row">
                      <span className="lib-order-num">#{idx + 1}</span>
                      {it.imageUrl ? (
                        <img src={it.imageUrl} alt={it.title} className="lib-row-thumb" />
                      ) : (
                        <div className="lib-row-thumb lib-row-thumb-empty">{domainMeta.icon}</div>
                      )}
                      <div className="lib-row-copy">
                        <strong
                          style={activeDomain === 'anime' ? { cursor: 'pointer' } : undefined}
                          onClick={() => activeDomain === 'anime' && onInspectAnime(Number(it.itemId))}
                        >
                          {it.title}
                        </strong>
                        {it.subtitle && <small className="muted">{it.subtitle}</small>}
                      </div>
                      <div className="lib-row-actions">
                        <button
                          type="button"
                          className="quiet lib-mini-btn"
                          disabled={idx === 0}
                          title="Đẩy lên"
                          onClick={() => void handleMoveFolderItem(activeFolder, idx, -1)}
                        >
                          <ArrowUp size={13} strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          className="quiet lib-mini-btn"
                          disabled={idx === activeFolder.items.length - 1}
                          title="Đẩy xuống"
                          onClick={() => void handleMoveFolderItem(activeFolder, idx, 1)}
                        >
                          <ArrowDown size={13} strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          className="quiet lib-mini-btn"
                          title={`Gỡ khỏi ${domainMeta.folderNoun}`}
                          onClick={() => void handleRemoveFromFolder(activeFolder.id, it.itemId)}
                        >
                          <X size={13} strokeWidth={1.5} />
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
                      ['Liked', data?.anime.liked ?? [], 'liked'],
                      ['Watchlist', data?.anime.watchlist ?? [], 'watchlist'],
                      ['Watched', data?.anime.watched ?? [], 'watched'],
                      ['Passed', data?.anime.passed ?? [], 'passed'],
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
                          <div className="lib-item-grid">
                            {list.map((a) => (
                              <div key={`${kind}-${a.id}`} className="lib-item-card">
                                <div className="lib-item-top" onClick={() => onInspectAnime(a.id)}>
                                  {a.imageUrl ? (
                                    <img src={a.imageUrl} alt={a.title} className="lib-card-thumb" />
                                  ) : (
                                    <div className="lib-card-thumb lib-row-thumb-empty">A</div>
                                  )}
                                  <div className="lib-card-info">
                                    <strong>{a.title}</strong>
                                    <small className="muted">
                                      ★ {a.score ? a.score.toFixed(2) : '—'} · {a.year ?? '—'} · {a.type}
                                    </small>
                                  </div>
                                </div>
                                <div className="lib-card-actions">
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
                          <div className="lib-item-grid">
                            {list.map((it) => (
                              <div key={it.id} className="lib-item-card">
                                <div className="lib-item-top">
                                  {it.imageUrl ? (
                                    <img src={it.imageUrl} alt={it.title} className="lib-card-thumb" />
                                  ) : (
                                    <div className="lib-card-thumb lib-row-thumb-empty">読</div>
                                  )}
                                  <div className="lib-card-info">
                                    <strong>{it.title}</strong>
                                    <small className="muted">
                                      {it.format === 'NOVEL' ? 'Light Novel' : 'Manga'} · {it.genres.slice(0, 3).join(', ')}
                                    </small>
                                  </div>
                                </div>
                                <div className="lib-card-actions">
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
                            Đã lưu ({list.length})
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
                          <div className="lib-item-grid">
                            {list.map((it) => (
                              <div key={it.id} className="lib-item-card">
                                <div className="lib-item-top">
                                  {it.imageUrl ? (
                                    <img src={it.imageUrl} alt={it.title} className="lib-card-thumb" />
                                  ) : (
                                    <div className="lib-card-thumb lib-row-thumb-empty">{domainMeta.icon}</div>
                                  )}
                                  <div className="lib-card-info">
                                    <strong>{it.title}</strong>
                                    <small className="muted">{it.subtitle || it.tags.slice(0, 3).join(' · ')}</small>
                                  </div>
                                </div>
                                <div className="lib-card-actions">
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
    </div>
  );
}
