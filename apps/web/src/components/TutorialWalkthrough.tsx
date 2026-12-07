import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, Lock, Sparkles, Unlock, X } from 'lucide-react';

export type TutorialStepId = 'suite' | 'swipe-nav' | 'first-like' | 'account' | 'topbar';

interface TutorialWalkthroughProps {
  hasLikedAnime: boolean;
  likedCount: number;
  replayMode?: boolean;
  onStepFocus?: (stepId: TutorialStepId) => void;
  onComplete: (goToSwipe: boolean) => void;
  onCloseReplay?: () => void;
}

type Placement = 'right' | 'bottom' | 'left' | 'top' | 'center';

type StepConfig = {
  id: TutorialStepId;
  selector: string;
  preferredSide: Exclude<Placement, 'center'>;
  sfx: string;
  title: string;
  isAdvanced: boolean;
};

const STEPS: StepConfig[] = [
  {
    id: 'suite',
    selector: '[data-tour="musubi-suite"]',
    preferredSide: 'right',
    sfx: 'ドーン!',
    title: '5 Thế Giới Của Project Musubi',
    isAdvanced: false,
  },
  {
    id: 'swipe-nav',
    selector: '[data-tour="swipe-nav"]',
    preferredSide: 'right',
    sfx: 'シュッ!',
    title: 'Quẹt Thẻ 0ms Trong Swipe Mode',
    isAdvanced: false,
  },
  {
    id: 'first-like',
    selector: '[data-tour="main-stage"]',
    preferredSide: 'top',
    sfx: 'キラッ!',
    title: 'Nhiệm Vụ: Like Bộ Anime Đầu Tiên',
    isAdvanced: false,
  },
  {
    id: 'account',
    selector: '[data-tour="account-profile"]',
    preferredSide: 'right',
    sfx: 'パッ!',
    title: 'Account Profile · 5 Library & Playlists',
    isAdvanced: true,
  },
  {
    id: 'topbar',
    selector: '[data-tour="topbar-tools"]',
    preferredSide: 'bottom',
    sfx: 'ピカッ!',
    title: 'Đổi Theme, Xem Lại Hướng Dẫn & 18+',
    isAdvanced: true,
  },
];

const BASIC_LAST_INDEX = 2;

export function TutorialWalkthrough({
  hasLikedAnime,
  likedCount,
  replayMode = false,
  onStepFocus,
  onComplete,
  onCloseReplay,
}: TutorialWalkthroughProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [bubbleStyle, setBubbleStyle] = useState<{ top: number; left: number; placement: Placement; arrowOffset: number }>({
    top: 120,
    left: 24,
    placement: 'center',
    arrowOffset: 40,
  });

  const current = STEPS[stepIdx];
  const canSkipAdvanced = stepIdx >= BASIC_LAST_INDEX;

  useEffect(() => {
    onStepFocus?.(current.id);
  }, [current.id, onStepFocus]);

  const measure = useCallback(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const bubbleW = Math.min(390, vw - 24);
    const bubbleH = 290;
    const gap = 18;
    const pad = 12;

    const el = document.querySelector<HTMLElement>(current.selector);
    if (!el) {
      setTargetRect(null);
      setBubbleStyle({
        top: Math.max(pad, Math.round((vh - bubbleH) / 2)),
        left: Math.max(pad, Math.round((vw - bubbleW) / 2)),
        placement: 'center',
        arrowOffset: Math.round(bubbleW / 2),
      });
      return;
    }

    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      setTargetRect(null);
      setBubbleStyle({
        top: Math.max(pad, Math.round((vh - bubbleH) / 2)),
        left: Math.max(pad, Math.round((vw - bubbleW) / 2)),
        placement: 'center',
        arrowOffset: Math.round(bubbleW / 2),
      });
      return;
    }

    // Clamp highlighted box if target is very tall (e.g. main-stage)
    const clampedRect =
      current.id === 'first-like'
        ? new DOMRect(r.left, Math.max(64, r.top), Math.min(r.width, vw - r.left - 16), Math.min(r.height, Math.min(460, vh - 180)))
        : r;

    setTargetRect(clampedRect);

    const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));
    const cx = clampedRect.left + clampedRect.width / 2;
    const cy = clampedRect.top + clampedRect.height / 2;

    let placement: Placement = current.preferredSide;
    if (placement === 'right' && clampedRect.right + gap + bubbleW > vw - pad) {
      placement = clampedRect.bottom + gap + bubbleH <= vh - pad ? 'bottom' : 'top';
    }
    if (placement === 'bottom' && clampedRect.bottom + gap + bubbleH > vh - pad) {
      placement = clampedRect.top - gap - bubbleH >= pad ? 'top' : 'center';
    }
    if (placement === 'top' && clampedRect.top - gap - bubbleH < pad) {
      placement = clampedRect.bottom + gap + bubbleH <= vh - pad ? 'bottom' : 'center';
    }
    if (placement === 'left' && clampedRect.left - gap - bubbleW < pad) {
      placement = 'bottom';
    }

    let top = Math.round((vh - bubbleH) / 2);
    let left = Math.round((vw - bubbleW) / 2);
    let arrowOffset = 48;

    if (placement === 'right') {
      left = clamp(clampedRect.right + gap, pad, vw - bubbleW - pad);
      top = clamp(cy - bubbleH / 2, pad, vh - bubbleH - pad);
      arrowOffset = clamp(cy - top, 28, bubbleH - 36);
    } else if (placement === 'left') {
      left = clamp(clampedRect.left - gap - bubbleW, pad, vw - bubbleW - pad);
      top = clamp(cy - bubbleH / 2, pad, vh - bubbleH - pad);
      arrowOffset = clamp(cy - top, 28, bubbleH - 36);
    } else if (placement === 'bottom') {
      top = clamp(clampedRect.bottom + gap, pad, vh - bubbleH - pad);
      left = clamp(cx - bubbleW / 2, pad, vw - bubbleW - pad);
      arrowOffset = clamp(cx - left, 28, bubbleW - 36);
    } else if (placement === 'top') {
      top = clamp(clampedRect.top - gap - bubbleH, pad, vh - bubbleH - pad);
      left = clamp(cx - bubbleW / 2, pad, vw - bubbleW - pad);
      arrowOffset = clamp(cx - left, 28, bubbleW - 36);
    }

    setBubbleStyle({ top: Math.round(top), left: Math.round(left), placement, arrowOffset: Math.round(arrowOffset) });
  }, [current]);

  useLayoutEffect(() => {
    measure();
    const raf = window.requestAnimationFrame(measure);
    const t = window.setTimeout(measure, 220);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [measure]);

  const renderStepCopy = () => {
    if (current.id === 'suite') {
      return (
        <>
          <p>
            Đây là thanh <strong>MUSUBI SUITE</strong> gồm 5 thế giới ngang hàng. <strong>AniMatch</strong> học gu của bạn trước, rồi mở
            khóa 4 thế giới <strong>YomiMatch · OtoMatch · PlayMatch · TabiMatch</strong> (đang có ổ khóa).
          </p>
          <div className="manga-note">
            <Lock size={13} strokeWidth={2} />
            <span>Cần Like ít nhất 1 bộ Anime đầu tiên để mở khóa toàn bộ 4 app còn lại!</span>
          </div>
        </>
      );
    }
    if (current.id === 'swipe-nav') {
      return (
        <>
          <p>
            Bấm vào <strong>Swipe Mode</strong> để lướt thẻ gợi ý 0ms theo đúng Anime DNA bạn vừa tạo ở bước Onboarding:
          </p>
          <div className="manga-keys">
            <span>
              <b>→</b> Like
            </span>
            <span>
              <b>←</b> Pass
            </span>
            <span>
              <b>↑</b> Watched
            </span>
            <span>
              <b>↓</b> Chi tiết
            </span>
          </div>
        </>
      );
    }
    if (current.id === 'first-like') {
      return (
        <>
          <p>
            Ngay tại đây, hãy quẹt phải hoặc bấm nút <strong>Like</strong> cho bộ Anime đầu tiên bạn thấy hợp mắt (hoặc tìm ở{' '}
            <strong>Discover</strong>).
          </p>
          <div className={'manga-status ' + (hasLikedAnime ? 'ok' : 'lock')}>
            {hasLikedAnime ? <Unlock size={15} strokeWidth={2} /> : <Lock size={15} strokeWidth={2} />}
            <span>
              {hasLikedAnime
                ? `Đã mở khóa 4 thế giới Musubi (${likedCount} Anime đã Like)!`
                : 'Tiến độ mở khóa: 0/1 Anime đã Like — hoàn thành bước cơ bản để bắt đầu ngay.'}
            </span>
          </div>
        </>
      );
    }
    if (current.id === 'account') {
      return (
        <>
          <p>
            Bấm vào <strong>Account Profile</strong> để mở trung tâm tài khoản gồm 2 tab: <strong>My Library</strong> (5 mục poster đứng:
            Anime · Manga/LN · Âm Nhạc · VN · Địa điểm + <em>Pick 1 Tonight</em> + tạo <em>Folder/Playlist</em> riêng) và{' '}
            <strong>Preferences</strong> (upload Avatar từ máy, Bio, gu thưởng thức).
          </p>
        </>
      );
    }
    return (
      <>
        <p>
          Trên thanh Topbar này bạn có thể đổi nhanh <strong>Theme giao diện</strong> (<em>Dark · Light · Bauhaus · Washi · Matcha</em>),
          bật/tắt <strong>18+ NSFW</strong>, và bấm nút <strong>Hướng dẫn (?)</strong> ngay cạnh chế độ người dùng để xem lại bất kỳ lúc
          nào!
        </p>
      </>
    );
  };

  return (
    <div className="manga-tour-layer" role="dialog" aria-modal="true" aria-label="Hướng dẫn cầm tay chỉ việc Project Musubi">
      {targetRect ? (
        <motion.div
          className="manga-spotlight"
          initial={false}
          animate={{
            top: targetRect.top - 6,
            left: targetRect.left - 6,
            width: targetRect.width + 12,
            height: targetRect.height + 12,
          }}
          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
        />
      ) : (
        <div className="manga-dim-fallback" />
      )}

      <motion.div
        key={current.id}
        className={`manga-bubble placement-${bubbleStyle.placement}`}
        style={{
          top: bubbleStyle.top,
          left: bubbleStyle.left,
          ['--tail-offset' as string]: `${bubbleStyle.arrowOffset}px`,
        }}
        initial={{ opacity: 0, scale: 0.94, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <div className="manga-bubble-head">
          <div className="manga-badges">
            <span className="manga-sfx">{current.sfx}</span>
            <span className="manga-step-tag">
              {current.isAdvanced ? 'NÂNG CAO' : 'CƠ BẢN'} · {stepIdx + 1}/{STEPS.length}
            </span>
          </div>
          {replayMode && onCloseReplay && (
            <button type="button" className="manga-close" onClick={onCloseReplay} aria-label="Đóng">
              <X size={14} strokeWidth={2.2} />
            </button>
          )}
        </div>

        <h3 className="manga-title">{current.title}</h3>
        <div className="manga-content">{renderStepCopy()}</div>

        <div className="manga-pips">
          {STEPS.map((s, idx) => (
            <span
              key={s.id}
              className={'manga-pip ' + (idx === stepIdx ? 'active' : idx < stepIdx ? 'done' : '') + (s.isAdvanced ? ' adv' : '')}
            />
          ))}
        </div>

        <div className="manga-actions">
          <div className="manga-actions-left">
            {stepIdx > 0 && (
              <button type="button" className="manga-btn ghost" onClick={() => setStepIdx((i) => Math.max(0, i - 1))}>
                <ArrowLeft size={13} strokeWidth={2} /> Lùi
              </button>
            )}
          </div>
          <div className="manga-actions-right">
            {canSkipAdvanced && stepIdx < STEPS.length - 1 && (
              <button type="button" className="manga-btn ghost" onClick={() => onComplete(!hasLikedAnime)}>
                Bỏ qua nâng cao
              </button>
            )}
            {stepIdx < STEPS.length - 1 ? (
              <button type="button" className="manga-btn solid" onClick={() => setStepIdx((i) => i + 1)}>
                {stepIdx === BASIC_LAST_INDEX ? 'Xem nâng cao' : 'Tiếp'} <ArrowRight size={13} strokeWidth={2} />
              </button>
            ) : (
              <button type="button" className="manga-btn solid" onClick={() => onComplete(!hasLikedAnime)}>
                <Sparkles size={13} strokeWidth={2} /> {hasLikedAnime ? 'Hoàn tất' : 'Đi Like ngay'}
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
