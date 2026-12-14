import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Database, History, Palette, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { DisplayLanguage } from '../lib/i18n';

export type ChangelogCategory = 'all' | 'feature' | 'data' | 'ui' | 'security';

interface ChangelogEntry {
  version: string;
  date: string;
  tag: Exclude<ChangelogCategory, 'all'>;
  titleVi: string;
  titleEn: string;
  itemsVi: string[];
  itemsEn: string[];
}

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: 'v1.2.0',
    date: '14/12/2026',
    tag: 'feature',
    titleVi: 'Lapsed Catch-Up: Tóm tắt chia theo Story Arc, Điểm neo trí nhớ & Bộ lọc Manhwa/Manhua',
    titleEn: 'Lapsed Catch-Up: Arc-by-Arc Recaps, Memory Anchor Checkpoints & Manhwa/Manhua Support',
    itemsVi: [
      'Bổ sung mục "Tiến độ & Tóm tắt theo Arc (Lapsed Catch-Up)" trong hồ sơ Anime, YomiMatch và My Library: tự động kéo & cache Story Arc từ Wiki kết hợp đóng góp cộng đồng, hiển thị bối cảnh mở đầu không spoil và ẩn kín phần tóm tắt diễn biến theo từng Arc để bấm mở khi cần.',
      'Thêm "Điểm neo trí nhớ (Memory Anchor)" lưu số chương/tập đang dừng, Arc hiện tại, trạng thái (Đang theo dõi / Tạm nghỉ / Hoàn thành / Drop) và ghi chú 1 dòng, tự động tính số chương/tập mới ra kể từ lần đọc cuối.',
      'Thêm dải "Lapsed Catch-Up · Đọc & Xem tiếp" và badge tiến độ ngay trong My Library cho cả Anime và Manga/Manhwa/Manhua.',
      'Mở rộng YomiMatch với 2 lát cắt AniList chuyên biệt cho Manhwa (Hàn Quốc · KR) và Manhua (Trung Quốc · CN) cùng bộ lọc riêng (Tất cả / Manga JP / Manhwa KR / Manhua CN / Light Novel).',
    ],
    itemsEn: [
      'Added "Progress & Arc-by-Arc Recap (Lapsed Catch-Up)" to Anime, YomiMatch, and My Library dossiers: auto-fetches & caches Wiki Story Arcs merged with Community Arc contributions, showing a spoiler-safe opening premise while keeping full arc summaries collapsed behind click-to-reveal.',
      'Added "Memory Anchor Checkpoints" to track chapter/episode stopped at, current arc, status (In Progress / On-Hold / Completed / Dropped), and a quick 1-line memory note with automatic catch-up delta counts.',
      'Added a dedicated "Lapsed Catch-Up" resume strip and progress chips directly inside My Library for both Anime and Manga/Manhwa/Manhua.',
      'Expanded YomiMatch with dedicated Manhwa (KR) and Manhua (CN) AniList slices plus origin filter chips (All / Manga JP / Manhwa KR / Manhua CN / Light Novel).',
    ],
  },
  {
    version: 'v1.1.0',
    date: '13/12/2026',
    tag: 'feature',
    titleVi: 'Xem chi tiết 5 thế giới trong My Library, New Profile, Bảo mật OTP 6 số & reCAPTCHA',
    titleEn: 'Full 5-World Library Inspector, New Profile Reset, 6-Digit Gmail OTP & reCAPTCHA',
    itemsVi: [
      'My Library hỗ trợ nhấp chuột trái xem đầy đủ hồ sơ chi tiết cho cả Manga/Light Novel, Âm nhạc (nghe thử 30s & lời bài hát), Visual Novel (VNDB dossier đầy đủ) và Địa điểm (Street View & Bản đồ) tương tự Anime.',
      'Thêm nút Tạo hồ sơ mới (New Profile) trong Preferences kèm hộp thoại cảnh báo không thể hoàn tác để khởi tạo lại Taste DNA từ đầu.',
      'Tách biệt hoàn toàn Tài khoản Google và Tài khoản Web (kể cả khi dùng cùng một Gmail), bổ sung xác minh mã 6 chữ số gửi về Gmail và bước xác minh reCAPTCHA khi đăng nhập.',
      'Tích hợp thuật toán giải thích gợi ý SEER-Greedy từ đánh giá thực tế, thẻ Nhân vật & Mối quan hệ không spoiler, 2 theme mới (Neo Brutalism & Manga Screentone), cùng màn hình thông báo cập nhật hiện 1 lần duy nhất.',
    ],
    itemsEn: [
      'Left-click any saved Manga/Light Novel, Music track (30s preview & lyrics), Visual Novel (full VNDB dossier), or Pilgrimage Spot (Street View & Map) in My Library to inspect full details just like Anime.',
      'Added a New Profile button inside Preferences with an irreversible warning dialog to reset Taste DNA and restart onboarding cleanly.',
      'Separated Google Accounts and Web Accounts completely (even when sharing the same Gmail), added 6-digit Gmail OTP verification, and added reCAPTCHA checks on login.',
      'Added SEER-Greedy review-backed explanations, spoiler-free Characters & Early Relationships, Neo Brutalism & Manga Screentone themes, and a one-time What’s New release modal.',
    ],
  },
  {
    version: 'v1.0.5',
    date: '08/12/2026',
    tag: 'feature',
    titleVi: 'Đa ngôn ngữ toàn trang, Changelog trên Sidebar & Topbar tinh gọn',
    titleEn: 'Full-App Language Switcher, Sidebar Changelog & Decluttered Topbar',
    itemsVi: [
      'Di chuyển bộ chọn ngôn ngữ hiển thị (Default / English / Tiếng Việt) sang góc trên cùng bên phải Topbar, đồng thời loại bỏ công tắc 18+ và nút Đăng xuất thừa trên Topbar (đã có trong Account Profile → Preferences).',
      'Mở rộng bộ dịch English & Tiếng Việt áp dụng cho toàn bộ nội dung trong các tab, nút bấm, bộ lọc, modal và hướng dẫn (giữ nguyên tên tác phẩm gốc).',
      'Chuyển mục Changelog thành trang riêng ngay dưới khối Musubi Suite trên thanh Sidebar dọc để theo dõi mọi cập nhật.',
      'Mở rộng kho Manga & Light Novel trong YomiMatch lên 3 lát cắt song song từ AniList (tối đa 220+ tác phẩm & 40 bản chuyển thể Knowledge Graph) và dọn gọn các tab thư viện trùng lặp.',
    ],
    itemsEn: [
      'Placed the Display Language selector (Default / English / Tiếng Việt) at the top-right of the Topbar and removed redundant 18+ NSFW & Sign Out buttons (available in Preferences).',
      'Expanded English & Vietnamese translation across all in-page tabs, buttons, filters, modals, and tutorials while preserving original media titles.',
      'Added a dedicated Changelog page right below Musubi Suite in the left Sidebar.',
      'Expanded YomiMatch with 3 parallel AniList slices (up to 220+ Manga/Light Novels and 40 Knowledge Graph adaptations) and removed redundant saved tabs.',
    ],
  },
  {
    version: 'v1.0.4',
    date: '08/12/2026',
    tag: 'security',
    titleVi: 'Siết bảo mật Cloud, Thu gọn Sidebar & Nền tảng Open-Source',
    titleEn: 'Security Hardening, Collapsible Sidebar & Open-Source Ready',
    itemsVi: [
      'Xác thực Google Sign-In bằng chữ ký mật mã RS256 JWKS của Google, chống CSRF qua Origin/Sec-Fetch-Site, thêm CSP/HSTS và thu hồi session cũ khi đổi mật khẩu.',
      'Kiểm tra magic bytes nhị phân cho ảnh Avatar tải lên (chỉ cho phép PNG/JPEG/WebP, chặn SVG XSS).',
      'Thêm nút thu gọn/mở rộng thanh Sidebar dọc (72px compact rail) và đưa mục con của phân hệ đang mở lên trên Musubi Suite.',
      'Sửa khung poster Manga/Light Novel trong YomiMatch hiển thị đúng tỷ lệ gốc, không còn bị cắt dọc.',
      'Bổ sung pipeline tự động làm giàu các thể loại/theme dưới 100 bộ qua GitHub Actions → Neon PostgreSQL.',
    ],
    itemsEn: [
      'Upgraded Google Sign-In to local RS256 JWKS signature verification, added Origin/Sec-Fetch-Site CSRF guards, CSP/HSTS headers, and session revocation on password change.',
      'Validated binary magic bytes on uploaded avatars (PNG/JPEG/WebP only, blocking SVG XSS).',
      'Added a collapsible left sidebar (72px icon rail) and placed active app sub-navigation above Musubi Suite.',
      'Fixed YomiMatch swipe cover sizing to preserve original poster aspect ratios without cropping.',
      'Added Cloud Sparse Genre & Theme backfill pipeline via GitHub Actions.',
    ],
  },
  {
    version: 'v1.0.3',
    date: '08/12/2026',
    tag: 'data',
    titleVi: 'Nâng cấp Knowledge Graph & Tutorial Kéo Thả Tương Tác',
    titleEn: 'Knowledge Graph Batching & Interactive Click-Through Tutorial',
    itemsVi: [
      'Sửa truy vấn Knowledge Graph sang Page(idMal_in) kèm fallback nhẹ để lấy bản gốc từ tối đa 12–15 Anime đã thích mà không bị lỗi query complexity.',
      'Thêm nút "+" lưu thẳng Manga/Light Novel từ Knowledge Graph & Collaborative Filtering vào My Library.',
      'Nâng cấp Manga Speech-Bubble Tutorial: cho phép thao tác xuyên vùng sáng, tự chờ thao tác thật, kéo di chuyển bubble và hướng dẫn riêng cho từng phân hệ.',
    ],
    itemsEn: [
      'Switched Knowledge Graph AniList queries to Page(idMal_in) batching with a lightweight fallback for up to 12–15 seed anime.',
      'Added quick "+" save buttons directly on YomiMatch Knowledge Graph & CF cards.',
      'Upgraded the Manga Speech-Bubble Tutorial with click-through spotlighting, live action detection, draggable bubble, and per-app walkthroughs.',
    ],
  },
  {
    version: 'v1.0.2',
    date: '07/12/2026',
    tag: 'ui',
    titleVi: 'Chuẩn hóa Color Theory cho 5 Theme & Exclude Tags',
    titleEn: 'Color-Theory Contrast Across 5 Themes & Exclude Tags',
    itemsVi: [
      'Cân chỉnh độ tương phản WCAG theo bảng màu từng theme (Midnight Atelier, Studio Light, Bauhaus, Kyoto Washi, Matcha Dusk) cho PlayMatch, OtoMatch, Vibe Radar và Topbar.',
      'Thêm Exclude Tags (loại trừ thể loại & mô típ không mong muốn) vào Account Profile → Preferences và bộ lọc Engine.',
      'Sửa lỗi tràn chữ Staff và đè tiêu đề song ngữ trong PlayMatch Dossier Modal.',
    ],
    itemsEn: [
      'Calibrated theme-harmonized contrast across all 5 themes for PlayMatch, OtoMatch, Vibe Radar, and Topbar.',
      'Added Exclude Tags filtering to Account Profile → Preferences and the recommendation engine.',
      'Fixed Staff role wrapping and bilingual heading alignment in PlayMatch Dossier Modal.',
    ],
  },
  {
    version: 'v1.0.0',
    date: '07/12/2026',
    tag: 'feature',
    titleVi: 'Project Musubi 1.0 — Hệ sinh thái 5 Thế giới Hợp nhất',
    titleEn: 'Project Musubi 1.0 — Unified 5-World Cultural Ecosystem',
    itemsVi: [
      'Hợp nhất AniMatch, YomiMatch, OtoMatch, PlayMatch và TabiMatch vào giao diện Multi-App ngang hàng với điều hướng Hash Routing.',
      'Đăng ký / Đăng nhập Email & Google bằng HttpOnly Session Cookie (loại bỏ hoàn toàn localStorage auth).',
      'Xây dựng Account Profile với My Library 5 phân hệ poster đứng, Pick 1 Tonight riêng từng mục, Folder & Playlist tùy chỉnh và Upload Avatar trực tiếp từ máy.',
    ],
    itemsEn: [
      'Unified AniMatch, YomiMatch, OtoMatch, PlayMatch, and TabiMatch into a single multi-app shell with hash routing.',
      'Added Email/Password and Google authentication backed by HttpOnly session cookies.',
      'Built Account Profile with a 5-domain poster Library, per-domain Pick 1 Tonight, custom Folders/Playlists, and local Avatar upload.',
    ],
  },
];

export const LATEST_CHANGELOG_VERSION = CHANGELOG_ENTRIES[0].version;

function ChangelogContent({
  lang,
  onClose,
}: {
  lang: DisplayLanguage;
  onClose?: () => void;
}) {
  const [filter, setFilter] = useState<ChangelogCategory>('all');
  const isEn = lang === 'en';

  const visible = useMemo(
    () => (filter === 'all' ? CHANGELOG_ENTRIES : CHANGELOG_ENTRIES.filter((e) => e.tag === filter)),
    [filter]
  );

  const badgeIcon = (tag: Exclude<ChangelogCategory, 'all'>) => {
    if (tag === 'feature') return <Sparkles size={11} />;
    if (tag === 'data') return <Database size={11} />;
    if (tag === 'ui') return <Palette size={11} />;
    return <ShieldCheck size={11} />;
  };

  return (
    <>
      <div className="changelog-head">
        <div>
          <span className="kicker">
            <History size={12} strokeWidth={1.6} /> PROJECT MUSUBI · RELEASE NOTES
          </span>
          <h2>{isEn ? 'Changelog & Updates' : 'Nhật ký cập nhật (Changelog)'}</h2>
          <p className="muted" style={{ margin: '6px 0 0', fontSize: 13 }}>
            {isEn
              ? 'Track every feature release, data enrichment, UI refinement, and security upgrade across Project Musubi.'
              : 'Theo dõi toàn bộ tính năng mới, nâng cấp dữ liệu, tối ưu giao diện và cải tiến bảo mật của Project Musubi.'}
          </p>
        </div>
        {onClose && (
          <button type="button" className="quiet changelog-close" onClick={onClose} aria-label="Đóng">
            <X size={16} strokeWidth={1.8} />
          </button>
        )}
      </div>

      <div className="changelog-filters" role="tablist" aria-label="Lọc loại cập nhật">
        {(
          [
            ['all', isEn ? 'All' : 'Tất cả'],
            ['feature', isEn ? 'Features' : 'Tính năng'],
            ['data', isEn ? 'Data & Engine' : 'Dữ liệu'],
            ['ui', isEn ? 'UI / UX' : 'Giao diện'],
            ['security', isEn ? 'Security' : 'Bảo mật'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={filter === key}
            className={'chip mini ' + (filter === key ? 'picked' : '')}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="changelog-list">
        {visible.map((entry) => (
          <article key={entry.version} className="changelog-card">
            <div className="changelog-card-meta">
              <span className="changelog-ver">{entry.version}</span>
              <span className={`changelog-tag tag-${entry.tag}`}>
                {badgeIcon(entry.tag)} {entry.tag.toUpperCase()}
              </span>
              <span className="changelog-date">{entry.date}</span>
            </div>
            <h3>{isEn ? entry.titleEn : entry.titleVi}</h3>
            <ul>
              {(isEn ? entry.itemsEn : entry.itemsVi).map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </>
  );
}

/** Dedicated full-page Changelog view rendered inside the main workspace. */
export function ChangelogPage({ lang }: { lang: DisplayLanguage }) {
  return (
    <section className="changelog-page" data-no-auto-translate="true">
      <ChangelogContent lang={lang} />
    </section>
  );
}

export function ChangelogModal({
  lang,
  onClose,
}: {
  lang: DisplayLanguage;
  onClose: () => void;
}) {
  const isEn = lang === 'en';
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="changelog-backdrop" role="dialog" aria-modal="true" aria-label="What's New" onClick={onClose} data-no-auto-translate="true">
      <motion.div
        className="changelog-modal"
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.18 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="changelog-once-banner">
          <Sparkles size={13} strokeWidth={1.7} />
          <span>
            {isEn
              ? `New Update ${LATEST_CHANGELOG_VERSION} · Shown once — won’t appear again after closing.`
              : `Bản cập nhật mới ${LATEST_CHANGELOG_VERSION} · Chỉ hiển thị một lần duy nhất, sau khi tắt sẽ không hiện lại.`}
          </span>
        </div>
        <ChangelogContent lang={lang} onClose={onClose} />
        <div className="changelog-modal-footer">
          <button type="button" className="primary" onClick={onClose}>
            <Check size={14} strokeWidth={1.8} /> {isEn ? 'Got it, close' : 'Đã hiểu, đóng thông báo'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
