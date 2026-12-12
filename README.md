# Project Musubi 1.0.5 (結び)

![Version](https://img.shields.io/badge/Version-1.0.5-c83e37)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?logo=react)
![Fastify](https://img.shields.io/badge/Fastify-000000?logo=fastify)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![License](https://img.shields.io/badge/License-Non--Commercial-1B365D)

> **One taste. Five worlds. Zero cold-start friction.**
> **Project Musubi 1.0.5** là hệ sinh thái khám phá văn hóa Nhật Bản xuyên miền được phát triển bởi **Nhóm Ngũ Vị Hương (Lớp 25C04 — Khoa CNTT, Trường ĐH Khoa học Tự nhiên, ĐHQG TP.HCM)** cho đồ án môn **Computational Thinking**. Từ **Inside-Out Taste DNA** ở **AniMatch**, sợi chỉ đỏ *Musubi* kết nối liên thông sang **Manga & Light Novel (YomiMatch)**, **Âm nhạc Nhật Bản (OtoMatch)**, **Visual Novel (PlayMatch)** và **Địa danh hành hương Seichi Junrei (TabiMatch)** trên nền tảng đám mây thống nhất.

---

## Mục lục

- [1. Tổng quan Project Musubi 1.0.5 & 4 Trụ cột Tư duy Tính toán](#1-tổng-quan-project-musubi-105--4-trụ-cột-tư-duy-tính-toán)
- [2. Tài khoản, Onboarding & Hướng dẫn tương tác](#2-tài-khoản-onboarding--hướng-dẫn-tương-tác)
- [3. Giao diện, 5 Chủ đề (Themes), Sidebar & Đa ngôn ngữ](#3-giao-diện-5-chủ-đề-themes-sidebar--đa-ngôn-ngữ)
- [4. Account Profile: My Library 5 Phân hệ & Preferences](#4-account-profile-my-library-5-phân-hệ--preferences)
- [5. Năm Thế giới của Project Musubi](#5-năm-thế-giới-của-project-musubi)
  - [5.1. AniMatch — Anime Recommendation Engine](#51-animatch--anime-recommendation-engine)
  - [5.2. YomiMatch — Manga & Light Novel](#52-yomimatch--manga--light-novel)
  - [5.3. OtoMatch — Midnight Sonic Orbit](#53-otomatch--midnight-sonic-orbit)
  - [5.4. PlayMatch — Visual Novel Console & Dossier](#54-playmatch--visual-novel-console--dossier)
  - [5.5. TabiMatch — 360° Street View & Seichi Junrei](#55-tabimatch--360-street-view--seichi-junrei)
- [6. Kiến trúc Cloud & Cấu trúc Workspace](#6-kiến-trúc-cloud--cấu-trúc-workspace)
- [7. Benchmark, Kiểm thử & Báo cáo Chi tiết](#7-benchmark-kiểm-thử--báo-cáo-chi-tiết)
- [8. Bảo mật, CI/CD & Giấy phép (Non-Commercial)](#8-bảo-mật-cicd--giấy-phép-non-commercial)

---

## 1. Tổng quan Project Musubi 1.0.5 & 4 Trụ cột Tư duy Tính toán

- **Hành trình tiến hóa:** Xuất phát từ nguyên mẫu sơ khai *Anime Starter* (41 tựa phim gắn nhãn thủ công), hệ thống đã phát triển thành nền tảng xuyên miền **5 phân hệ ngang hàng** (**AniMatch · YomiMatch · OtoMatch · PlayMatch · TabiMatch**) cùng **Account Profile** và mục **UPDATES → Changelog (`v1.0.0`–`v1.0.5`)**.
- **Inside-Out Taste DNA:** Thay vì xếp hạng đại trà (*Outside-In*), hệ thống học gu thể loại, mô típ (*themes*), thẩm mỹ thị giác (**SigLIP 768-dim** đã *mean-centered*), bảng màu và thập niên từ chính các lượt quẹt thẻ 0 ms của bạn để chuyển giao tri thức sang 4 loại hình còn lại.
- **100% Cloud Persistence:** Toàn bộ tài khoản, phiên đăng nhập, hồ sơ gu, lịch sử swipe, thư viện 5 phân hệ, folder/playlist cá nhân, ngôn ngữ hiển thị và bài đánh giá đều lưu trực tiếp trên **PostgreSQL 17 (Neon)**.

### Áp dụng 4 Trụ cột Tư duy Tính toán (Computational Thinking)

| Trụ cột | Ứng dụng cốt lõi trong Project Musubi |
| :--- | :--- |
| **Decomposition** | Phân rã bài toán thành 7 bài toán con (*Cold-Start, Popularity Bias, Khoảng cách thị giác, Trôi dạt gu, Spoiler hậu truyện, Bong bóng lọc, Thiếu minh bạch*) và kiến trúc Monorepo 4 tầng (`apps/web`, `apps/api`, `packages/engine`, Python offline pipeline). |
| **Pattern Recognition** | Phát hiện hiện tượng dị hướng hình nón (*Cone Anisotropy*, cosine nền `0,71 → ~0` sau *mean-centering*), phân bố long-tail TF-IDF, cấu trúc tiền truyện 5 thế hệ, giao thoa gu xuyên miền và ngưỡng mỏi 3 lượt *Pass/Watched* liên tiếp. |
| **Abstraction** | Trừu tượng hóa tác phẩm thành vector đa kênh (`d_x` TF-IDF + `v_x` SigLIP 768-d), người dùng thành `TasteProfile`, cử chỉ quẹt 4 hướng thành hook dùng chung `useMusubiSwipe`, và kho lưu trữ 5 app thành `UnifiedLibraryHub`. |
| **Algorithm Design** | Kết hợp Rocchio có suy giảm thời gian (`0,95` / `tau=0,4` sau 14 ngày), Bayesian Quality Smoothing (`C=2500, m=7,2`), Strict Sequel Gate 5 thế hệ, MMR (`lambda=0,75 → 0,57`) + Auto-Pivot, 2-Hop Community CF & Local User-KNN, Camelot Wheel Harmonic Mixing. |

---

## 2. Tài khoản, Onboarding & Hướng dẫn tương tác

- **Đăng nhập & Đăng ký bảo mật:**
  - Hỗ trợ **Email / Mật khẩu** và **Google Sign-In** (Google Identity Services).
  - Xác thực bằng **HttpOnly Session Cookie (`animatch_sid`)** đi qua same-origin proxy (`/api/*`) giữa Vercel và Railway.
- **Quy trình người dùng mới (First-Run Flow):**
  1. **Project Musubi Auth Gate:** Màn hình chào mừng *“One taste. Five worlds.”* để đăng nhập hoặc tạo tài khoản.
  2. **AniMatch Onboarding:** Chọn chế độ khám phá, thể loại & mô típ yêu thích để khởi tạo **Anime DNA** ban đầu.
  3. **Tutorial Tương tác (Manga Speech-Bubble):** Khoanh sáng trực tiếp vào vùng thao tác (*click-through spotlight*), chờ người dùng thực hiện hành động thật (bấm nút, đổi tab, Like bộ Anime đầu tiên…) rồi tự động chuyển bước. Khung bubble có thể **kéo di chuyển tự do** trên màn hình.
  4. **Mở khóa 4 Thế giới:** Sau khi **Like bộ Anime đầu tiên**, hệ thống mở khóa toàn bộ **YomiMatch, OtoMatch, PlayMatch và TabiMatch**.
- **Hướng dẫn theo từng trang:** Nút **`? Hướng dẫn`** ngay trên thanh Topbar luôn mở đúng bộ hướng dẫn tương tác cho phân hệ bạn đang đứng (AniMatch 10 bước, YomiMatch 7 bước, OtoMatch 6 bước, PlayMatch 6 bước, TabiMatch 5 bước, Account Profile 7 bước).

---

## 3. Giao diện, 5 Chủ đề (Themes), Sidebar & Đa ngôn ngữ

- **5 Chủ đề đồng bộ theo tài khoản:** Chuyển đổi tức thì trên thanh Topbar:

| Theme | ID | Phong cách thị giác |
| --- | --- | --- |
| **Midnight Atelier** | `dark` | Nền sơn mài tối `#0a0a0c`, nhấn vàng champagne `#c9b795` |
| **Studio Light** | `light` | Nền giấy gallery sáng `#f6f4ee`, nhấn đỏ chu sa `#c83e2b` |
| **Bauhaus Construct** | `bauhaus` | Hình học 1919 viền đậm `#141414`, tam sắc Đỏ · Vàng · Xanh Cobalt |
| **Kyoto Washi** | `washi` | Giấy dó thủ công ấm `#efe7d6` & dấu triện đỏ son *Shu-iro* `#b83227` |
| **Matcha Dusk** | `matcha` | Xanh lục trà trầm `#0e1511` & điểm nhấn matcha `#84b86c` |

- **Ngôn ngữ hiển thị 3 chế độ (`Default / English / Tiếng Việt`):** Chọn trực tiếp ở góc phải Topbar hoặc trong *Preferences*. Bộ dịch (`LanguageProvider` + `i18nContentEn.ts`) chuyển ngữ toàn bộ nút bấm, bộ lọc, lý do CF, lời giải thích, liner notes nhạc và hướng dẫn du lịch mà vẫn giữ nguyên tên gốc tác phẩm.
- **Sidebar & Topbar tinh gọn:** Sidebar hỗ trợ **thu gọn (`72px`)**, **cuộn dọc mượt** để luôn truy cập được *Account Profile*, đặt menu con lên trên *Musubi Suite* và bổ sung mục **UPDATES → Changelog (`v1.0.0`–`v1.0.5`)**. Topbar tinh gọn chỉ giữ Hướng dẫn, Theme, Account và Ngôn ngữ (các mục *18+ NSFW* và *Đăng xuất* tập trung trong *Preferences*).

---

## 4. Account Profile: My Library 5 Phân hệ & Preferences

Mục **Account Profile** tách thành 2 không gian chuyên biệt:

- **My Library (`#account/library`):**
  - Chia thành 5 kho thư viện poster đứng sắc nét: **Anime · Manga / Light Novel · Âm Nhạc · Visual Novel · Địa điểm**.
  - **Pick 1 Tonight riêng cho từng phân hệ:** Chọn nhanh 1 tác phẩm hợp tâm trạng tối nay ngay trong kho đang mở.
  - **Folders & Playlists tùy chỉnh:** Tự tạo thư mục (hoặc Playlist riêng cho Âm Nhạc), chọn màu nhận diện, gắn nhãn phân loại và dùng nút `←` / `→` để sắp xếp lại thứ tự các mục theo ý muốn.
- **Preferences (`#account/preferences`):**
  - **Tùy biến hồ sơ:** Upload trực tiếp ảnh **Avatar** từ máy (tự nén tối ưu 256×256), sửa tên hiển thị, Bio và màu khung hồ sơ.
  - **Discovery Mode & Gu thưởng thức:** Chuyển đổi nhanh chế độ gợi ý, sở thích thể loại/mô típ và bật/tắt **18+ NSFW Mode**.
  - **Exclude Tags (Loại trừ không mong muốn):** Chọn các thể loại hoặc mô típ muốn chặn vĩnh viễn khỏi deck gợi ý.

---

## 5. Năm Thế giới của Project Musubi

### 5.1. AniMatch — *Anime Recommendation Engine*

- **3 Chế độ gợi ý:**
  - **Eye-Candy First** (`15% Genre · 15% Theme · 70% Visual`): Ưu tiên thẩm mỹ, nét vẽ, ánh sáng và bảng màu thông qua **SigLIP 768-dim Dense Visual Embeddings**.
  - **Content First** (`48% Genre · 42% Theme · 10% Visual`): Tập trung vào cốt truyện, thể loại và mô típ.
  - **Lapsed User** (`38% Genre · 37% Theme · 25% Visual`): Cân bằng lại gu hiện tại khi quay lại xem anime.
- **0ms Optimistic Swipe & Phím tắt:** `→` Like · `←` Pass · `↑` Watched · `↓` Chi tiết; hỗ trợ **Undo**, **Auto-Pivot** bằng thuật toán **MMR Diversity** và **Strict Sequel Gate** (ẩn hậu truyện cho tới khi xem tiền truyện).
- **Live Vibe Radar:** Biểu đồ đa giác 3 tab (*Genre · Theme · Visual*) cập nhật tức thì theo từng lượt quẹt.
- **Discover Catalog:** Kho **13.138+ anime** lọc sâu theo thể loại, mô típ, định dạng, điểm số, thập kỷ và tìm kiếm tức thì.

### 5.2. YomiMatch — *Manga & Light Novel*

- **2 Không gian gọn nhẹ:** **Swipe & Blind Hook** (làm mờ bìa, ẩn tên để chọn qua **1 câu hook cốt truyện** không spoiler) và **Catalog & Graph** (toàn bộ mục đã lưu quy tụ về *Account Profile → My Library*).
- **Knowledge Graph & 3-Slice Discovery:** Truy vết cạnh `SOURCE / ADAPTATION / SIDE_STORY / SPIN_OFF / SEQUEL / PREQUEL` bằng truy vấn lô `Page(idMal_in)` + `MANGA_FIELDS_CORE` (chống lỗi quá tải GraphQL), kết hợp **2-Hop Community CF + Local User-KNN**, **3 lát cắt khám phá song song** (Manga, Light Novel, One-Shot) và nút **`+`** lưu nhanh thẳng vào *My Library*.
- **Reader Reviews & Bản quyền:** Đọc và viết review (lưu PostgreSQL), liên kết tới các nền tảng đọc bản quyền ưu tiên **JP → EN**.

### 5.3. OtoMatch — *Midnight Sonic Orbit*

- **2 Không gian tập trung:** **Sonic Orbit** (phòng nghe đĩa than 60fps trên Web Audio API, Radial FFT Visualizer, Audio Stream Proxy) và **Track Catalog** (duyệt & mở rộng trực tiếp từ Apple iTunes JP; danh sách đã lưu đồng bộ về *Account Profile → My Library → Âm Nhạc*).
- **Phrase-Quantized DJ Crossfader:** Gợi ý 3 **Vệ tinh chuyển nhịp** (*Giữ mạch · Đẩy nhịp · Trầm lắng*) dựa trên hòa âm **Camelot Wheel (`1A–12B`)** và **BPM**, tự chuyển mượt tại **Cue Node** hoặc **Smart Cue Skip**.
- **Kho nhạc Nhật thật:** **1.256+ bài nhạc Nhật Bản** (City Pop, Jazz Fusion, Shibuya-kei, Lo-Fi, Shoegaze, Math Rock, Wagakki, J-Rock…), kèm câu chuyện văn hóa, ý nghĩa bài hát và lời bài hát từ **LRCLIB**.

### 5.4. PlayMatch — *Visual Novel Console & Dossier*

- **Interactive Console (`0ms` Re-rank):** 3 thanh trượt **Popular ↔ Deep Niche**, **Classic ↔ Recent**, **Niche Shelves ↔ Anime DNA**; lọc theo thời lượng, thể loại, **Có bản dịch tiếng Việt**, **OELVN / Non-JP** và **Seed Anchoring** trên kho **647+ Visual Novel** từ VNDB Kana API v2.
- **16:9 Hero Spotlight & CG Filmstrip:** Tôn vinh CG gốc màn hình ngang, xem Trailer YouTube nhúng trực tiếp và chuyển nhanh ảnh CG qua dải filmstrip.
- **VN Dossier Modal:** Tổng hợp đầy đủ **Publishers, Developers, Staff, Game Engine, Voice Level, Relations**, **Cấu hình tối thiểu / khuyến nghị** (Steam Store / SteamCMD / VNDB Releases) và **Player Reviews thật** có **Spoiler Guard**.
- **Niche Shelves:** Tạo kệ sưu tập riêng hoặc nhập trực tiếp danh sách công khai từ **VNDB (`u...`)** (các mục Wishlist & Đã chơi quản lý thống nhất tại *Account Profile → My Library*).

### 5.5. TabiMatch — *360° Street View & Seichi Junrei*

- Kết nối bối cảnh anime tới các địa điểm hành hương thực tế khắp Nhật Bản.
- Hiển thị song song thẻ địa điểm và khung **Google Street View 360° / Pilgrimage Map** tương tác trực tiếp kèm tọa độ GPS, mùa đẹp nhất và mẹo di chuyển thực địa.

---

## 6. Kiến trúc Cloud & Cấu trúc Workspace

```mermaid
flowchart LR
    U[Browser] --> V[Vercel Edge · React 19 SPA]
    V -->|"/api/* Same-Origin Rewrite + Cookie animatch_sid"| R[Railway · Fastify API]
    R --> E[packages/engine · TF-IDF · SigLIP · Rocchio · MMR]
    R --> DB[(Neon PostgreSQL)]
    R --> EXT[AniList · VNDB · SteamCMD · iTunes JP · LRCLIB · Google]
```

```text
Project-Musubi/
├── apps/
│   ├── api/                 # Fastify REST API, Cookie Auth, Unified Library, Musubi Bridges
│   └── web/                 # React 19 + Vite UI, 5-Theme Design System, Interactive Tutorial
├── packages/
│   ├── engine/              # Anime Recommendation Engine (TF-IDF, SigLIP, Rocchio, MMR, Exclude Filter)
│   └── shared/              # Shared TypeScript types, PlayMatch scorer, OtoMatch harmonic planner
├── database/
│   └── schema.sql           # PostgreSQL schema & auto-migrations (accounts, sessions, folders, musubi_*)
├── data/                    # Anime datasets & 768-dim SigLIP float16 visual embeddings
├── benchmarks/              # Offline sequential simulation benchmark & summary
├── tests/                   # Unit & integration test suites
├── railpack.json            # Railway Node service build & start configuration
├── vercel.json              # Vercel frontend build & /api/* proxy rewrite rules
└── QA_BENCHMARK_PLAYBOOK_VI.md
```

---

## 7. Benchmark, Kiểm thử & Báo cáo Chi tiết

- **Unit & Integration Tests (`tests/*.test.ts`):** Toàn bộ **58/58 bài kiểm thử (`node:test`)** bao phủ engine TF-IDF/SigLIP/Rocchio, Strict Sequel Gate, YomiMatch `Page(idMal_in)` + 2-Hop CF, OtoMatch Camelot Wheel, PlayMatch VNDB/Steam parsers và TabiMatch Street View.
- **Sequential Benchmark (`benchmarks/results/summary.json`):** Đánh giá mô phỏng trên **13.138 anime** (5 seeds × 20 bước) qua 6 kịch bản hành vi (*Eye-Candy ổn định / đổi gu*, *Content ổn định / đổi gu*, *Lapsed giữ gu / đổi gu*) đạt **`0` vi phạm thứ tự franchise** và độ đa dạng **ILD `0,772 – 0,860`**.
- **Báo cáo & Tài liệu chuyên sâu:** Xem báo cáo đầy đủ môn Computational Thinking tại [BaoCao_ComputationalThinking_ProjectMusubi_NguViHuong.docx](./BaoCao_ComputationalThinking_ProjectMusubi_NguViHuong.docx) và playbook phản biện tại [QA_BENCHMARK_PLAYBOOK_VI.md](./QA_BENCHMARK_PLAYBOOK_VI.md).

---

## 8. Bảo mật, CI/CD & Giấy phép (Non-Commercial)

- **Bảo mật API & Hạ tầng:** Xác thực Google Sign-In bằng **RS256 JWKS**, chống **CSRF** qua `Origin` / `Sec-Fetch-Site`, kiểm tra **Magic Bytes (PNG/JPEG/WebP)** khi upload Avatar, thu hồi toàn bộ phiên cũ khi đổi mật khẩu, che ẩn token trong log (*Log Redaction*), và thiết lập **HSTS + CSP** tại [vercel.json](./vercel.json). Chi tiết tại [SECURITY.md](./SECURITY.md).
- **CI/CD & Làm giàu dữ liệu (`GitHub Actions`):**
  - `.github/workflows/ci.yml`: Tự động chạy `typecheck`, **58 unit tests** và build production khi push code.
  - `.github/workflows/enrich-catalog.yml`: Tự động quét AniList định kỳ để bổ sung dữ liệu cho các thể loại/chủ đề còn thưa (`< 100` bộ).
- **Đóng góp & Giấy phép:** Xem quy trình Pull Request tại [CONTRIBUTING.md](./CONTRIBUTING.md). Mã nguồn phát hành theo giấy phép **phi thương mại** tại [LICENSE](./LICENSE) (cho phép sử dụng cá nhân, học tập và nghiên cứu; **nghiêm cấm sử dụng vào mục đích thương mại** khi chưa có văn bản đồng ý của tác giả).

---

**Project Musubi 1.0.5** — Developed by **Nhóm Ngũ Vị Hương (25C04 · HCMUS)** with React 19, TypeScript, Motion, Web Audio API, Fastify, and PostgreSQL 17.
