import React, { createContext, useContext, useEffect } from 'react';
import { EXTRA_PATTERN_RULES, EXTRA_UI_PHRASES } from './i18nContentEn';

export type DisplayLanguage = 'default' | 'en' | 'vi';

export const LANGUAGE_OPTIONS: Array<{ id: DisplayLanguage; label: string }> = [
  { id: 'default', label: 'Default' },
  { id: 'en', label: 'English' },
  { id: 'vi', label: 'Tiếng Việt' },
];

type TranslationDict = Record<string, string>;

const EN_DICT: TranslationDict = {
  // Sidebar & Suites
  'suite.label': 'MUSUBI SUITE',
  'updates.label': 'UPDATES',
  'nav.discover': 'Discover',
  'nav.swipe': 'Swipe Mode',
  'nav.benchmark': 'Benchmark',
  'nav.library': 'My Library',
  'nav.preferences': 'Preferences',
  'nav.changelog': 'Changelog',
  'nav.yomi.swipe': 'Swipe & Blind Hook',
  'nav.yomi.catalog': 'Catalog & Graph',
  'nav.oto.orbit': 'Sonic Orbit',
  'nav.oto.catalog': 'Track Catalog',
  'nav.play.discover': 'Interactive Console',
  'nav.play.shelves': 'Niche Shelves',
  'nav.tabi.streetview': '360° Street View',
  'nav.tabi.map': 'Pilgrimage Map',
  'sidebar.swipes': 'SWIPES',
  'sidebar.liked': 'LIKED',
  'sidebar.saved': 'SAVED',
  'sidebar.accountProfile': 'ACCOUNT PROFILE',
  'sidebar.collapse': 'Collapse sidebar',
  'sidebar.expand': 'Expand sidebar',

  // Topbar
  'topbar.help': 'Guide',
  'topbar.helpTitle': 'Interactive tutorial for current view',
  'topbar.changelog': 'Changelog',
  'topbar.changelogTitle': 'View website update history (Changelog)',
  'topbar.themeTitle': 'Switch visual theme',
  'topbar.langTitle': 'Display language (Default / English / Tiếng Việt)',
  'topbar.logout': 'Sign out',
  'topbar.login': 'Sign in',

  // Auth Gate & Modal
  'auth.badge': 'PROJECT MUSUBI ECOSYSTEM',
  'auth.headline': 'One taste.',
  'auth.headlineEm': 'Five worlds.',
  'auth.sub':
    'Sign in or create an account to sync your Taste DNA, unified 5-domain Library (Anime, Manga/LN, Visual Novel, Places, Music), Pick 1 Tonight, and custom Folders / Playlists across devices.',
  'auth.loginTitle': 'Sign in to Account',
  'auth.registerTitle': 'Create New Account',
  'auth.modalSub':
    'Sign in with Email/Password or Google to sync your profile, 5-domain library, custom folders & playlists across devices.',
  'auth.tabLogin': 'Sign in',
  'auth.tabRegister': 'Sign up',
  'auth.orEmail': 'OR USE EMAIL',
  'auth.displayName': 'Display name (optional)',
  'auth.password': 'Password',
  'auth.passwordPlaceholderNew': 'Minimum 6 characters',
  'auth.passwordPlaceholder': 'Enter password',
  'auth.busy': 'Processing…',
  'auth.submitLogin': 'Sign in',
  'auth.submitRegister': 'Create account',

  // Discover
  'discover.browse': 'Browse Anime',
  'discover.searchPlaceholder': 'Search anime titles...',
  'discover.sortDefault': 'Catalog order',
  'discover.sortScore': 'Top rated (★)',
  'discover.sortPopular': 'Most popular',
  'discover.sortNewest': 'Newest first',
  'discover.sortTitle': 'Title A → Z',
  'discover.reset': 'Reset',
  'discover.allGenres': 'All genres & sub-genres',
  'discover.allThemes': 'All themes',
  'discover.startSwipe': 'Discover my matches',

  // Unified Library Hub
  'lib.refresh': 'Refresh',
  'lib.domain.anime': 'Anime',
  'lib.domain.yomi': 'Manga / LN',
  'lib.domain.oto': 'Music',
  'lib.domain.play': 'Visual Novel',
  'lib.domain.tabi': 'Places',
  'lib.pickBusy': 'Picking…',
  'lib.pickReroll': 'Pick another (Reroll)',
  'lib.pickNow': 'Pick 1 Tonight',
  'lib.viewDetails': 'View details',
  'lib.playlists': 'Your Playlists',
  'lib.folders': 'Custom Folders',
  'lib.createNew': 'New',

  // Preferences
  'prefs.title': 'Account & Taste Profile.',
  'prefs.subtitle':
    'Customize your personal profile, avatar, password, display language, and taste preferences shared across all 5 worlds.',
  'prefs.save': 'Save preferences',
  'prefs.replayTour': 'Replay Tutorial',
  'prefs.logout': 'Sign out',

  // Tutorial Controls
  'tour.prev': 'Back',
  'tour.next': 'Next',
  'tour.wait': 'Waiting…',
  'tour.done': 'Finish',
  'tour.skipAdv': 'Skip advanced',
  'tour.acked': 'Action detected! Moving to next step…',
};

const VI_DICT: TranslationDict = {
  // Sidebar & Suites
  'suite.label': 'HỆ SINH THÁI MUSUBI',
  'updates.label': 'CẬP NHẬT',
  'nav.discover': 'Khám phá',
  'nav.swipe': 'Quẹt thẻ',
  'nav.benchmark': 'Đánh giá Engine',
  'nav.library': 'Thư viện của tôi',
  'nav.preferences': 'Tùy chỉnh & Gu',
  'nav.changelog': 'Nhật ký cập nhật',
  'nav.yomi.swipe': 'Quẹt & Hook ẩn tên',
  'nav.yomi.catalog': 'Kho truyện & Đồ thị',
  'nav.oto.orbit': 'Đĩa xoay Sonic Orbit',
  'nav.oto.catalog': 'Kho nhạc Nhật',
  'nav.play.discover': 'Bảng điều khiển VN',
  'nav.play.shelves': 'Kệ tuyển chọn',
  'nav.tabi.streetview': 'Phố thực tế 360°',
  'nav.tabi.map': 'Bản đồ hành hương',
  'sidebar.swipes': 'ĐÃ QUẸT',
  'sidebar.liked': 'ĐÃ THÍCH',
  'sidebar.saved': 'ĐÃ LƯU',
  'sidebar.accountProfile': 'HỒ SƠ TÀI KHOẢN',
  'sidebar.collapse': 'Thu gọn thanh bên',
  'sidebar.expand': 'Mở rộng thanh bên',

  // Topbar
  'topbar.help': 'Hướng dẫn',
  'topbar.helpTitle': 'Hướng dẫn tương tác cho mục đang xem',
  'topbar.changelog': 'Nhật ký cập nhật',
  'topbar.changelogTitle': 'Xem nhật ký cập nhật trang web (Changelog)',
  'topbar.themeTitle': 'Đổi giao diện Theme',
  'topbar.langTitle': 'Ngôn ngữ hiển thị (Default / English / Tiếng Việt)',
  'topbar.logout': 'Thoát',
  'topbar.login': 'Đăng nhập',

  // Auth Gate & Modal
  'auth.badge': 'HỆ SINH THÁI PROJECT MUSUBI',
  'auth.headline': 'Một gu thưởng thức.',
  'auth.headlineEm': 'Năm thế giới.',
  'auth.sub':
    'Đăng nhập hoặc đăng ký tài khoản để lưu Taste DNA, thư viện hợp nhất 5 phân hệ (Anime, Manga/Light Novel, Visual Novel, Địa điểm, Âm nhạc), Pick 1 Tonight và Folder / Playlist cá nhân hóa trên mọi thiết bị.',
  'auth.loginTitle': 'Đăng nhập tài khoản',
  'auth.registerTitle': 'Tạo tài khoản mới',
  'auth.modalSub':
    'Đăng nhập bằng Email/Mật khẩu hoặc Google để lưu hồ sơ, thư viện 5 phân hệ, Folder & Playlist cá nhân.',
  'auth.tabLogin': 'Đăng nhập',
  'auth.tabRegister': 'Đăng ký',
  'auth.orEmail': 'HOẶC DÙNG EMAIL',
  'auth.displayName': 'Tên hiển thị (tùy chọn)',
  'auth.password': 'Mật khẩu',
  'auth.passwordPlaceholderNew': 'Tối thiểu 6 ký tự',
  'auth.passwordPlaceholder': 'Nhập mật khẩu',
  'auth.busy': 'Đang xử lý…',
  'auth.submitLogin': 'Đăng nhập',
  'auth.submitRegister': 'Đăng ký tài khoản',

  // Discover
  'discover.browse': 'Duyệt kho Anime',
  'discover.searchPlaceholder': 'Tìm tên anime...',
  'discover.sortDefault': 'Thứ tự kho gốc',
  'discover.sortScore': 'Điểm cao nhất (★)',
  'discover.sortPopular': 'Phổ biến nhất',
  'discover.sortNewest': 'Mới nhất trước',
  'discover.sortTitle': 'Tên A → Z',
  'discover.reset': 'Đặt lại',
  'discover.allGenres': 'Tất cả thể loại & nhánh phụ',
  'discover.allThemes': 'Tất cả chủ đề / mô típ',
  'discover.startSwipe': 'Bắt đầu quẹt thẻ',

  // Unified Library Hub
  'lib.refresh': 'Làm mới',
  'lib.domain.anime': 'Anime',
  'lib.domain.yomi': 'Manga / Light Novel',
  'lib.domain.oto': 'Âm Nhạc',
  'lib.domain.play': 'Visual Novel',
  'lib.domain.tabi': 'Địa điểm',
  'lib.pickBusy': 'Đang chọn…',
  'lib.pickReroll': 'Đổi gợi ý khác',
  'lib.pickNow': 'Chọn 1 cho tối nay',
  'lib.viewDetails': 'Xem chi tiết',
  'lib.playlists': 'Playlist của bạn',
  'lib.folders': 'Thư mục tùy chỉnh',
  'lib.createNew': 'Tạo mới',

  // Preferences
  'prefs.title': 'Tài khoản & Hồ sơ Gu.',
  'prefs.subtitle':
    'Tùy chỉnh thông tin tài khoản cá nhân, ảnh đại diện, mật khẩu, ngôn ngữ hiển thị và tinh chỉnh gu thưởng thức chung cho cả 5 phân hệ.',
  'prefs.save': 'Lưu tùy chỉnh',
  'prefs.replayTour': 'Xem lại hướng dẫn',
  'prefs.logout': 'Đăng xuất',

  // Tutorial Controls
  'tour.prev': 'Trước',
  'tour.next': 'Tiếp theo',
  'tour.wait': 'Chờ thao tác…',
  'tour.done': 'Hoàn tất',
  'tour.skipAdv': 'Bỏ qua nâng cao',
  'tour.acked': 'Đã nhận thao tác! Đang chuyển sang bước tiếp theo…',
};

const DEFAULT_DICT: TranslationDict = {
  'suite.label': 'MUSUBI SUITE',
  'updates.label': 'UPDATES',
  'nav.discover': 'Discover',
  'nav.swipe': 'Swipe Mode',
  'nav.benchmark': 'Benchmark',
  'nav.library': 'My Library',
  'nav.preferences': 'Preferences',
  'nav.changelog': 'Changelog',
  'nav.yomi.swipe': 'Swipe & Blind Hook',
  'nav.yomi.catalog': 'Catalog & Graph',
  'nav.oto.orbit': 'Sonic Orbit',
  'nav.oto.catalog': 'Track Catalog',
  'nav.play.discover': 'Interactive Console',
  'nav.play.shelves': 'Niche Shelves',
  'nav.tabi.streetview': '360° Street View',
  'nav.tabi.map': 'Pilgrimage Map',
  'sidebar.swipes': 'SWIPES',
  'sidebar.liked': 'LIKED',
  'sidebar.saved': 'SAVED',
  'sidebar.accountProfile': 'ACCOUNT PROFILE',
  'sidebar.collapse': 'Thu gọn thanh bên',
  'sidebar.expand': 'Mở rộng thanh bên',
  'topbar.help': 'Hướng dẫn',
  'topbar.helpTitle': 'Hướng dẫn tương tác cho mục đang xem',
  'topbar.changelog': 'Changelog',
  'topbar.changelogTitle': 'Xem nhật ký cập nhật trang web (Changelog)',
  'topbar.themeTitle': 'Đổi giao diện Theme',
  'topbar.langTitle': 'Ngôn ngữ hiển thị (Default / English / Tiếng Việt)',
  'topbar.logout': 'Thoát',
  'topbar.login': 'Đăng nhập',
  'auth.badge': 'PROJECT MUSUBI ECOSYSTEM',
  'auth.headline': 'One taste.',
  'auth.headlineEm': 'Five worlds.',
  'auth.sub':
    'Đăng nhập hoặc đăng ký tài khoản để lưu Taste DNA, thư viện hợp nhất 5 phân hệ (Anime, Manga/Light Novel, Visual Novel, Địa điểm, Âm nhạc), Pick 1 Tonight và Folder / Playlist cá nhân hóa trên mọi thiết bị.',
  'auth.loginTitle': 'Đăng nhập tài khoản',
  'auth.registerTitle': 'Tạo tài khoản mới',
  'auth.modalSub':
    'Đăng nhập bằng Email/Mật khẩu hoặc Google để lưu hồ sơ, thư viện 5 phân hệ, Folder & Playlist cá nhân (không phụ thuộc localStorage).',
  'auth.tabLogin': 'Đăng nhập',
  'auth.tabRegister': 'Đăng ký',
  'auth.orEmail': 'HOẶC DÙNG EMAIL',
  'auth.displayName': 'Tên hiển thị (tùy chọn)',
  'auth.password': 'Mật khẩu',
  'auth.passwordPlaceholderNew': 'Tối thiểu 6 ký tự',
  'auth.passwordPlaceholder': 'Nhập mật khẩu',
  'auth.busy': 'Đang xử lý…',
  'auth.submitLogin': 'Đăng nhập',
  'auth.submitRegister': 'Đăng ký tài khoản',
  'discover.browse': 'Browse Anime',
  'discover.searchPlaceholder': 'Search anime titles...',
  'discover.sortDefault': 'Catalog order',
  'discover.sortScore': 'Top rated (★)',
  'discover.sortPopular': 'Most popular',
  'discover.sortNewest': 'Newest first',
  'discover.sortTitle': 'Title A → Z',
  'discover.reset': 'Reset',
  'discover.allGenres': 'All genres & sub-genres',
  'discover.allThemes': 'All themes',
  'discover.startSwipe': 'Discover my matches',
  'lib.refresh': 'Làm mới',
  'lib.domain.anime': 'Anime',
  'lib.domain.yomi': 'Manga / Light Novel',
  'lib.domain.oto': 'Âm Nhạc',
  'lib.domain.play': 'Visual Novel',
  'lib.domain.tabi': 'Địa điểm',
  'lib.pickBusy': 'Đang chọn…',
  'lib.pickReroll': 'Đổi gợi ý khác (Reroll)',
  'lib.pickNow': 'Pick 1 Tonight',
  'lib.viewDetails': 'Xem chi tiết',
  'lib.playlists': 'Playlists của bạn',
  'lib.folders': 'Folders tùy chỉnh',
  'lib.createNew': 'Tạo mới',
  'prefs.title': 'Account & Taste Profile.',
  'prefs.subtitle':
    'Tùy chỉnh thông tin tài khoản cá nhân, đổi mật khẩu, và tinh chỉnh gu thưởng thức chung cho cả 5 phân hệ.',
  'prefs.save': 'Save preferences',
  'prefs.replayTour': 'Xem lại hướng dẫn (Tutorial)',
  'prefs.logout': 'Đăng xuất',
  'tour.prev': 'Trước',
  'tour.next': 'Tiếp theo',
  'tour.wait': 'Chờ thao tác…',
  'tour.done': 'Hoàn tất',
  'tour.skipAdv': 'Bỏ qua nâng cao',
  'tour.acked': 'Đã nhận thao tác! Đang chuyển sang bước tiếp theo…',
};

export function tr(lang: DisplayLanguage, key: string): string {
  const dict = lang === 'en' ? EN_DICT : lang === 'vi' ? VI_DICT : DEFAULT_DICT;
  return dict[key] ?? DEFAULT_DICT[key] ?? key;
}

// =============================================================================
// Full-App Lossless UI Translation Map (Default <-> English <-> Tiếng Việt)
// Translates in-page headings, buttons, filters, labels, placeholders & modals
// while leaving real anime/manga/VN/music titles & user reviews untouched.
// =============================================================================

type PhrasePair = readonly [source: string, en: string, vi: string];

const UI_PHRASES: PhrasePair[] = [
  // Discover & Hero
  ['Every great story starts with a', 'Every great story starts with a', 'Mỗi câu chuyện tuyệt vời bắt đầu từ một'],
  ['match.', 'match.', 'điểm chạm.'],
  ['Discover my matches', 'Discover my matches', 'Khám phá gợi ý của tôi'],
  ['Browse Anime', 'Browse Anime', 'Duyệt kho Anime'],
  ['All demographics', 'All demographics', 'Tất cả đối tượng'],
  ['All types', 'All types', 'Tất cả định dạng'],
  ['All years', 'All years', 'Tất cả các năm'],
  ['All formats', 'All formats', 'Tất cả định dạng'],
  ['Core Genres', 'Core Genres', 'Thể loại chính'],
  ['Popular Sub-Genres', 'Popular Sub-Genres', 'Nhánh phụ phổ biến'],
  ['Popular Themes', 'Popular Themes', 'Chủ đề phổ biến'],
  ['18+ Popular Themes', '18+ Popular Themes', 'Chủ đề 18+ phổ biến'],
  ['All Themes (A–Z)', 'All Themes (A–Z)', 'Tất cả chủ đề (A–Z)'],
  ['Mở hồ sơ tác phẩm', 'Open title dossier', 'Mở hồ sơ tác phẩm'],
  ['Mở hồ sơ tác phẩm ↗', 'Open title dossier ↗', 'Mở hồ sơ tác phẩm ↗'],
  ['Prev', 'Prev', 'Trước'],
  ['Next', 'Next', 'Sau'],
  ['Trang trước', 'Previous page', 'Trang trước'],
  ['Trang sau', 'Next page', 'Trang sau'],

  // Swipe Mode & Vibe Radar
  ['Vibe Radar', 'Vibe Radar', 'Biểu đồ Vibe Radar'],
  ['Genre Radar', 'Genre Radar', 'Radar Thể loại'],
  ['Theme Radar', 'Theme Radar', 'Radar Chủ đề'],
  ['Visual Radar', 'Visual Radar', 'Radar Mỹ thuật'],
  ['Up Next', 'Up Next', 'Tiếp theo'],
  ['Pass', 'Pass', 'Bỏ qua'],
  ['Watched', 'Watched', 'Đã xem'],
  ['Details', 'Details', 'Chi tiết'],
  ['Like', 'Like', 'Thích'],
  ['Watchlist', 'Watchlist', 'Xem sau'],
  ['Undo', 'Undo', 'Hoàn tác'],
  ['Xem chi tiết', 'View details', 'Xem chi tiết'],
  ['Lý do được đề xuất', 'Why this was recommended', 'Lý do được đề xuất'],
  ['Synopsis', 'Synopsis', 'Tóm tắt nội dung'],
  ['Thông tin sản xuất', 'Production details', 'Thông tin sản xuất'],
  ['Kênh xem chính thống', 'Official streaming platforms', 'Kênh xem chính thống'],
  ['Trailer', 'Trailer', 'Trailer'],
  ['UPDATED BY LIKE', 'UPDATED BY LIKE', 'CẬP NHẬT TỪ LƯỢT THÍCH'],
  ['UPDATED BY PASS', 'UPDATED BY PASS', 'CẬP NHẬT TỪ LƯỢT BỎ QUA'],
  ['LIVE TASTE DNA', 'LIVE TASTE DNA', 'TASTE DNA TRỰC TIẾP'],
  ['Mỗi lượt Like hoặc Pass sẽ phác họa dần bản đồ thể loại của bạn.', 'Each Like or Pass shapes your live genre taste map.', 'Mỗi lượt Thích hoặc Bỏ qua sẽ phác họa dần bản đồ thể loại của bạn.'],
  ['Theme Radar được học tự động từ các lượt Like và Pass theo mô típ.', 'Theme Radar learns automatically from your Likes and Passes.', 'Radar Chủ đề được học tự động từ các lượt Thích và Bỏ qua theo mô típ.'],

  // Benchmark
  ['Benchmark Suite.', 'Benchmark Suite.', 'Bộ Kiểm thử Engine.'],
  ['Run Benchmark', 'Run Benchmark', 'Chạy Benchmark'],
  ['Chạy lại Benchmark', 'Re-run Benchmark', 'Chạy lại Benchmark'],

  // YomiMatch
  ['Anime DNA →', 'Anime DNA →', 'Anime DNA →'],
  ['Đang đồng bộ hồ sơ gu…', 'Syncing taste profile…', 'Đang đồng bộ hồ sơ gu…'],
  ['Làm mới CF', 'Refresh CF', 'Làm mới CF'],
  ['Tất cả', 'All', 'Tất cả'],
  ['Blind Hook OFF', 'Blind Hook OFF', 'Hook ẩn tên TẮT'],
  ['Blind Hook ON', 'Blind Hook ON', 'Hook ẩn tên BẬT'],
  ['3-Second Hook', '3-Second Hook', 'Câu dẫn 3 giây'],
  ['Yomi Radar', 'Yomi Radar', 'Biểu đồ Yomi Radar'],
  ['Collaborative Filtering', 'Collaborative Filtering', 'Lọc cộng tác (CF)'],
  ['Đọc tiếp từ Anime đã thích (Knowledge Graph)', 'Read Next from Liked Anime (Knowledge Graph)', 'Đọc tiếp từ Anime đã thích (Đồ thị tri thức)'],
  ['Collaborative Filtering & Đề xuất cộng đồng', 'Collaborative Filtering & Community Picks', 'Lọc cộng tác & Đề xuất cộng đồng'],
  ['Không có bản Manga/Light Novel khớp bộ lọc hiện tại.', 'No Manga/Light Novel matches the current filter.', 'Không có bản Manga/Light Novel khớp bộ lọc hiện tại.'],
  ['Không có gợi ý khớp bộ lọc hiện tại.', 'No recommendations match the current filter.', 'Không có gợi ý khớp bộ lọc hiện tại.'],
  ['Tên đang ẩn (Blind Hook) — bấm để hiển thị', 'Title hidden (Blind Hook) — click to reveal', 'Tên đang ẩn (Blind Hook) — bấm để hiển thị'],
  ['Muốn đọc', 'Want to read', 'Muốn đọc'],
  ['Đã đọc', 'Read', 'Đã đọc'],
  ['Bỏ qua', 'Skip', 'Bỏ qua'],
  ['Skip', 'Skip', 'Bỏ qua'],
  ['Đọc chính thức', 'Official Reading Links', 'Kênh đọc chính thức'],
  ['Viết review', 'Write review', 'Viết đánh giá'],
  ['Gửi đánh giá', 'Submit review', 'Gửi đánh giá'],
  ['bản gốc', 'sources', 'bản gốc'],
  ['Catalog & Knowledge Graph', 'Catalog & Knowledge Graph', 'Kho truyện & Đồ thị tri thức'],

  // OtoMatch
  ['Chọn ngã rẽ chuyển bài siêu mượt', 'Choose your seamless next-track transition', 'Chọn ngã rẽ chuyển bài siêu mượt'],
  ['Chờ đúng điểm giao', 'Wait for cue node', 'Chờ đúng điểm giao'],
  ['Chuyển ngay', 'Switch now', 'Chuyển ngay'],
  ['BẤM ĐỂ PHÁT', 'CLICK TO PLAY', 'BẤM ĐỂ PHÁT'],
  ['ĐANG PHÁT', 'PLAYING', 'ĐANG PHÁT'],
  ['Resonate', 'Resonate', 'Yêu thích'],
  ['Đã lưu Mixtape', 'Saved to Library', 'Đã lưu vào Thư viện'],
  ['Vibe-to-Sound Bridge', 'Vibe-to-Sound Bridge', 'Cầu nối Vibe sang Âm nhạc'],
  ['Ý nghĩa & Bối cảnh', 'Story & Meaning', 'Ý nghĩa & Bối cảnh'],
  ['Lời bài hát', 'Lyrics', 'Lời bài hát'],
  ['Đóng', 'Close', 'Đóng'],
  ['SESSION TAPE TRAIL · HÀNH TRÌNH PHIÊN NGHE', 'SESSION TAPE TRAIL', 'HÀNH TRÌNH PHIÊN NGHE'],
  ['Giữ mạch', 'Same Orbit', 'Giữ mạch'],
  ['Đẩy nhịp', 'Lift Energy', 'Đẩy nhịp'],
  ['Trầm lắng', 'Deep Drift', 'Trầm lắng'],
  ['Tìm kiếm bài hát, nghệ sĩ…', 'Search tracks, artists…', 'Tìm kiếm bài hát, nghệ sĩ…'],
  ['Hoặc mở rộng thêm từ iTunes JP (vd: Casiopea, Lamp, Japanese Jazz…)', 'Or expand from iTunes JP (e.g. Casiopea, Lamp, Japanese Jazz…)', 'Hoặc mở rộng thêm từ iTunes JP (vd: Casiopea, Lamp, Japanese Jazz…)'],

  // PlayMatch
  ['Điều chỉnh khẩu vị Visual Novel trực tiếp', 'Tune Visual Novel Taste Live', 'Điều chỉnh khẩu vị Visual Novel trực tiếp'],
  ['Tìm tên VN, studio, tag niche…', 'Search VN titles, studios, niche tags…', 'Tìm tên VN, studio, tag niche…'],
  ['Chi tiết, Cấu hình & Reviews', 'Details, Specs & Reviews', 'Chi tiết, Cấu hình & Đánh giá'],
  ['Wishlist', 'Wishlist', 'Muốn chơi'],
  ['Đã chơi', 'Played', 'Đã chơi'],
  ['Ghim mẫu', 'Pin seed', 'Ghim mẫu'],
  ['Đã ghim', 'Pinned', 'Đã ghim'],
  ['+ Shelf', '+ Shelf', '+ Kệ'],
  ['Cấu hình tối thiểu & Cấu hình khuyến nghị', 'Minimum & Recommended System Specs', 'Cấu hình tối thiểu & Cấu hình khuyến nghị'],
  ['HỆ ĐIỀU HÀNH', 'OPERATING SYSTEM', 'HỆ ĐIỀU HÀNH'],
  ['GAME ENGINE (VNDB)', 'GAME ENGINE (VNDB)', 'ENGINE GAME (VNDB)'],
  ['LỒNG TIẾNG (VOICE)', 'VOICE ACTING', 'LỒNG TIẾNG'],
  ['Lồng tiếng toàn bộ (Fully voiced)', 'Fully voiced', 'Lồng tiếng toàn bộ'],
  ['Gợi ý chéo từ bộ sưu tập Niche thật', 'Cross-Collection Niche Recommendations', 'Gợi ý chéo từ bộ sưu tập Niche thật'],
  ['Bộ sưu tập Niche thật hiện có', 'Available Niche Collections', 'Bộ sưu tập Niche thật hiện có'],
  ['Bộ sưu tập Niche thật & Gợi ý chéo cộng đồng', 'Real Niche Collections & Community Cross-Recommendations', 'Bộ sưu tập Niche thật & Gợi ý chéo cộng đồng'],
  ['Tạo bộ sưu tập Niche mới', 'Create New Niche Collection', 'Tạo bộ sưu tập Niche mới'],
  ['Nhập bộ sưu tập thật từ tài khoản VNDB', 'Import Real Collection from VNDB Account', 'Nhập bộ sưu tập thật từ tài khoản VNDB'],
  ['Nhập VNDB User ID (vd: u168719)', 'Enter VNDB User ID (e.g. u168719)', 'Nhập VNDB User ID (vd: u168719)'],
  ['Có bản dịch Việt', 'Vietnamese patch', 'Có bản dịch Việt'],
  ['Có bản dịch tiếng Việt', 'Has Vietnamese translation', 'Có bản dịch tiếng Việt'],
  ['Tất cả thời lượng', 'All lengths', 'Tất cả thời lượng'],
  ['Ngắn (<10h)', 'Short (<10h)', 'Ngắn (<10h)'],
  ['Vừa (10–30h)', 'Medium (10–30h)', 'Vừa (10–30h)'],
  ['Dài (30h+)', 'Long (30h+)', 'Dài (30h+)'],
  ['Tạo bộ sưu tập', 'Create collection', 'Tạo bộ sưu tập'],
  ['Nhập từ VNDB', 'Import from VNDB', 'Nhập từ VNDB'],
  ['Tìm nhanh trong toàn bộ database VN…', 'Quick search across VN database…', 'Tìm nhanh trong toàn bộ kho VN…'],

  // TabiMatch
  ['Street View & Bản đồ thực địa', 'Street View & Field Map', 'Street View & Bản đồ thực địa'],
  ['Visual-to-Place Bridge', 'Visual-to-Place Bridge', 'Cầu nối Mỹ thuật sang Địa danh'],
  ['Đã đi', 'Visited', 'Đã đi'],
  ['Muốn đến', 'Want to visit', 'Muốn đến'],
  ['Mở Street View', 'Open Street View', 'Mở Street View'],
  ['360° STREET VIEW · XOAY TRỰC TIẾP TRONG KHUNG', '360° STREET VIEW · DRAG TO LOOK AROUND', 'PHỐ THỰC TẾ 360° · XOAY TRỰC TIẾP TRONG KHUNG'],
  ['INTERACTIVE MAP · BẢN ĐỒ TƯƠNG TÁC', 'INTERACTIVE PILGRIMAGE MAP', 'BẢN ĐỒ HÀNH HƯƠNG TƯƠNG TÁC'],

  // Unified Library Hub & Account Preferences
  ['My Library.', 'My Library.', 'Thư viện của tôi.'],
  ['Pick 1 Tonight', 'Pick 1 Tonight', 'Chọn 1 cho tối nay'],
  ['Mới nhất', 'Newest', 'Mới nhất'],
  ['A → Z', 'A → Z', 'A → Z'],
  ['Tất cả Anime', 'All Anime', 'Tất cả Anime'],
  ['Tất cả Manga / Light Novel', 'All Manga / Light Novel', 'Tất cả Manga / Light Novel'],
  ['Tất cả Âm Nhạc', 'All Music', 'Tất cả Âm Nhạc'],
  ['Tất cả Visual Novel', 'All Visual Novels', 'Tất cả Visual Novel'],
  ['Tất cả Địa điểm', 'All Places', 'Tất cả Địa điểm'],
  ['Chưa có anime trong mục Watchlist.', 'No anime in Watchlist yet.', 'Chưa có anime trong mục Xem sau.'],
  ['Tên mới', 'New name', 'Tên mới'],
  ['Phân loại', 'Category', 'Phân loại'],
  ['Hủy', 'Cancel', 'Hủy'],
  ['Lưu', 'Save', 'Lưu'],
  ['Xóa', 'Delete', 'Xóa'],
  ['Nhãn phân loại (tùy chọn, vd: Chill / Top 10)', 'Category label (optional, e.g. Chill / Top 10)', 'Nhãn phân loại (tùy chọn, vd: Chill / Top 10)'],
  ['Tên playlist (vd: Late Night City Pop)', 'Playlist name (e.g. Late Night City Pop)', 'Tên playlist (vd: Late Night City Pop)'],
  ['Tên folder (vd: Cày cuối tuần)', 'Folder name (e.g. Weekend Binge)', 'Tên thư mục (vd: Cày cuối tuần)'],
  ['Tải ảnh từ máy', 'Upload photo', 'Tải ảnh từ máy'],
  ['Lưu hồ sơ tài khoản', 'Save account profile', 'Lưu hồ sơ tài khoản'],
  ['Hoặc dán link ảnh https://...', 'Or paste image URL https://...', 'Hoặc dán link ảnh https://...'],
  ['Để trống nếu không đổi', 'Leave blank to keep current', 'Để trống nếu không đổi'],
  ['DISCOVERY MODE', 'DISCOVERY MODE', 'CHẾ ĐỘ KHÁM PHÁ'],
  ['DISPLAY LANGUAGE · NGÔN NGỮ HIỂN THỊ', 'DISPLAY LANGUAGE', 'NGÔN NGỮ HIỂN THỊ'],
  ['Mật khẩu hiện tại', 'Current password', 'Mật khẩu hiện tại'],
  ['Mật khẩu mới', 'New password', 'Mật khẩu mới'],
  ['Tên hiển thị', 'Display name', 'Tên hiển thị'],
  ['Tiểu sử (Bio)', 'Bio', 'Tiểu sử (Bio)'],
  ['Màu viền hồ sơ', 'Profile accent color', 'Màu viền hồ sơ'],
  ['Giao diện (Theme)', 'Visual Theme', 'Giao diện (Theme)'],
  ['Chế độ 18+ NSFW', '18+ NSFW Mode', 'Chế độ 18+ NSFW'],
  ['Số lượng', 'Count', 'Số lượng'],
  ['Phổ biến', 'Popular', 'Phổ biến'],
  ['EYE-CANDY FIRST', 'EYE-CANDY FIRST', 'ƯU TIÊN MỸ THUẬT'],
  ['CONTENT FIRST', 'CONTENT FIRST', 'ƯU TIÊN NỘI DUNG'],
  ['LAPSED USER', 'LAPSED USER', 'QUAY LẠI XEM ANIME'],

  // Tutorial Headings
  ['5 Thế Giới Của Project Musubi', 'The 5 Worlds of Project Musubi', '5 Thế Giới Của Project Musubi'],
  ['Chọn Giao Diện (Theme) Yêu Thích', 'Choose Your Favorite Theme', 'Chọn Giao Diện (Theme) Yêu Thích'],
  ['Hướng Dẫn Riêng Cho Từng Mục', 'Per-App Interactive Guides', 'Hướng Dẫn Riêng Cho Từng Mục'],
  ['Bấm Vào Swipe Mode', 'Enter Swipe Mode', 'Bấm Vào Chế Độ Quẹt Thẻ'],
  ['Cách Đọc Thẻ Gợi Ý & Phím Tắt', 'Reading Cards & Keyboard Shortcuts', 'Cách Đọc Thẻ Gợi Ý & Phím Tắt'],
  ['Nhiệm Vụ: Like Bộ Anime Đầu Tiên', 'Mission: Like Your First Anime', 'Nhiệm Vụ: Thích Bộ Anime Đầu Tiên'],
  ['Biểu Đồ Vibe Radar Thời Gian Thực', 'Live Vibe Radar Chart', 'Biểu Đồ Vibe Radar Thời Gian Thực'],
  ['Chuyển Sang Tab Discover', 'Switch to Discover', 'Chuyển Sang Mục Khám Phá'],
  ['Nâng Cao: Lọc Sâu & Tìm Kiếm Kho Anime', 'Advanced: Deep Filters & Search', 'Nâng Cao: Lọc Sâu & Tìm Kiếm Kho Anime'],
  ['Nâng Cao: Account Profile & 5-Domain Library', 'Advanced: Account Profile & 5-Domain Library', 'Nâng Cao: Hồ Sơ Tài Khoản & Thư Viện 5 Phân Hệ'],
  ['2 Không Gian Của YomiMatch', 'The 2 Spaces of YomiMatch', '2 Không Gian Của YomiMatch'],
  ['2 Chế Độ Nghe Nhạc OtoMatch', 'The 2 Modes of OtoMatch', '2 Chế Độ Nghe Nhạc OtoMatch'],
  ['2 Khu Vực Visual Novel Console', 'The 2 Areas of PlayMatch', '2 Khu Vực Bảng Điều Khiển VN'],
  ['2 Góc Nhìn Du Lịch Hành Hương TabiMatch', 'The 2 Views of TabiMatch', '2 Góc Nhìn Du Lịch Hành Hương TabiMatch'],
  ['Trung Tâm Hồ Sơ Account Profile', 'Account Profile Center', 'Trung Tâm Hồ Sơ Tài Khoản'],
];

const EN_EXACT = new Map<string, string>();
const VI_EXACT = new Map<string, string>();
const EN_LOWER = new Map<string, string>();
const VI_LOWER = new Map<string, string>();

const registerPhrase = (src: string, en: string, vi?: string) => {
  const norm = src.replace(/\s+/g, ' ').trim();
  if (!norm) return;
  EN_EXACT.set(norm, en);
  EN_LOWER.set(norm.toLowerCase(), en);
  const viVal = vi ?? norm;
  VI_EXACT.set(norm, viVal);
  VI_LOWER.set(norm.toLowerCase(), viVal);
};

for (const [src, en, vi] of UI_PHRASES) {
  registerPhrase(src, en, vi);
}
for (const [src, en, vi] of EXTRA_UI_PHRASES) {
  registerPhrase(src, en, vi);
}

type PatternRule = { re: RegExp; en: string; vi: string };
const PATTERN_RULES: PatternRule[] = [
  { re: /^(\d+) TÁC PHẨM$/i, en: '$1 TITLES', vi: '$1 TÁC PHẨM' },
  { re: /^(\d+) GỢI Ý$/i, en: '$1 PICKS', vi: '$1 GỢI Ý' },
  { re: /^(\d+) THẺ · (\d+) WANT · (\d+) READ$/i, en: '$1 CARDS · $2 WANT · $3 READ', vi: '$1 THẺ · $2 MUỐN ĐỌC · $3 ĐÃ ĐỌC' },
  { re: /^Từ:\s*(.+)$/, en: 'From: $1', vi: 'Từ: $1' },
  { re: /^\+(\d+) độc giả đề xuất$/, en: '+$1 reader recommendations', vi: '+$1 độc giả đề xuất' },
  { re: /^([0-9,]+) RESULTS · PAGE (\d+)\/(\d+)$/, en: '$1 RESULTS · PAGE $2/$3', vi: '$1 KẾT QUẢ · TRANG $2/$3' },
  { re: /^([0-9,]+) RESULTS$/, en: '$1 RESULTS', vi: '$1 KẾT QUẢ' },
  { re: /^(\d+) LIKES · (\d+) PASSES$/, en: '$1 LIKES · $2 PASSES', vi: '$1 THÍCH · $2 BỎ QUA' },
  { re: /^Kho \((\d+)\)$/, en: 'Catalog ($1)', vi: 'Kho ($1)' },
  { re: /^Interactive Recommender \((\d+)\)$/, en: 'Interactive Recommender ($1)', vi: 'Bảng điều khiển VN ($1)' },
  { re: /^Niche Collections(?: thật)? \((\d+)\)$/, en: 'Niche Collections ($1)', vi: 'Bộ sưu tập Niche ($1)' },
  { re: /^Swipe & Blind Hook \((\d+)\)$/, en: 'Swipe & Blind Hook ($1)', vi: 'Quẹt & Hook ẩn tên ($1)' },
  { re: /^(\d+) mục đã lưu$/, en: '$1 saved items', vi: '$1 mục đã lưu' },
  { re: /^EXCLUDE TAGS · LOẠI TRỪ KHÔNG MONG MUỐN \((\d+) ĐÃ CHẶN\)$/, en: 'EXCLUDE TAGS ($1 BLOCKED)', vi: 'LOẠI TRỪ THẺ KHÔNG MONG MUỐN ($1 ĐÃ CHẶN)' },
  { re: /^DEMOGRAPHICS · (\d+) SELECTED$/, en: 'DEMOGRAPHICS · $1 SELECTED', vi: 'ĐỐI TƯỢNG ĐỘC GIẢ · ĐÃ CHỌN $1' },
  { re: /^Đánh giá từ người chơi \((\d+)\)$/, en: 'Player Reviews ($1)', vi: 'Đánh giá từ người chơi ($1)' },
  { re: /^Tìm trong thư viện (.+)\.\.\.$/, en: 'Search $1 library...', vi: 'Tìm trong thư viện $1...' },
  { re: /^Xem nổi bật:\s*(.+)$/, en: 'Featured: $1', vi: 'Xem nổi bật: $1' },
  { re: /^Lưu (folder|playlist)$/i, en: 'Save $1', vi: 'Lưu $1' },
  { re: /^Mở (.+) →$/, en: 'Open $1 →', vi: 'Mở $1 →' },
  { re: /^Liked \((\d+)\)$/, en: 'Liked ($1)', vi: 'Đã thích ($1)' },
  { re: /^Watchlist \((\d+)\)$/, en: 'Watchlist ($1)', vi: 'Xem sau ($1)' },
  { re: /^Watched \((\d+)\)$/, en: 'Watched ($1)', vi: 'Đã xem ($1)' },
  { re: /^Passed \((\d+)\)$/, en: 'Passed ($1)', vi: 'Đã bỏ qua ($1)' },
  { re: /^DB THẬT \(POSTGRES\): (\d+) VISUAL NOVELS$/, en: 'LIVE DB (POSTGRES): $1 VISUAL NOVELS', vi: 'DỮ LIỆU THẬT (POSTGRES): $1 VISUAL NOVEL' },
  ...EXTRA_PATTERN_RULES.map((r) => ({ re: r.re, en: r.en, vi: r.vi ?? '$&' })),
];

function isAllUpper(str: string): boolean {
  return /[A-ZÀ-Ỹ]/.test(str) && str === str.toUpperCase() && str !== str.toLowerCase();
}

function translateSingleClause(norm: string, lang: DisplayLanguage): string | null {
  const exactMap = lang === 'en' ? EN_EXACT : VI_EXACT;
  const hit = exactMap.get(norm);
  if (hit !== undefined) return hit;

  const lowerMap = lang === 'en' ? EN_LOWER : VI_LOWER;
  const lowerHit = lowerMap.get(norm.toLowerCase());
  if (lowerHit !== undefined) {
    return isAllUpper(norm) ? lowerHit.toUpperCase() : lowerHit;
  }

  for (const rule of PATTERN_RULES) {
    if (rule.re.test(norm)) {
      if (lang === 'vi' && rule.vi === '$&') return null;
      return norm.replace(rule.re, lang === 'en' ? rule.en : rule.vi);
    }
  }
  return null;
}

export function translateText(raw: string, lang: DisplayLanguage): string {
  if (lang === 'default') return raw;
  const lead = raw.match(/^\s*/)?.[0] ?? '';
  const trail = raw.match(/\s*$/)?.[0] ?? '';
  const core = raw.replace(/\s+/g, ' ').trim();
  if (!core || core.length > 1800) return raw;

  const direct = translateSingleClause(core, lang);
  if (direct !== null) return `${lead}${direct}${trail}`;

  // Handle compound sentences joined by " · " (e.g., Collaborative Filtering / Pick 1 Tonight reasons)
  if (core.includes(' · ')) {
    const hasTrailingDot = core.endsWith('.');
    const stripped = hasTrailingDot ? core.slice(0, -1) : core;
    const parts = stripped.split(' · ');
    let changed = false;
    const mapped = parts.map((p) => {
      const partNorm = p.trim();
      const trPart = translateSingleClause(partNorm, lang);
      if (trPart !== null && trPart !== partNorm) {
        changed = true;
        return trPart;
      }
      return partNorm;
    });
    if (changed) {
      const joined = mapped.join(' · ') + (hasTrailingDot ? '.' : '');
      return `${lead}${joined}${trail}`;
    }
  }

  return raw;
}

const textRecordMap = new WeakMap<Text, { orig: string; applied: string }>();
const attrRecordMap = new WeakMap<
  Element,
  {
    origPlaceholder?: string;
    appliedPlaceholder?: string;
    origTitle?: string;
    appliedTitle?: string;
  }
>();

function shouldSkipElement(el: Element | null): boolean {
  if (!el) return true;
  if (el.closest('script, style, code, pre, svg, [data-no-auto-translate="true"]')) return true;
  return false;
}

function applyTranslationToSubtree(root: Node, lang: DisplayLanguage) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let node: Node | null = walker.currentNode;
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const tNode = node as Text;
      if (!shouldSkipElement(tNode.parentElement)) {
        const current = tNode.nodeValue ?? '';
        let rec = textRecordMap.get(tNode);
        if (!rec) {
          rec = { orig: current, applied: current };
          textRecordMap.set(tNode, rec);
        } else if (current !== rec.applied) {
          // React updated this node dynamically — adopt new source string
          rec.orig = current;
          rec.applied = current;
        }
        const next = lang === 'default' ? rec.orig : translateText(rec.orig, lang);
        if (next !== current) {
          rec.applied = next;
          tNode.nodeValue = next;
        }
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element;
      if (!shouldSkipElement(el)) {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
          const ph = el.getAttribute('placeholder');
          if (ph) {
            let rec = attrRecordMap.get(el);
            if (!rec) {
              rec = { origPlaceholder: ph, appliedPlaceholder: ph };
              attrRecordMap.set(el, rec);
            } else if (ph !== rec.appliedPlaceholder) {
              rec.origPlaceholder = ph;
              rec.appliedPlaceholder = ph;
            }
            const nextPh = lang === 'default' ? (rec.origPlaceholder ?? ph) : translateText(rec.origPlaceholder ?? ph, lang);
            if (nextPh !== ph) {
              rec.appliedPlaceholder = nextPh;
              el.setAttribute('placeholder', nextPh);
            }
          }
        }
        const titleAttr = el.getAttribute('title');
        if (titleAttr) {
          let rec = attrRecordMap.get(el);
          if (!rec) {
            rec = { origTitle: titleAttr, appliedTitle: titleAttr };
            attrRecordMap.set(el, rec);
          } else if (titleAttr !== rec.appliedTitle) {
            rec.origTitle = titleAttr;
            rec.appliedTitle = titleAttr;
          }
          const nextTitle = lang === 'default' ? (rec.origTitle ?? titleAttr) : translateText(rec.origTitle ?? titleAttr, lang);
          if (nextTitle !== titleAttr) {
            rec.appliedTitle = nextTitle;
            el.setAttribute('title', nextTitle);
          }
        }
      }
    }
    node = walker.nextNode();
  }
}

const LanguageContext = createContext<DisplayLanguage>('default');

export function LanguageProvider({
  language,
  children,
}: {
  language: DisplayLanguage;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const rootEl = document.body || document.getElementById('root');
    if (!rootEl) return;

    let rafId = 0;
    const run = () => {
      rafId = 0;
      applyTranslationToSubtree(rootEl, language);
    };

    run();
    if (language === 'default') return;

    const observer = new MutationObserver(() => {
      if (!rafId) rafId = window.requestAnimationFrame(run);
    });
    observer.observe(rootEl, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [language]);

  return React.createElement(LanguageContext.Provider, { value: language }, children);
}

export function useLanguage(): DisplayLanguage {
  return useContext(LanguageContext);
}
