import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Flame,
  Gamepad2,
  Heart,
  Lock,
  MapPin,
  Music,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';

interface TutorialWalkthroughProps {
  hasLikedAnime: boolean;
  likedCount: number;
  replayMode?: boolean;
  onComplete: (goToSwipe: boolean) => void;
  onCloseReplay?: () => void;
}

const TOTAL_STEPS = 5;
const BASIC_LAST_INDEX = 2; // Steps 0, 1, 2 are mandatory basic steps; 3, 4 are skippable advanced steps.

export function TutorialWalkthrough({
  hasLikedAnime,
  likedCount,
  replayMode = false,
  onComplete,
  onCloseReplay,
}: TutorialWalkthroughProps) {
  const [step, setStep] = useState(0);
  const isAdvanced = step > BASIC_LAST_INDEX;
  const canSkipAdvanced = step >= BASIC_LAST_INDEX;

  return (
    <motion.div
      className="tutorial-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Hướng dẫn sử dụng Project Musubi"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="tutorial-modal"
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10 }}
        transition={{ duration: 0.2 }}
      >
        <div className="tutorial-top">
          <div>
            <span className="auth-eyebrow">
              {isAdvanced ? 'PHẦN NÂNG CAO (CÓ THỂ BỎ QUA)' : 'HƯỚNG DẪN CƠ BẢN (BẮT BUỘC LẦN ĐẦU)'} · BƯỚC {step + 1}/{TOTAL_STEPS}
            </span>
            <div className="tutorial-progress">
              {Array.from({ length: TOTAL_STEPS }, (_, idx) => (
                <span
                  key={idx}
                  className={
                    'tutorial-pip ' +
                    (idx === step ? 'current' : idx < step ? 'done' : '') +
                    (idx > BASIC_LAST_INDEX ? ' advanced' : '')
                  }
                />
              ))}
            </div>
          </div>
          {replayMode && onCloseReplay && (
            <button type="button" className="auth-close-btn" onClick={onCloseReplay} aria-label="Đóng hướng dẫn">
              <X size={16} strokeWidth={1.5} />
            </button>
          )}
        </div>

        <div className="tutorial-body">
          {step === 0 && (
            <div className="tutorial-step">
              <h2>Chào mừng đến với Project Musubi (結び)</h2>
              <p>
                Bạn vừa hoàn tất thiết lập <strong>Anime DNA</strong> ở bước Onboarding. Trong Project Musubi, <strong>AniMatch</strong>{' '}
                là trung tâm học gu thưởng thức của bạn — rồi truyền chính DNA đó sang <strong>4 thế giới văn hóa Nhật Bản</strong> khác:
              </p>
              <div className="tutorial-worlds-grid">
                <div className="tutorial-world-box">
                  <BookOpen size={16} strokeWidth={1.5} />
                  <strong>YomiMatch</strong>
                  <small>Manga &amp; Light Novel</small>
                </div>
                <div className="tutorial-world-box">
                  <Music size={16} strokeWidth={1.5} />
                  <strong>OtoMatch</strong>
                  <small>Âm nhạc Nhật &amp; Sonic Orbit</small>
                </div>
                <div className="tutorial-world-box">
                  <Gamepad2 size={16} strokeWidth={1.5} />
                  <strong>PlayMatch</strong>
                  <small>Visual Novel Console</small>
                </div>
                <div className="tutorial-world-box">
                  <MapPin size={16} strokeWidth={1.5} />
                  <strong>TabiMatch</strong>
                  <small>Hành hương Seichi Junrei</small>
                </div>
              </div>
              <div className="tutorial-callout">
                <Lock size={15} strokeWidth={1.5} />
                <span>
                  <strong>Điều kiện mở khóa 4 app Musubi:</strong> Bạn cần tìm và bấm <strong>Like</strong> ít nhất{' '}
                  <strong>1 bộ Anime</strong> đầu tiên trong AniMatch để hệ thống có tín hiệu gu thực tế trước khi mở khóa 4 thế giới kia.
                </span>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="tutorial-step">
              <h2>Cách sử dụng Swipe Mode 0ms trong AniMatch</h2>
              <p>
                Mỗi thẻ anime hiển thị poster lớn, điểm số, thể loại và lý do phù hợp. Bạn có thể kéo thẻ trực tiếp hoặc dùng nút/phím tắt:
              </p>
              <div className="tutorial-controls-grid">
                <div className="tutorial-ctrl-item accent-like">
                  <strong>→ / Kéo phải · LIKE</strong>
                  <span>Lưu vào thư viện, cộng điểm gu &amp; mở khóa 4 app Project Musubi.</span>
                </div>
                <div className="tutorial-ctrl-item">
                  <strong>← / Kéo trái · PASS</strong>
                  <span>Bỏ qua. Nếu Pass 3 lần liên tiếp, Auto-Pivot sẽ tự đổi hướng gợi ý mới.</span>
                </div>
                <div className="tutorial-ctrl-item">
                  <strong>↑ / Kéo lên · WATCHED</strong>
                  <span>Đánh dấu đã xem — tự mở khóa các phần hậu truyện (Season 2, Movie…).</span>
                </div>
                <div className="tutorial-ctrl-item">
                  <strong>↓ / Bấm thẻ · CHI TIẾT</strong>
                  <span>Xem trailer YouTube, phân tích điểm từng kênh &amp; chuỗi Franchise.</span>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="tutorial-step">
              <h2>Nhiệm vụ đầu tiên: Tìm bộ Anime bạn thích!</h2>
              <p>
                Ngay sau khi kết thúc bước cơ bản này, bạn sẽ được đưa thẳng tới <strong>Swipe Mode</strong> (hoặc bạn cũng có thể dùng{' '}
                <strong>Discover</strong> để tìm tên anime yêu thích rồi bấm <strong>Like</strong>).
              </p>
              <div className={'tutorial-unlock-status ' + (hasLikedAnime ? 'unlocked' : 'locked')}>
                {hasLikedAnime ? <Unlock size={18} strokeWidth={1.5} /> : <Lock size={18} strokeWidth={1.5} />}
                <div>
                  <strong>
                    {hasLikedAnime
                      ? `Đã thỏa điều kiện mở khóa! (${likedCount} anime đã Like)`
                      : 'Trạng thái hiện tại: 0/1 Anime đã Like (4 app Musubi đang khóa)'}
                  </strong>
                  <small>
                    {hasLikedAnime
                      ? 'Cả 4 thế giới YomiMatch, OtoMatch, PlayMatch và TabiMatch đã sẵn sàng trên thanh điều hướng bên trái.'
                      : 'Chỉ cần Like 1 bộ anime bất kỳ, cả 4 thế giới YomiMatch · OtoMatch · PlayMatch · TabiMatch sẽ tự động mở khóa ngay lập tức!'}
                  </small>
                </div>
              </div>
              <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                Bạn đã hoàn thành phần hướng dẫn cơ bản. Bạn có thể <strong>Bỏ qua phần nâng cao</strong> để đi tìm bộ anime đầu tiên ngay,
                hoặc xem tiếp 2 bước nâng cao về Radar, Library &amp; Folder/Playlist.
              </p>
            </div>
          )}

          {step === 3 && (
            <div className="tutorial-step">
              <h2>Nâng cao 1: Vibe Radar, Strict Sequel Gate &amp; Pick 1 Tonight</h2>
              <ul className="tutorial-list">
                <li>
                  <Flame size={15} strokeWidth={1.5} />
                  <div>
                    <strong>Live Vibe Radar:</strong> Ngay cạnh thẻ Swipe có biểu đồ Radar 3 trục (<em>Genre · Theme · Visual</em>) cập
                    nhật theo từng cú quẹt để bạn thấy gu mình dịch chuyển trực tiếp.
                  </div>
                </li>
                <li>
                  <Lock size={15} strokeWidth={1.5} />
                  <div>
                    <strong>Strict Sequel Gate:</strong> Hệ thống tự động chặn các phần Season 2 / Movie hậu truyện nếu bạn chưa đánh dấu
                    phần trước là <code>Watched</code> — tránh spoil tuyệt đối.
                  </div>
                </li>
                <li>
                  <Sparkles size={15} strokeWidth={1.5} />
                  <div>
                    <strong>Pick 1 Tonight (cả 5 thế giới):</strong> Khi phân vân tối nay xem gì, đọc gì, nghe gì hay chơi gì, vào{' '}
                    <strong>Account Profile → My Library</strong> bấm <em>Pick 1 Tonight</em> để chọn nhanh 1 mục (có thể chọn ngay trong
                    từng Folder/Playlist riêng!).
                  </div>
                </li>
              </ul>
            </div>
          )}

          {step === 4 && (
            <div className="tutorial-step">
              <h2>Nâng cao 2: Account Profile &amp; Thư viện 5 phân hệ</h2>
              <ul className="tutorial-list">
                <li>
                  <Compass size={15} strokeWidth={1.5} />
                  <div>
                    <strong>Account Profile (nút tài khoản góc dưới trái / Topbar):</strong> Chứa 2 tab lớn là{' '}
                    <strong>My Library</strong> (chia 5 mục: Anime · Manga/LN · Âm Nhạc · Visual Novel · Địa điểm với poster đứng sắc nét)
                    và <strong>Preferences</strong> (chỉnh Avatar, Bio, mật khẩu &amp; gu thưởng thức).
                  </div>
                </li>
                <li>
                  <Heart size={15} strokeWidth={1.5} />
                  <div>
                    <strong>Tự tạo Folder &amp; Playlist riêng:</strong> Tạo Folder phân loại cho Anime/Manga/VN/Địa điểm và{' '}
                    <strong>Playlist riêng cho OtoMatch</strong>, tự sắp xếp thứ tự theo ý thích và đồng bộ trên mọi thiết bị.
                  </div>
                </li>
              </ul>
              <p className="muted" style={{ fontSize: 12 }}>
                Mẹo: Bạn có thể mở lại hướng dẫn này bất kỳ lúc nào trong <strong>Account Profile → Preferences → Xem lại hướng dẫn</strong>.
              </p>
            </div>
          )}
        </div>

        <div className="tutorial-footer">
          <div className="tutorial-footer-left">
            {step > 0 && (
              <button type="button" className="quiet" onClick={() => setStep((s) => Math.max(0, s - 1))}>
                <ArrowLeft size={14} strokeWidth={1.5} /> Quay lại
              </button>
            )}
          </div>

          <div className="tutorial-footer-right">
            {canSkipAdvanced && step < TOTAL_STEPS - 1 && (
              <button type="button" className="quiet" onClick={() => onComplete(!hasLikedAnime)}>
                Bỏ qua phần nâng cao &amp; Bắt đầu
              </button>
            )}

            {step < TOTAL_STEPS - 1 ? (
              <button type="button" className="primary" onClick={() => setStep((s) => s + 1)}>
                {step === BASIC_LAST_INDEX ? 'Xem phần nâng cao' : 'Tiếp theo'} <ArrowRight size={14} strokeWidth={1.5} />
              </button>
            ) : (
              <button type="button" className="primary" onClick={() => onComplete(!hasLikedAnime)}>
                <Check size={14} strokeWidth={1.5} />{' '}
                {hasLikedAnime ? 'Hoàn tất hướng dẫn' : 'Đi tới Swipe Mode để Like bộ đầu tiên'}
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
