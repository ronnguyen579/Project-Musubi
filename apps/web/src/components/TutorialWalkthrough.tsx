import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, GripHorizontal, Hand, Lock, Sparkles, Unlock, X } from 'lucide-react';
import { tr, useLanguage } from '../lib/i18n';

export type TourAppId = 'animatch' | 'yomi' | 'oto' | 'play' | 'tabi' | 'account';

export interface TutorialWalkthroughProps {
  activeApp: TourAppId;
  activeSubTab: string;
  hasLikedAnime: boolean;
  likedCount: number;
  replayMode?: boolean;
  onPrepareSubTab?: (app: TourAppId, subTab: string) => void;
  onComplete: (goToSwipe: boolean) => void;
  onCloseReplay?: () => void;
}

type Placement = 'right' | 'bottom' | 'left' | 'top' | 'center';
type WaitMode = 'none' | 'click-target' | 'click-or-next' | 'like-anime';

type StepDef = {
  id: string;
  selector: string;
  preferredSide: Exclude<Placement, 'center'>;
  sfx: string;
  title: string;
  body: string;
  actionHint?: string;
  isAdvanced?: boolean;
  waitMode: WaitMode;
  /** Optional sub-tab inside the SAME activeApp to show automatically before highlighting */
  ensureSubTab?: string;
  /** If user is already on this sub-tab, allow Next button immediately on click-target steps */
  satisfiedWhenSubTab?: string;
  /** Clamp very tall spotlight containers */
  clampTall?: boolean;
  /** Show keyboard shortcuts pill strip */
  showSwipeKeys?: boolean;
};

const APP_TOUR_LABEL: Record<TourAppId, string> = {
  animatch: 'AniMatch',
  yomi: 'YomiMatch',
  oto: 'OtoMatch',
  play: 'PlayMatch',
  tabi: 'TabiMatch',
  account: 'Account Profile',
};

const TOURS: Record<TourAppId, StepDef[]> = {
  animatch: [
    {
      id: 'ani-suite',
      selector: '[data-tour="musubi-suite"]',
      preferredSide: 'right',
      sfx: 'ドーン!',
      title: '5 Thế Giới Của Project Musubi',
      body: 'Đây là thanh chuyển 5 ứng dụng ngang hàng: AniMatch, YomiMatch (Manga/LN), OtoMatch (Âm nhạc), PlayMatch (Visual Novel) và TabiMatch (Địa điểm Nhật Bản). Ban đầu 4 app sau có ổ khóa cho tới khi bạn Like bộ Anime đầu tiên.',
      waitMode: 'none',
    },
    {
      id: 'ani-theme',
      selector: '[data-tour="topbar-theme"]',
      preferredSide: 'bottom',
      sfx: 'パッ!',
      title: 'Chọn Giao Diện (Theme) Yêu Thích',
      body: 'Bạn có thể đổi ngay giữa 7 chủ đề: Midnight Atelier, Studio Light, Bauhaus Construct, Kyoto Washi, Matcha Dusk, Neo Brutalism và Manga Screentone. Hãy thử bấm trực tiếp vào ô chọn Theme bên trên (hoặc bấm Tiếp theo nếu giữ nguyên).',
      actionHint: 'Thử bấm vào ô chọn Theme ngay trong vùng khoanh sáng',
      waitMode: 'click-or-next',
    },
    {
      id: 'ani-help',
      selector: '[data-tour="topbar-help"]',
      preferredSide: 'bottom',
      sfx: 'ピカッ!',
      title: 'Hướng Dẫn Riêng Cho Từng Mục',
      body: 'Bất cứ lúc nào cần xem lại hướng dẫn của YomiMatch, OtoMatch, PlayMatch, TabiMatch hay Account Profile, chỉ cần bấm nút "? Hướng dẫn" này — hệ thống sẽ hướng dẫn đúng trang bạn đang đứng, không tự kéo về AniMatch.',
      waitMode: 'none',
    },
    {
      id: 'ani-swipe-nav',
      selector: '[data-tour="subnav-animatch-swipe"]',
      preferredSide: 'right',
      sfx: 'シュッ!',
      title: 'Bấm Vào Swipe Mode',
      body: 'Đây là khu vực quẹt thẻ gợi ý tốc độ 0ms theo đúng Anime DNA bạn vừa chọn ở Onboarding. Hãy bấm trực tiếp vào nút "Swipe Mode" trong vùng khoanh sáng để tiếp tục!',
      actionHint: 'Bấm trực tiếp vào "Swipe Mode" bên trái để qua bước tiếp theo',
      waitMode: 'click-target',
      satisfiedWhenSubTab: 'swipe',
    },
    {
      id: 'ani-swipe-card',
      selector: '[data-tour="swipe-deck"]',
      preferredSide: 'right',
      sfx: 'ズバッ!',
      title: 'Cách Đọc Thẻ Gợi Ý & Phím Tắt',
      body: 'Mỗi thẻ hiển thị điểm MAL, % khớp DNA, thể loại và mô típ. Bạn có thể kéo thẻ trực tiếp hoặc dùng 4 phím mũi tên trên bàn phím:',
      waitMode: 'none',
      ensureSubTab: 'swipe',
      showSwipeKeys: true,
    },
    {
      id: 'ani-first-like',
      selector: '[data-tour="swipe-actions"]',
      preferredSide: 'top',
      sfx: 'キラッ!',
      title: 'Nhiệm Vụ: Like Bộ Anime Đầu Tiên',
      body: 'Hãy thao tác thật ngay bây giờ: bấm nút Like (trái tim / mũi tên phải) hoặc quẹt phải cho 1 bộ Anime hợp gu. Ngay khi bạn Like, hệ thống sẽ học Taste DNA và MỞ KHÓA toàn bộ 4 app Musubi!',
      actionHint: 'Bấm nút Like (→) trong vùng sáng để hoàn thành nhiệm vụ & tự động qua bước',
      waitMode: 'like-anime',
      ensureSubTab: 'swipe',
    },
    {
      id: 'ani-vibe-radar',
      selector: '[data-tour="vibe-radar"]',
      preferredSide: 'left',
      sfx: 'グッ!',
      title: 'Biểu Đồ Vibe Radar Thời Gian Thực',
      body: 'Mỗi lượt Like / Pass của bạn cập nhật ngay lên Vibe Radar với 3 góc nhìn: Genre Radar, Theme Radar và Visual Radar. Bạn có thể bấm chuyển giữa 3 tab ngay trong biểu đồ.',
      actionHint: 'Thử bấm đổi tab Genre / Theme / Visual trên biểu đồ',
      waitMode: 'click-or-next',
      ensureSubTab: 'swipe',
    },
    {
      id: 'ani-discover-nav',
      selector: '[data-tour="subnav-animatch-discover"]',
      preferredSide: 'right',
      sfx: 'カチッ!',
      title: 'Chuyển Sang Tab Discover',
      body: 'Ngoài quẹt thẻ, tab Discover cho phép bạn duyệt toàn bộ kho >13.000 Anime với bộ lọc chi tiết. Hãy bấm trực tiếp vào "Discover" bên trái!',
      actionHint: 'Bấm trực tiếp vào "Discover" bên trái để chuyển sang bước kế tiếp',
      waitMode: 'click-target',
      satisfiedWhenSubTab: 'discover',
    },
    {
      id: 'ani-discover-filters',
      selector: '[data-tour="discover-filters"]',
      preferredSide: 'bottom',
      sfx: 'サッ!',
      title: 'Nâng Cao: Lọc Sâu & Tìm Kiếm Kho Anime',
      body: 'Tại đây bạn có thể tìm tên phim, sắp xếp theo Top Rated / Popular / Newest, lọc theo Thể loại, Mô típ, Định dạng và Thời kỳ phát hành.',
      actionHint: 'Thử bấm vào ô tìm kiếm hoặc bộ lọc trong vùng sáng',
      isAdvanced: true,
      waitMode: 'click-or-next',
      ensureSubTab: 'discover',
    },
    {
      id: 'ani-account',
      selector: '[data-tour="account-profile"]',
      preferredSide: 'right',
      sfx: 'ジャーン!',
      title: 'Nâng Cao: Account Profile & 5-Domain Library',
      body: 'Mở Account Profile ở góc dưới bên trái để xem Thư viện hợp nhất 5 phân hệ (kèm Pick 1 Tonight & Folder/Playlist riêng), đổi Avatar tải từ máy và thiết lập Exclude Tags (loại trừ tag không thích).',
      isAdvanced: true,
      waitMode: 'none',
    },
  ],

  yomi: [
    {
      id: 'yomi-subnav',
      selector: '[data-tour="subnav-group"]',
      preferredSide: 'right',
      sfx: 'ドーン!',
      title: '2 Không Gian Của YomiMatch',
      body: 'YomiMatch chuyển hóa Anime DNA của bạn sang Manga & Light Novel với 2 chế độ ở thanh trái: Swipe & Blind Hook (lướt thẻ không spoiler) và Catalog & Graph (đồ thị chuyển thể + đề xuất cộng đồng). Mục đã lưu nằm ngay trong Account Profile → My Library.',
      waitMode: 'none',
    },
    {
      id: 'yomi-catalog-nav',
      selector: '[data-tour="subnav-yomi-catalog"]',
      preferredSide: 'right',
      sfx: 'カチッ!',
      title: 'Mở Catalog & Knowledge Graph',
      body: 'Hãy bấm trực tiếp vào "Catalog & Graph" để xem các bản Manga / Light Novel gốc liên kết trực tiếp với những Anime bạn đã Like.',
      actionHint: 'Bấm vào "Catalog & Graph" trong vùng sáng',
      waitMode: 'click-target',
      satisfiedWhenSubTab: 'catalog',
    },
    {
      id: 'yomi-filter',
      selector: '[data-tour="yomi-controls"]',
      preferredSide: 'bottom',
      sfx: 'パッ!',
      title: 'Lọc Nhanh Theo Định Dạng',
      body: 'Chuyển nhanh giữa Tất cả, chỉ Manga, hoặc chỉ Light Novel ngay tại thanh lọc này.',
      actionHint: 'Thử bấm 1 nút lọc định dạng trong vùng sáng',
      waitMode: 'click-or-next',
      ensureSubTab: 'catalog',
    },
    {
      id: 'yomi-kg',
      selector: '[data-tour="yomi-kg"]',
      preferredSide: 'bottom',
      sfx: 'キラッ!',
      title: 'Knowledge Graph Từ Anime Đã Thích',
      body: 'Hệ thống truy vết các cạnh SOURCE / ADAPTATION / SPIN-OFF / SEQUEL từ tối đa 6 bộ Anime bạn đã Like gần nhất để gom toàn bộ bản truyện gốc & phần mở rộng về đây.',
      waitMode: 'none',
      ensureSubTab: 'catalog',
      clampTall: true,
    },
    {
      id: 'yomi-quick-add',
      selector: '[data-tour="yomi-quick-add"]',
      preferredSide: 'right',
      sfx: 'ポンッ!',
      title: 'Thao Tác: Bấm Nút "+" Lưu Thẳng Vào My Library',
      body: 'Trên góc dưới ảnh bìa mỗi bộ truyện ở cả Knowledge Graph và Collaborative Filtering đều có nút "+". Hãy thử bấm trực tiếp vào nút "+" đang sáng để thêm ngay bộ này vào My Library!',
      actionHint: 'Bấm trực tiếp nút "+" trên poster để lưu vào My Library',
      waitMode: 'click-or-next',
      ensureSubTab: 'catalog',
    },
    {
      id: 'yomi-collab',
      selector: '[data-tour="yomi-collab"]',
      preferredSide: 'top',
      sfx: 'ズバッ!',
      title: 'Collaborative Filtering & Đề Xuất Cộng Đồng',
      body: 'Kết hợp lượt đề xuất thật từ độc giả AniList và độ tương đồng User-KNN. Bấm vào bất kỳ bìa truyện nào để đọc Reader Reviews và mở liên kết đọc chính thức.',
      waitMode: 'none',
      ensureSubTab: 'catalog',
      clampTall: true,
    },
    {
      id: 'yomi-swipe-nav',
      selector: '[data-tour="subnav-yomi-swipe"]',
      preferredSide: 'right',
      sfx: 'シュッ!',
      title: 'Thử Chế Độ Swipe & Blind Hook',
      body: 'Bấm vào "Swipe & Blind Hook" để đọc 1 câu dẫn không spoiler và quẹt chọn truyện như AniMatch — mỗi lượt quẹt sẽ tự tinh chỉnh Reading Radar của riêng bạn.',
      actionHint: 'Bấm vào "Swipe & Blind Hook" để chuyển sang quẹt thẻ',
      waitMode: 'click-or-next',
    },
  ],

  oto: [
    {
      id: 'oto-subnav',
      selector: '[data-tour="subnav-group"]',
      preferredSide: 'right',
      sfx: 'ドーン!',
      title: '2 Chế Độ Nghe Nhạc OtoMatch',
      body: 'OtoMatch gợi ý nhạc Nhật / OST / J-Rock / City Pop hợp Anime DNA qua 2 chế độ: Sonic Orbit (đĩa xoay chuyển nhịp) và Track Catalog (kho bài hát). Toàn bộ bài đã lưu nằm trong Account Profile → My Library → Âm Nhạc.',
      waitMode: 'none',
    },
    {
      id: 'oto-vinyl',
      selector: '[data-tour="oto-vinyl"]',
      preferredSide: 'right',
      sfx: '♪ ジャン!',
      title: 'Thao Tác: Bấm Play Ngay Trên Đĩa Vinyl',
      body: 'Bấm thẳng vào nút Play ở tâm đĩa Vinyl đang khoanh sáng để phát preview 30 giây thực tế và xem kim playhead quay đồng bộ theo nhịp BPM.',
      actionHint: 'Bấm nút Play ở tâm đĩa Vinyl trong vùng sáng',
      waitMode: 'click-or-next',
      ensureSubTab: 'orbit',
    },
    {
      id: 'oto-satellites',
      selector: '[data-tour="oto-satellites"]',
      preferredSide: 'left',
      sfx: 'キラッ!',
      title: 'Vệ Tinh Chuyển Bài Đồng Nhịp (Satellites)',
      body: 'Các vệ tinh là những bài hát kế tiếp tương thích về BPM và Harmonic Key (Camelot). Bấm chọn 1 vệ tinh để hệ thống chuẩn bị crossfade mượt ngay cuối câu nhạc.',
      actionHint: 'Thử bấm chọn 1 bài vệ tinh trong vùng sáng',
      waitMode: 'click-or-next',
      ensureSubTab: 'orbit',
      clampTall: true,
    },
    {
      id: 'oto-controls',
      selector: '[data-tour="oto-controls"]',
      preferredSide: 'top',
      sfx: 'カチッ!',
      title: 'Phrase-Quantized Mixer & Crossfade',
      body: 'Điều chỉnh âm lượng, bật/tắt chuyển nhịp tự động hoặc lưu bài hiện tại thẳng vào thư viện Âm nhạc của bạn.',
      waitMode: 'none',
      ensureSubTab: 'orbit',
    },
    {
      id: 'oto-liner',
      selector: '[data-tour="oto-liner"]',
      preferredSide: 'left',
      sfx: 'パッ!',
      title: 'Liner Notes & Lời Bài Hát',
      body: 'Khung bên phải giải thích vì sao bài nhạc khớp Anime DNA của bạn, hiển thị lời bài hát và liên kết nghe bản full chính thức.',
      waitMode: 'none',
      ensureSubTab: 'orbit',
      clampTall: true,
    },
    {
      id: 'oto-catalog',
      selector: '[data-tour="subnav-oto-catalog"]',
      preferredSide: 'right',
      sfx: 'サッ!',
      title: 'Duyệt Track Catalog & Tạo Playlist Riêng',
      body: 'Bấm sang Track Catalog để xem danh sách đầy đủ, rồi vào Account Profile → My Library → Âm Nhạc để gom bài vào các Playlist tự tạo kèm Pick 1 Tonight.',
      actionHint: 'Bấm vào "Track Catalog" nếu muốn xem danh sách bài hát ngay',
      waitMode: 'click-or-next',
    },
  ],

  play: [
    {
      id: 'play-subnav',
      selector: '[data-tour="subnav-group"]',
      preferredSide: 'right',
      sfx: 'ドーン!',
      title: '2 Khu Vực Visual Novel Console',
      body: 'PlayMatch kết nối dữ liệu thật từ VNDB với 2 khu vực: Interactive Console (sân khấu CG 16:9 + bộ lọc) và Niche Shelves (kệ tuyển chọn theo chủ đề). Các VN bạn lưu nằm trong Account Profile → My Library → Visual Novel.',
      waitMode: 'none',
    },
    {
      id: 'play-hero',
      selector: '[data-tour="play-hero"]',
      preferredSide: 'bottom',
      sfx: 'ジャーン!',
      title: 'Sân Khấu Hero Stage 16:9',
      body: 'Mỗi Visual Novel hiển thị CG gốc sắc nét, huy hiệu độ hiếm (Deep Niche Gem / Cult Classic), thời lượng chơi, điểm VNDB và tỷ lệ khớp Anime DNA.',
      waitMode: 'none',
      ensureSubTab: 'discover',
      clampTall: true,
    },
    {
      id: 'play-actions',
      selector: '[data-tour="play-hero-actions"]',
      preferredSide: 'top',
      sfx: 'カチッ!',
      title: 'Thao Tác: Xem Chi Tiết, Trailer Hoặc Lưu Wishlist',
      body: 'Bạn có thể bấm trực tiếp ngay tại đây để mở bảng Chi tiết, Cấu hình & Reviews, xem Trailer inline, Ghim mẫu hoặc thêm vào Wishlist / Shelf.',
      actionHint: 'Thử bấm 1 nút thao tác trong vùng sáng (VD: Wishlist hoặc Chi tiết)',
      waitMode: 'click-or-next',
      ensureSubTab: 'discover',
    },
    {
      id: 'play-filmstrip',
      selector: '[data-tour="play-filmstrip"]',
      preferredSide: 'top',
      sfx: 'パッ!',
      title: 'Chuyển Ảnh Minh Họa CG Filmstrip',
      body: 'Bấm vào các khung ảnh nhỏ trong dải Filmstrip để đổi cảnh CG trực tiếp ngay trên sân khấu 16:9 phía trên.',
      actionHint: 'Thử bấm vào 1 ảnh CG khác trong dải Filmstrip',
      waitMode: 'click-or-next',
      ensureSubTab: 'discover',
    },
    {
      id: 'play-shelves',
      selector: '[data-tour="subnav-play-shelves"]',
      preferredSide: 'right',
      sfx: 'キラッ!',
      title: 'Khám Phá Kệ Niche Shelves',
      body: 'Bấm sang "Niche Shelves" để khám phá các bộ sưu tập chọn lọc như Việt hóa, OELVN, tâm lý nặng đô hoặc bí ẩn ít người biết.',
      actionHint: 'Bấm vào "Niche Shelves" bên trái',
      waitMode: 'click-or-next',
    },
    {
      id: 'play-library',
      selector: '[data-tour="account-profile"]',
      preferredSide: 'right',
      sfx: 'グッ!',
      title: 'Đồng Bộ Thư Viện Visual Novel',
      body: 'Mọi VN bạn lưu Wishlist hay Đã chơi đều xuất hiện trong Account Profile → My Library → Visual Novel để quản lý bằng Folder và Pick 1 Tonight.',
      waitMode: 'none',
    },
  ],

  tabi: [
    {
      id: 'tabi-subnav',
      selector: '[data-tour="subnav-group"]',
      preferredSide: 'right',
      sfx: 'ドーン!',
      title: '2 Góc Nhìn Du Lịch Hành Hương TabiMatch',
      body: 'TabiMatch biến các bộ Anime bạn thích thành địa danh có thật tại Nhật Bản với 2 góc nhìn: 360° Street View và Pilgrimage Map.',
      waitMode: 'none',
    },
    {
      id: 'tabi-stage',
      selector: '[data-tour="tabi-stage"]',
      preferredSide: 'left',
      sfx: 'パッ!',
      title: 'Khung Street View & Tọa Độ Thực Địa',
      body: 'Bạn có thể xoay trực tiếp góc nhìn 360° ngoài đời thực ngay trong khung này để đối chiếu bối cảnh phim, kèm tọa độ GPS chính xác.',
      waitMode: 'none',
      clampTall: true,
    },
    {
      id: 'tabi-dock',
      selector: '[data-tour="tabi-dock"]',
      preferredSide: 'top',
      sfx: 'シュッ!',
      title: 'Thao Tác: Lưu Địa Điểm Vào Chuyến Đi',
      body: 'Bấm "Muốn đến" (→) để lưu địa danh vào danh sách hành hương, "Đã đi" (↑) nếu bạn từng ghé qua, hoặc "Skip" (←) để xem điểm tiếp theo.',
      actionHint: 'Thử bấm 1 nút (Skip / Đã đi / Muốn đến) trong vùng sáng',
      waitMode: 'click-or-next',
    },
    {
      id: 'tabi-map',
      selector: '[data-tour="subnav-tabi-map"]',
      preferredSide: 'right',
      sfx: 'カチッ!',
      title: 'Chuyển Sang Bản Đồ Pilgrimage Map',
      body: 'Bấm vào "Pilgrimage Map" bên trái để chuyển khung bản đồ sang chế độ xem vị trí địa lý trên bản đồ Nhật Bản.',
      actionHint: 'Bấm trực tiếp vào "Pilgrimage Map" bên trái',
      waitMode: 'click-target',
      satisfiedWhenSubTab: 'map',
    },
    {
      id: 'tabi-account',
      selector: '[data-tour="account-profile"]',
      preferredSide: 'right',
      sfx: 'キラッ!',
      title: 'Quản Lý Hành Trình Trong My Library',
      body: 'Các điểm đến đã lưu sẽ nằm tại Account Profile → My Library → Địa điểm, nơi bạn có thể gom theo từng chuyến đi (Folder) và bấm Pick 1 Tonight.',
      waitMode: 'none',
    },
  ],

  account: [
    {
      id: 'acc-subnav',
      selector: '[data-tour="subnav-group"]',
      preferredSide: 'right',
      sfx: 'ドーン!',
      title: 'Trung Tâm Hồ Sơ Account Profile',
      body: 'Tài khoản gồm 2 tab chính: My Library (thư viện hợp nhất 5 phân hệ với poster đứng sắc nét) và Preferences (tuỳ biến hồ sơ, Avatar & lọc gu).',
      waitMode: 'none',
    },
    {
      id: 'acc-domains',
      selector: '[data-tour="unified-domains"]',
      preferredSide: 'bottom',
      sfx: 'パッ!',
      title: 'Thao Tác: Chuyển Giữa 5 Kho Thư Viện',
      body: 'Toàn bộ mục bạn đã lưu ở 5 app đều gom gọn tại đây: Anime · Manga/Light Novel · Âm Nhạc · Visual Novel · Địa điểm. Hãy bấm thử sang 1 tab khác!',
      actionHint: 'Bấm vào 1 trong 5 mục thư viện trong vùng sáng',
      waitMode: 'click-or-next',
      ensureSubTab: 'library',
    },
    {
      id: 'acc-tonight',
      selector: '[data-tour="tonight-pick"]',
      preferredSide: 'bottom',
      sfx: 'キラッ!',
      title: 'Pick 1 Tonight Cho Từng Phân Hệ',
      body: 'Phân vân không biết tối nay xem/đọc/nghe/chơi gì? Bấm "Pick 1 Tonight" để hệ thống chọn nhanh 1 tác phẩm hợp tâm trạng từ đúng kho bạn đang mở.',
      actionHint: 'Thử bấm nút "Pick 1 Tonight" trong vùng sáng',
      waitMode: 'click-or-next',
      ensureSubTab: 'library',
    },
    {
      id: 'acc-folders',
      selector: '[data-tour="lib-folders"]',
      preferredSide: 'right',
      sfx: 'ポンッ!',
      title: 'Tự Tạo Folder & Playlist Cá Nhân',
      body: 'Tạo thư mục riêng (hoặc Playlist riêng cho Âm Nhạc), chọn màu sắc, gắn nhãn phân loại và dùng mũi tên ← / → để tự sắp xếp lại thứ tự thư viện theo ý bạn.',
      actionHint: 'Thử bấm "+ Tạo mới" hoặc chọn 1 folder trong vùng sáng',
      waitMode: 'click-or-next',
      ensureSubTab: 'library',
    },
    {
      id: 'acc-prefs-nav',
      selector: '[data-tour="subnav-account-preferences"]',
      preferredSide: 'right',
      sfx: 'カチッ!',
      title: 'Thao Tác: Mở Tab Preferences',
      body: 'Hãy bấm trực tiếp vào "Preferences" bên trái để tùy biến ảnh đại diện, tiểu sử và danh sách tag loại trừ!',
      actionHint: 'Bấm trực tiếp vào "Preferences" bên trái để qua bước tiếp theo',
      waitMode: 'click-target',
      satisfiedWhenSubTab: 'preferences',
    },
    {
      id: 'acc-avatar',
      selector: '[data-tour="account-avatar-upload"]',
      preferredSide: 'bottom',
      sfx: 'ピカッ!',
      title: 'Tải Avatar Từ Máy & Tùy Biến Hồ Sơ',
      body: 'Tại đây bạn có thể tải trực tiếp ảnh đại diện từ máy tính/điện thoại (tự nén tối ưu), đổi tên hiển thị, viết Bio và đổi màu khung hồ sơ.',
      waitMode: 'none',
      ensureSubTab: 'preferences',
      clampTall: true,
    },
    {
      id: 'acc-exclude',
      selector: '[data-tour="exclude-tags"]',
      preferredSide: 'top',
      sfx: 'ズバッ!',
      title: 'Loại Trừ Thể Loại / Tag (Exclude Tags)',
      body: 'Chọn các thể loại hoặc mô típ bạn KHÔNG muốn thấy — công cụ gợi ý sẽ lọc loại bỏ vĩnh viễn chúng khỏi deck đề xuất sau khi bạn bấm Save preferences.',
      actionHint: 'Thử bấm chọn 1 tag cần loại trừ (hoặc bấm Hoàn tất)',
      waitMode: 'click-or-next',
      ensureSubTab: 'preferences',
      clampTall: true,
    },
  ],
};

export function TutorialWalkthrough({
  activeApp,
  activeSubTab,
  hasLikedAnime,
  likedCount,
  replayMode = false,
  onPrepareSubTab,
  onComplete,
  onCloseReplay,
}: TutorialWalkthroughProps) {
  const lang = useLanguage();
  // Lock tour to the exact app the user is currently on (never auto-jump to AniMatch!)
  const [tourApp] = useState<TourAppId>(activeApp);
  const steps = useMemo(() => TOURS[tourApp] ?? TOURS.animatch, [tourApp]);
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [actionAck, setActionAck] = useState(false);
  const [dragPos, setDragPos] = useState<{ top: number; left: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [bubbleStyle, setBubbleStyle] = useState<{ top: number; left: number; placement: Placement; arrowOffset: number }>({
    top: 120,
    left: 24,
    placement: 'center',
    arrowOffset: 40,
  });

  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const startLikedCountRef = useRef<number>(likedCount);
  const autoAdvanceTimerRef = useRef<number | null>(null);

  const current = steps[Math.min(stepIdx, steps.length - 1)];
  const firstAdvancedIdx = useMemo(() => steps.findIndex((s) => s.isAdvanced), [steps]);
  const inAdvancedPhase = firstAdvancedIdx >= 0 && stepIdx >= firstAdvancedIdx;
  const isFirstTimeMandatory = !replayMode && tourApp === 'animatch';

  const clearAutoTimer = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  const finishTour = useCallback(
    (goToSwipe: boolean) => {
      clearAutoTimer();
      if (replayMode) onCloseReplay?.();
      else onComplete(goToSwipe);
    },
    [clearAutoTimer, onCloseReplay, onComplete, replayMode]
  );

  const advanceStep = useCallback(() => {
    clearAutoTimer();
    setActionAck(false);
    setStepIdx((prev) => {
      if (prev + 1 < steps.length) return prev + 1;
      return prev;
    });
  }, [clearAutoTimer, steps.length]);

  const triggerAckAndAdvance = useCallback(() => {
    if (actionAck) return;
    setActionAck(true);
    clearAutoTimer();
    autoAdvanceTimerRef.current = window.setTimeout(() => {
      setActionAck(false);
      setStepIdx((prev) => {
        if (prev + 1 < steps.length) return prev + 1;
        // Final step completed via action
        if (replayMode) onCloseReplay?.();
        else onComplete(false);
        return prev;
      });
    }, 520);
  }, [actionAck, clearAutoTimer, onCloseReplay, onComplete, replayMode, steps.length]);

  // Reset ack, manual drag offset, & prepare sub-tab inside the SAME app when step changes
  useEffect(() => {
    clearAutoTimer();
    setActionAck(false);
    setDragPos(null);
    startLikedCountRef.current = likedCount;
    if (current.ensureSubTab && activeSubTab !== current.ensureSubTab) {
      onPrepareSubTab?.(tourApp, current.ensureSubTab);
    }
  }, [stepIdx, current.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Scroll highlighted page element into view once per step (never scroll for fixed chrome in topbar/sidebar)
  useEffect(() => {
    const t = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(current.selector);
      if (el && !el.closest('.topbar, .sidebar')) {
        const r = el.getBoundingClientRect();
        if (r.top < 72 || r.bottom > window.innerHeight - 40) {
          el.scrollIntoView({ behavior: 'smooth', block: current.preferredSide === 'top' ? 'end' : 'center', inline: 'nearest' });
        }
      }
    }, 120);
    return () => window.clearTimeout(t);
  }, [current.preferredSide, current.selector, stepIdx]);

  // Detect live Like action for the mandatory first-like step
  useEffect(() => {
    if (current.waitMode !== 'like-anime') return;
    if (likedCount > startLikedCountRef.current) {
      triggerAckAndAdvance();
    }
  }, [current.waitMode, likedCount, triggerAckAndAdvance]);

  // Capture-phase click/change listener inside the highlighted target so interactive clicks auto-advance!
  useEffect(() => {
    if (current.waitMode !== 'click-target' && current.waitMode !== 'click-or-next') return;

    const handleInteract = (ev: Event) => {
      const targetNode = ev.target as Node | null;
      if (!targetNode) return;
      if (bubbleRef.current?.contains(targetNode)) return;
      const spotEl = document.querySelector<HTMLElement>(current.selector);
      if (!spotEl) return;
      if (spotEl.contains(targetNode)) {
        // For <select> inside theme picker, wait for change or click
        if (ev.type === 'click' && (targetNode as HTMLElement).tagName === 'SELECT') return;
        triggerAckAndAdvance();
      }
    };

    document.addEventListener('click', handleInteract, true);
    document.addEventListener('change', handleInteract, true);
    return () => {
      document.removeEventListener('click', handleInteract, true);
      document.removeEventListener('change', handleInteract, true);
    };
  }, [current.selector, current.waitMode, triggerAckAndAdvance]);

  useEffect(() => () => clearAutoTimer(), [clearAutoTimer]);

  const measure = useCallback(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const bubbleW = Math.min(400, vw - 24);
    const bubbleH = Math.min(bubbleRef.current?.offsetHeight || 310, vh - 24);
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

    // Do not push topbar/sidebar targets below y=58! Only clamp scrolling page content below sticky topbar.
    const inChrome = Boolean(el.closest('.topbar, .sidebar'));
    const topC = inChrome ? Math.max(4, r.top) : Math.max(58, r.top);
    let maxH = inChrome ? Math.min(r.height, vh - topC - 8) : Math.min(r.height, vh - topC - 16);

    // If a tall block would otherwise leave zero space for the bubble without overlapping, cap spotlight height cleanly
    if (!inChrome && current.clampTall) {
      const roomBelow = vh - bubbleH - topC - gap - pad;
      const roomAbove = r.top - bubbleH - gap - pad;
      if (roomBelow >= 180) {
        maxH = Math.min(r.height, roomBelow);
      } else if (roomAbove < 0) {
        maxH = Math.min(r.height, Math.max(190, vh - topC - 90));
      }
    }

    const clampedRect = new DOMRect(
      Math.max(4, r.left),
      topC,
      Math.min(r.width, vw - Math.max(4, r.left) - 8),
      Math.max(32, maxH)
    );

    setTargetRect(clampedRect);

    const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));
    const cx = clampedRect.left + clampedRect.width / 2;
    const cy = clampedRect.top + clampedRect.height / 2;

    const sideOrder: Array<Exclude<Placement, 'center'>> = [
      current.preferredSide,
      ...(['right', 'left', 'bottom', 'top'] as Array<Exclude<Placement, 'center'>>).filter((s) => s !== current.preferredSide),
    ];

    const fitsSide = (side: Exclude<Placement, 'center'>) => {
      if (side === 'right') return clampedRect.right + gap + bubbleW <= vw - pad;
      if (side === 'left') return clampedRect.left - gap - bubbleW >= pad;
      if (side === 'bottom') return clampedRect.bottom + gap + bubbleH <= vh - pad;
      return clampedRect.top - gap - bubbleH >= pad;
    };

    const computePos = (side: Exclude<Placement, 'center'>) => {
      if (side === 'right') {
        const left = clamp(clampedRect.right + gap, pad, vw - bubbleW - pad);
        const top = clamp(cy - bubbleH / 2, pad, vh - bubbleH - pad);
        return { top, left, arrowOffset: clamp(cy - top, 28, bubbleH - 36) };
      }
      if (side === 'left') {
        const left = clamp(clampedRect.left - gap - bubbleW, pad, vw - bubbleW - pad);
        const top = clamp(cy - bubbleH / 2, pad, vh - bubbleH - pad);
        return { top, left, arrowOffset: clamp(cy - top, 28, bubbleH - 36) };
      }
      if (side === 'bottom') {
        const top = clamp(clampedRect.bottom + gap, pad, vh - bubbleH - pad);
        const left = clamp(cx - bubbleW / 2, pad, vw - bubbleW - pad);
        return { top, left, arrowOffset: clamp(cx - left, 28, bubbleW - 36) };
      }
      const top = clamp(clampedRect.top - gap - bubbleH, pad, vh - bubbleH - pad);
      const left = clamp(cx - bubbleW / 2, pad, vw - bubbleW - pad);
      return { top, left, arrowOffset: clamp(cx - left, 28, bubbleW - 36) };
    };

    let placement: Placement | null = sideOrder.find(fitsSide) ?? null;

    // Fallback if target is huge: pick the side with MINIMUM overlap with clampedRect (never dead-center!)
    if (!placement) {
      let bestSide: Exclude<Placement, 'center'> = current.preferredSide;
      let bestOverlap = Infinity;
      for (const s of sideOrder) {
        const p = computePos(s);
        const ox = Math.max(0, Math.min(p.left + bubbleW, clampedRect.right) - Math.max(p.left, clampedRect.left));
        const oy = Math.max(0, Math.min(p.top + bubbleH, clampedRect.bottom) - Math.max(p.top, clampedRect.top));
        const area = ox * oy;
        if (area < bestOverlap) {
          bestOverlap = area;
          bestSide = s;
        }
      }
      placement = bestSide;
    }

    const pos = computePos(placement);
    setBubbleStyle({ top: Math.round(pos.top), left: Math.round(pos.left), placement, arrowOffset: Math.round(pos.arrowOffset) });
  }, [current]);

  useLayoutEffect(() => {
    measure();
    const raf = window.requestAnimationFrame(measure);
    const poll = window.setInterval(measure, 240);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearInterval(poll);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [measure]);

  const startDragBubble = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('button, a, input, select')) return;
      e.preventDefault();
      const startX = e.clientX;
      const startY = e.clientY;
      const baseLeft = dragPos?.left ?? bubbleStyle.left;
      const baseTop = dragPos?.top ?? bubbleStyle.top;
      const bw = bubbleRef.current?.offsetWidth || 400;
      const bh = bubbleRef.current?.offsetHeight || 310;
      setIsDragging(true);

      const onMove = (ev: PointerEvent) => {
        const nextLeft = Math.max(8, Math.min(window.innerWidth - bw - 8, baseLeft + (ev.clientX - startX)));
        const nextTop = Math.max(8, Math.min(window.innerHeight - bh - 8, baseTop + (ev.clientY - startY)));
        setDragPos({ top: Math.round(nextTop), left: Math.round(nextLeft) });
      };
      const onUp = () => {
        setIsDragging(false);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [bubbleStyle.left, bubbleStyle.top, dragPos]
  );

  // Determine whether Next button should wait for user action
  const mustWaitForLike = current.waitMode === 'like-anime' && isFirstTimeMandatory && !hasLikedAnime;
  const mustWaitForClick =
    current.waitMode === 'click-target' &&
    targetRect !== null &&
    (!current.satisfiedWhenSubTab || activeSubTab !== current.satisfiedWhenSubTab);
  const nextDisabled = mustWaitForLike || mustWaitForClick;

  // Compute 4-quadrant click-through dimmer rectangles around targetRect
  const padHole = 6;
  const holeTop = targetRect ? Math.max(0, targetRect.top - padHole) : 0;
  const holeLeft = targetRect ? Math.max(0, targetRect.left - padHole) : 0;
  const holeRight = targetRect ? Math.min(window.innerWidth, targetRect.right + padHole) : 0;
  const holeBottom = targetRect ? Math.min(window.innerHeight, targetRect.bottom + padHole) : 0;
  const holeW = Math.max(0, holeRight - holeLeft);
  const holeH = Math.max(0, holeBottom - holeTop);

  return (
    <div className="manga-tour-layer" role="dialog" aria-modal="false" aria-label={`Hướng dẫn ${APP_TOUR_LABEL[tourApp]}`}>
      {/* Click-through spotlight: 4 outer dimmers leave the highlighted target 100% interactive */}
      {targetRect ? (
        <>
          <div className="manga-tour-quad" style={{ top: 0, left: 0, right: 0, height: holeTop }} />
          <div className="manga-tour-quad" style={{ top: holeBottom, left: 0, right: 0, bottom: 0 }} />
          <div className="manga-tour-quad" style={{ top: holeTop, left: 0, width: holeLeft, height: holeH }} />
          <div className="manga-tour-quad" style={{ top: holeTop, left: holeRight, right: 0, height: holeH }} />
          <div
            className={'manga-spotlight-ring ' + (actionAck ? 'is-acked' : '')}
            style={{
              top: holeTop,
              left: holeLeft,
              width: holeW,
              height: holeH,
            }}
          />
        </>
      ) : (
        <div className="manga-tour-dim-full" />
      )}

      {/* Manga Speech Bubble pointing directly at the highlighted element (draggable!) */}
      <motion.div
        ref={bubbleRef}
        key={`${tourApp}-${current.id}`}
        className={`manga-bubble placement-${dragPos ? 'center' : bubbleStyle.placement} ${isDragging ? 'is-dragging' : ''}`}
        style={{
          top: dragPos ? dragPos.top : bubbleStyle.top,
          left: dragPos ? dragPos.left : bubbleStyle.left,
          ['--tail-offset' as string]: `${bubbleStyle.arrowOffset}px`,
        }}
        initial={{ opacity: 0, scale: 0.94, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="manga-bubble-sfx" aria-hidden="true">
          {current.sfx}
        </div>

        <div
          className="manga-bubble-head manga-drag-handle"
          onPointerDown={startDragBubble}
          title="Kéo để di chuyển khung hướng dẫn"
        >
          <span className={'manga-phase-pill ' + (current.isAdvanced ? 'adv' : 'basic')}>
            <GripHorizontal size={12} strokeWidth={2} />
            <Sparkles size={11} strokeWidth={2} />
            {APP_TOUR_LABEL[tourApp].toUpperCase()} · {current.isAdvanced ? 'NÂNG CAO' : 'CƠ BẢN'} · {stepIdx + 1}/{steps.length}
          </span>
          {(replayMode || inAdvancedPhase) && (
            <button
              type="button"
              className="manga-close-btn"
              onClick={() => finishTour(false)}
              title="Đóng hướng dẫn"
              aria-label="Đóng hướng dẫn"
            >
              <X size={14} strokeWidth={2.2} />
            </button>
          )}
        </div>

        <h3 className="manga-bubble-title">{current.title}</h3>
        <div className="manga-bubble-body">
          <p>{current.body}</p>

          {current.showSwipeKeys && (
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
          )}

          {current.waitMode === 'like-anime' && (
            <div className={'manga-status ' + (hasLikedAnime ? 'ok' : 'lock')}>
              {hasLikedAnime ? <Unlock size={14} strokeWidth={2.2} /> : <Lock size={14} strokeWidth={2.2} />}
              <span>
                {hasLikedAnime
                  ? `Đã mở khóa 4 thế giới Musubi (${likedCount} Anime đã Like)!`
                  : 'Tiến độ mở khóa: 0/1 Anime đã Like — hãy bấm nút Like (→) trong vùng sáng!'}
              </span>
            </div>
          )}

          {actionAck ? (
            <div className="manga-action-pill is-done">
              <Check size={14} strokeWidth={2.4} />
              <span>{tr(lang, 'tour.acked')}</span>
            </div>
          ) : current.actionHint && targetRect ? (
            <div className={'manga-action-pill ' + (nextDisabled ? 'is-waiting' : '')}>
              <Hand size={13} strokeWidth={2.1} />
              <span>{current.actionHint}</span>
            </div>
          ) : null}
        </div>

        <div className="manga-bubble-dots">
          {steps.map((s, idx) => {
            const lockedJump = isFirstTimeMandatory && idx > stepIdx;
            return (
              <button
                key={s.id}
                type="button"
                className={'manga-dot ' + (idx === stepIdx ? 'active ' : '') + (idx < stepIdx ? 'done' : '')}
                disabled={lockedJump}
                onClick={() => !lockedJump && setStepIdx(idx)}
                aria-label={`Bước ${idx + 1}: ${s.title}`}
              />
            );
          })}
        </div>

        <div className="manga-bubble-foot">
          <button
            type="button"
            className="manga-btn ghost"
            disabled={stepIdx === 0}
            onClick={() => {
              clearAutoTimer();
              setActionAck(false);
              setStepIdx((s) => Math.max(0, s - 1));
            }}
          >
            <ArrowLeft size={13} strokeWidth={2} /> {tr(lang, 'tour.prev')}
          </button>

          <div className="manga-foot-right">
            {inAdvancedPhase && stepIdx < steps.length - 1 && (
              <button type="button" className="manga-btn skip" onClick={() => finishTour(false)}>
                {tr(lang, 'tour.skipAdv')}
              </button>
            )}

            {stepIdx < steps.length - 1 ? (
              <button
                type="button"
                className="manga-btn primary-ink"
                disabled={nextDisabled}
                title={nextDisabled ? 'Hãy thao tác trực tiếp vào vùng khoanh sáng để tiếp tục' : tr(lang, 'tour.next')}
                onClick={() => advanceStep()}
              >
                {nextDisabled ? tr(lang, 'tour.wait') : tr(lang, 'tour.next')} {!nextDisabled && <ArrowRight size={13} strokeWidth={2.2} />}
              </button>
            ) : (
              <button type="button" className="manga-btn primary-ink" onClick={() => finishTour(false)}>
                <Check size={14} strokeWidth={2.4} /> {tr(lang, 'tour.done')}
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
