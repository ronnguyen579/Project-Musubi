import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  Plus,
  Send,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { InlineConceptProgress } from './ConceptProgressBar';

export type StoryArcItem = {
  id: string;
  order: number;
  title: string;
  rangeLabel: string;
  premise: string;
  recapSummary: string;
  source: 'fandom' | 'community';
  sourceUrl?: string;
  author?: string;
  createdAt?: string;
};

export type MediaProgressInfo = {
  mediaType: 'anime' | 'manga';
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
};

type StoryArcsResponse = {
  mediaType: 'anime' | 'manga';
  externalId: number;
  source: 'fandom' | 'community' | 'none';
  sourceUrl: string;
  arcs: StoryArcItem[];
  progress: MediaProgressInfo | null;
};

interface MediaStoryArcsSectionProps {
  mediaType: 'anime' | 'manga';
  externalId: number;
  title: string;
  imageUrl?: string;
  totalUnits?: number | null;
  onProgressSaved?: (progress: MediaProgressInfo) => void;
}

const STATUS_OPTIONS: Array<{ id: MediaProgressInfo['status']; label: string }> = [
  { id: 'in_progress', label: 'Đang theo dõi' },
  { id: 'on_hold', label: 'Tạm nghỉ (On-Hold)' },
  { id: 'completed', label: 'Đã hoàn thành' },
  { id: 'dropped', label: 'Tạm drop' },
];

export function MediaStoryArcsSection({
  mediaType,
  externalId,
  title,
  imageUrl = '',
  totalUnits = null,
  onProgressSaved,
}: MediaStoryArcsSectionProps) {
  const unitLabel = mediaType === 'manga' ? 'chương' : 'tập';
  const unitShort = mediaType === 'manga' ? 'Ch.' : 'Ep.';

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<StoryArcsResponse | null>(null);
  const [openArcIds, setOpenArcIds] = useState<Record<string, boolean>>({});

  // Progress / Memory Anchor state
  const [currentUnitInput, setCurrentUnitInput] = useState('');
  const [currentArcTitle, setCurrentArcTitle] = useState('');
  const [memoryNote, setMemoryNote] = useState('');
  const [status, setStatus] = useState<MediaProgressInfo['status']>('in_progress');
  const [savingProgress, setSavingProgress] = useState(false);

  // Community Arc Contribution form
  const [contribOpen, setContribOpen] = useState(false);
  const [arcOrder, setArcOrder] = useState('1');
  const [arcTitle, setArcTitle] = useState('');
  const [rangeLabel, setRangeLabel] = useState('');
  const [premise, setPremise] = useState('');
  const [recapSummary, setRecapSummary] = useState('');
  const [submittingArc, setSubmittingArc] = useState(false);

  const loadArcs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = title ? `?title=${encodeURIComponent(title)}` : '';
      const res = await fetch(`/api/media/${mediaType}/${externalId}/arcs${qs}`, { credentials: 'include' });
      if (!res.ok) {
        setData(null);
        return;
      }
      const json = (await res.json()) as StoryArcsResponse;
      setData(json);
      if (json.progress) {
        setCurrentUnitInput(json.progress.currentUnit !== null ? String(json.progress.currentUnit) : '');
        setCurrentArcTitle(json.progress.currentArcTitle || '');
        setMemoryNote(json.progress.memoryNote || '');
        setStatus(json.progress.status || 'in_progress');
      } else {
        setCurrentUnitInput('');
        setCurrentArcTitle('');
        setMemoryNote('');
        setStatus('in_progress');
      }
      setArcOrder(String((json.arcs?.length ?? 0) + 1));
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [mediaType, externalId, title]);

  useEffect(() => {
    setOpenArcIds({});
    void loadArcs();
  }, [loadArcs]);

  const saveProgress = async (overrides?: { currentArcTitle?: string; currentUnit?: number | null }) => {
    setSavingProgress(true);
    try {
      const parsedUnit =
        overrides?.currentUnit !== undefined
          ? overrides.currentUnit
          : currentUnitInput.trim() === ''
          ? null
          : Math.max(0, Number.parseInt(currentUnitInput.trim(), 10) || 0);
      const nextArcTitle = overrides?.currentArcTitle !== undefined ? overrides.currentArcTitle : currentArcTitle;
      const res = await fetch(`/api/media/${mediaType}/${externalId}/progress`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          imageUrl,
          currentUnit: parsedUnit,
          totalUnits,
          currentArcTitle: nextArcTitle,
          memoryNote: memoryNote.trim(),
          status,
        }),
      });
      if (!res.ok) throw new Error('Không lưu được mốc tiến độ.');
      const json = (await res.json()) as { ok: boolean; progress: MediaProgressInfo };
      setCurrentArcTitle(json.progress.currentArcTitle);
      if (json.progress.currentUnit !== null) setCurrentUnitInput(String(json.progress.currentUnit));
      setData((prev) => (prev ? { ...prev, progress: json.progress } : prev));
      onProgressSaved?.(json.progress);
      toast.success('Đã lưu điểm neo trí nhớ & mốc tiến độ vào My Library!');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setSavingProgress(false);
    }
  };

  const handleSubmitArc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!arcTitle.trim() || recapSummary.trim().length < 12 || submittingArc) return;
    setSubmittingArc(true);
    try {
      const res = await fetch(`/api/media/${mediaType}/${externalId}/arcs`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          arcOrder: Math.max(1, Number.parseInt(arcOrder, 10) || 1),
          arcTitle: arcTitle.trim(),
          rangeLabel: rangeLabel.trim(),
          premise: premise.trim(),
          recapSummary: recapSummary.trim(),
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Không gửi được Arc Recap.');
      }
      const json = (await res.json()) as { ok: boolean; arc: StoryArcItem };
      setData((prev) =>
        prev
          ? {
              ...prev,
              source: prev.source === 'none' ? 'community' : prev.source,
              arcs: [...prev.arcs, json.arc].sort((a, b) => a.order - b.order),
            }
          : prev
      );
      setArcTitle('');
      setRangeLabel('');
      setPremise('');
      setRecapSummary('');
      setArcOrder(String((data?.arcs.length ?? 0) + 2));
      setContribOpen(false);
      toast.success('Đã đóng góp Story Arc Recap cho cộng đồng!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmittingArc(false);
    }
  };

  const toggleArcReveal = (id: string) => {
    setOpenArcIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const savedProg = data?.progress ?? null;
  const activeArcIndex =
    data?.arcs.findIndex((a) => currentArcTitle && a.title.toLowerCase() === currentArcTitle.toLowerCase()) ?? -1;

  return (
    <div className="story-arcs-section">
      <div className="story-arcs-head">
        <div>
          <h2>
            <BookOpen size={17} strokeWidth={1.6} style={{ verticalAlign: 'middle', marginRight: 7 }} />
            Tiến độ &amp; Tóm tắt theo Arc (Lapsed Catch-Up)
            {data && data.arcs.length > 0 ? ` · ${data.arcs.length} Arc` : ''}
          </h2>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: 12.5 }}>
            Lưu mốc dừng + ghi chú trí nhớ để khi quay lại không bị quên cốt truyện. Tóm tắt mỗi Arc được <strong>đóng mặc định</strong> để bạn chỉ mở đúng khúc mình đã đọc qua.
          </p>
        </div>
        <button type="button" className="quiet" onClick={() => setContribOpen((v) => !v)}>
          {contribOpen ? <ChevronUp size={14} strokeWidth={1.6} /> : <Plus size={14} strokeWidth={1.6} />}
          Đóng góp Arc
        </button>
      </div>

      {/* Memory Anchor Checkpoint Box */}
      <div className="memory-anchor-box">
        <div className="memory-anchor-top">
          <span className="memory-anchor-kicker">
            <Bookmark size={12} strokeWidth={1.7} /> ĐIỂM NEO TRÍ NHỚ (MEMORY ANCHOR)
          </span>
          {savedProg && (
            <div className="memory-anchor-badges">
              {savedProg.newUnitsAvailable > 0 && (
                <span className="catchup-delta-pill">
                  <Sparkles size={11} strokeWidth={1.7} /> +{savedProg.newUnitsAvailable} {unitLabel} mới
                </span>
              )}
              <span className="mono muted" style={{ fontSize: 11 }}>
                <Clock size={11} strokeWidth={1.6} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                {savedProg.daysSinceUpdate === 0
                  ? 'Cập nhật hôm nay'
                  : `${savedProg.daysSinceUpdate} ngày chưa đụng tới`}
              </span>
            </div>
          )}
        </div>

        <div className="memory-anchor-grid">
          <label className="memory-field">
            <span>Đang dừng ở ({unitShort})</span>
            <input
              type="number"
              min={0}
              max={50000}
              placeholder={totalUnits ? `0 – ${totalUnits}` : `vd: 85`}
              value={currentUnitInput}
              onChange={(e) => setCurrentUnitInput(e.target.value)}
            />
          </label>
          <label className="memory-field">
            <span>Trạng thái</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as MediaProgressInfo['status'])}
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="memory-field">
            <span>Arc hiện tại (tùy chọn)</span>
            <input
              type="text"
              maxLength={140}
              placeholder="vd: Arc Đại Hội Tông Môn"
              value={currentArcTitle}
              onChange={(e) => setCurrentArcTitle(e.target.value)}
            />
          </label>
        </div>

        <div className="memory-note-row">
          <input
            type="text"
            maxLength={400}
            placeholder="Ghi chú nhanh để lần sau nhớ ngay (vd: Main vừa đột phá cảnh giới, chuẩn bị sang Bắc Cảnh…)"
            value={memoryNote}
            onChange={(e) => setMemoryNote(e.target.value)}
          />
          <button
            type="button"
            className="primary"
            disabled={savingProgress}
            onClick={() => void saveProgress()}
          >
            <Check size={14} strokeWidth={1.8} /> {savingProgress ? 'Đang lưu…' : 'Lưu tiến độ'}
          </button>
        </div>
      </div>

      {/* Community Arc Contribution Form */}
      {contribOpen && (
        <form className="arc-contrib-form" onSubmit={handleSubmitArc}>
          <div className="arc-contrib-grid">
            <label className="memory-field">
              <span>Thứ tự Arc</span>
              <input
                type="number"
                min={1}
                max={200}
                value={arcOrder}
                onChange={(e) => setArcOrder(e.target.value)}
                required
              />
            </label>
            <label className="memory-field">
              <span>Tên Story Arc</span>
              <input
                type="text"
                maxLength={120}
                placeholder="vd: Jeju Island Arc / Đại Hội Võ Lâm"
                value={arcTitle}
                onChange={(e) => setArcTitle(e.target.value)}
                required
              />
            </label>
            <label className="memory-field">
              <span>Khoảng {unitLabel}</span>
              <input
                type="text"
                maxLength={48}
                placeholder={mediaType === 'manga' ? 'vd: Ch. 90–110' : 'vd: Ep. 13–24'}
                value={rangeLabel}
                onChange={(e) => setRangeLabel(e.target.value)}
              />
            </label>
          </div>
          <label className="memory-field">
            <span>Bối cảnh mở đầu (1 câu không spoil để nhận diện vị trí)</span>
            <input
              type="text"
              maxLength={260}
              placeholder="vd: Bắt đầu khi đội S-Rank chuẩn bị đổ bộ lên đảo Jeju…"
              value={premise}
              onChange={(e) => setPremise(e.target.value)}
            />
          </label>
          <label className="memory-field">
            <span>Tóm tắt diễn biến Arc (sẽ được đóng kín mặc định, chỉ mở khi bấm xem)</span>
            <textarea
              rows={3}
              maxLength={1500}
              placeholder="Tóm tắt các sự kiện chính trong Arc này để người đọc quay lại nhớ được mạch truyện (tối thiểu 12 ký tự)…"
              value={recapSummary}
              onChange={(e) => setRecapSummary(e.target.value)}
              required
            />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="quiet" onClick={() => setContribOpen(false)}>
              Hủy
            </button>
            <button type="submit" className="primary" disabled={submittingArc || recapSummary.trim().length < 12}>
              <Send size={13} strokeWidth={1.6} /> {submittingArc ? 'Đang gửi…' : 'Lưu Arc Recap'}
            </button>
          </div>
        </form>
      )}

      {/* Arc-by-Arc Timeline */}
      {loading ? (
        <InlineConceptProgress gerund="Indexing" caption="Đang tìm danh sách Story Arc & mốc tiến độ…" compact />
      ) : data && data.arcs.length > 0 ? (
        <div className="arc-timeline-list">
          {data.arcs.map((arc, idx) => {
            const isCurrent =
              Boolean(currentArcTitle) && arc.title.toLowerCase() === currentArcTitle.toLowerCase();
            const isAheadOfCheckpoint = activeArcIndex >= 0 && idx > activeArcIndex;
            const isOpen = Boolean(openArcIds[arc.id]);
            return (
              <article
                key={arc.id}
                className={
                  'arc-card' +
                  (isCurrent ? ' is-current' : '') +
                  (isAheadOfCheckpoint ? ' is-ahead' : '')
                }
              >
                <div className="arc-card-head">
                  <div className="arc-card-title-group">
                    <span className="arc-order-badge">ARC {arc.order}</span>
                    <strong>{arc.title}</strong>
                    {arc.rangeLabel && <span className="arc-range-pill">{arc.rangeLabel}</span>}
                    {isCurrent && (
                      <span className="arc-checkpoint-pill">
                        <Flag size={10} strokeWidth={1.8} /> ĐANG DỪNG Ở ĐÂY
                      </span>
                    )}
                    {isAheadOfCheckpoint && (
                      <span className="arc-ahead-pill">Phía sau mốc đọc</span>
                    )}
                  </div>
                  <div className="arc-card-actions">
                    <button
                      type="button"
                      className={'quiet arc-mini-btn' + (isCurrent ? ' active' : '')}
                      disabled={savingProgress}
                      onClick={() => void saveProgress({ currentArcTitle: arc.title })}
                      title="Đánh dấu bạn đang dừng ở Arc này"
                    >
                      <Flag size={11} strokeWidth={1.6} /> {isCurrent ? 'Mốc hiện tại' : 'Đang ở Arc này'}
                    </button>
                  </div>
                </div>

                {arc.premise && (
                  <p className="arc-premise" data-no-auto-translate="true">
                    {arc.premise}
                  </p>
                )}

                <div className="arc-reveal-row">
                  {arc.recapSummary.trim() ? (
                    <button
                      type="button"
                      className={'arc-reveal-btn ' + (isOpen ? 'open' : '')}
                      aria-expanded={isOpen}
                      onClick={() => toggleArcReveal(arc.id)}
                    >
                      {isOpen ? <EyeOff size={13} strokeWidth={1.6} /> : <Eye size={13} strokeWidth={1.6} />}
                      <span>
                        {isOpen
                          ? 'Ẩn tóm tắt diễn biến Arc'
                          : isAheadOfCheckpoint
                          ? 'Mở tóm tắt Arc (Cẩn thận: Arc này nằm sau mốc đọc của bạn)'
                          : 'Xem tóm tắt diễn biến Arc (Có tiết lộ nội dung Arc này)'}
                      </span>
                      {isOpen ? <ChevronUp size={13} strokeWidth={1.6} /> : <ChevronDown size={13} strokeWidth={1.6} />}
                    </button>
                  ) : (
                    <span className="muted" style={{ fontSize: 11.5 }}>
                      Chỉ hiển thị tên Arc &amp; mốc chương ·{' '}
                      {arc.sourceUrl && (
                        <a href={arc.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-link">
                          Xem trên Fandom <ExternalLink size={10} strokeWidth={1.6} />
                        </a>
                      )}
                    </span>
                  )}
                  <span className="mono muted" style={{ fontSize: 10 }}>
                    {arc.source === 'community' ? `Community · ${arc.author || 'Reader'}` : arc.source.toUpperCase()}
                  </span>
                </div>

                {isOpen && (
                  <div className="arc-recap-body" data-no-auto-translate="true">
                    <p>{arc.recapSummary}</p>
                    {arc.sourceUrl && (
                      <a href={arc.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-link">
                        Đọc chi tiết trên nguồn Wiki <ExternalLink size={11} strokeWidth={1.6} />
                      </a>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="arc-empty-state">
          <span>
            Chưa có bản chia Story Arc tự động cho tác phẩm này. Bạn vẫn có thể lưu <strong>mốc {unitLabel} &amp; Ghi chú trí nhớ</strong> ở khung phía trên, hoặc bấm <strong>+ Đóng góp Arc</strong> để tự chia Arc cho mình và cộng đồng!
          </span>
        </div>
      )}
    </div>
  );
}
