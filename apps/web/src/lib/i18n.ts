import React, { createContext, useContext } from 'react';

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
  'nav.discover': 'Discover',
  'nav.swipe': 'Swipe Mode',
  'nav.benchmark': 'Benchmark',
  'nav.library': 'My Library',
  'nav.preferences': 'Preferences',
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
  'topbar.nsfwOn': '18+ NSFW ON',
  'topbar.nsfwOff': '18+ NSFW OFF',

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
  'nav.discover': 'Khám phá',
  'nav.swipe': 'Quẹt thẻ',
  'nav.benchmark': 'Đánh giá Engine',
  'nav.library': 'Thư viện của tôi',
  'nav.preferences': 'Tùy chỉnh & Gu',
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
  'topbar.changelog': 'Cập nhật',
  'topbar.changelogTitle': 'Xem nhật ký cập nhật trang web (Changelog)',
  'topbar.themeTitle': 'Đổi giao diện Theme',
  'topbar.langTitle': 'Ngôn ngữ hiển thị (Default / English / Tiếng Việt)',
  'topbar.logout': 'Thoát',
  'topbar.login': 'Đăng nhập',
  'topbar.nsfwOn': '18+ BẬT',
  'topbar.nsfwOff': '18+ TẮT',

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
  'nav.discover': 'Discover',
  'nav.swipe': 'Swipe Mode',
  'nav.benchmark': 'Benchmark',
  'nav.library': 'My Library',
  'nav.preferences': 'Preferences',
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
  'topbar.nsfwOn': '18+ NSFW ON',
  'topbar.nsfwOff': '18+ NSFW OFF',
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

const LanguageContext = createContext<DisplayLanguage>('default');

export function LanguageProvider({
  language,
  children,
}: {
  language: DisplayLanguage;
  children: React.ReactNode;
}) {
  return React.createElement(LanguageContext.Provider, { value: language }, children);
}

export function useLanguage(): DisplayLanguage {
  return useContext(LanguageContext);
}
