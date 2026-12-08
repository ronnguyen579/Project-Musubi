import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Database, History, Palette, ShieldCheck, Sparkles, X } from 'lucide-react';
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
    version: 'v1.0.5',
    date: '08/12/2026',
    tag: 'feature',
    titleVi: 'Đa ngôn ngữ hiển thị & Changelog trực tiếp',
    titleEn: 'Display Language Switcher & Built-in Changelog',
    itemsVi: [
      'Thêm bộ chọn ngôn ngữ hiển thị ngay trên Topbar: Default (song ngữ biên tập gốc), English và Tiếng Việt, lưu đồng bộ theo tài khoản PostgreSQL.',
      'Thêm mục Changelog trực tiếp trên web để theo dõi lịch sử nâng cấp tính năng, dữ liệu và bảo mật qua từng phiên bản.',
      'Mở rộng kho Manga & Light Novel trong YomiMatch lên 3 lát cắt song song từ AniList (tối đa 220+ tác phẩm & 40 bản chuyển thể Knowledge Graph).',
      'Loại bỏ các tab thư viện trùng lặp (Reading List, Session Tape, Saved & Played) để tập trung toàn bộ vào Account Profile → My Library.',
    ],
    itemsEn: [
      'Added a persistent Display Language selector in the Topbar (Default, English, Tiếng Việt) saved per account in PostgreSQL.',
      'Added an in-app Changelog modal to track feature, data, UI/UX, and security updates across releases.',
      'Expanded YomiMatch with 3 parallel AniList discovery slices (up to 220+ Manga/Light Novels and 40 Knowledge Graph adaptations).',
      'Removed redundant per-app saved tabs in favor of the unified Account Profile → My Library hub.',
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

export function ChangelogModal({
  lang,
  onClose,
}: {
  lang: DisplayLanguage;
  onClose: () => void;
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
    <div className="changelog-backdrop" role="dialog" aria-modal="true" aria-label="Changelog" onClick={onClose}>
      <motion.div
        className="changelog-modal"
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.18 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="changelog-head">
          <div>
            <span className="kicker">
              <History size={12} strokeWidth={1.6} /> PROJECT MUSUBI · RELEASE NOTES
            </span>
            <h2>{isEn ? 'Changelog & Updates' : 'Nhật ký cập nhật (Changelog)'}</h2>
          </div>
          <button type="button" className="quiet changelog-close" onClick={onClose} aria-label="Đóng">
            <X size={16} strokeWidth={1.8} />
          </button>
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
      </motion.div>
    </div>
  );
}
