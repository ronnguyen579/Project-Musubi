# Project Musubi 1.0 (結び)

![Version](https://img.shields.io/badge/Version-1.0-c83e37)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?logo=react)
![Fastify](https://img.shields.io/badge/Fastify-000000?logo=fastify)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)

> **One taste. Five worlds. Connected by culture.**
> **Project Musubi 1.0** là hệ sinh thái khám phá văn hóa Nhật Bản đa giác quan: từ **Anime Taste DNA** của bạn ở **AniMatch**, sợi chỉ đỏ *Musubi* kết nối trực tiếp sang **Manga & Light Novel (YomiMatch)**, **Âm nhạc Nhật Bản (OtoMatch)**, **Visual Novel (PlayMatch)** và **Địa danh hành hương Seichi Junrei (TabiMatch)** trong một nền tảng đám mây thống nhất.

---

## Mục lục

- [1. Tổng quan Project Musubi 1.0](#1-tổng-quan-project-musubi-10)
- [2. Tài khoản, Onboarding & Hướng dẫn tương tác](#2-tài-khoản-onboarding--hướng-dẫn-tương-tác)
- [3. Giao diện & 5 Chủ đề (Themes)](#3-giao-diện--5-chủ-đề-themes)
- [4. Account Profile: My Library 5 Phân hệ & Preferences](#4-account-profile-my-library-5-phân-hệ--preferences)
- [5. Năm Thế giới của Project Musubi](#5-năm-thế-giới-của-project-musubi)
  - [5.1. AniMatch — Anime Recommendation Engine](#51-animatch--anime-recommendation-engine)
  - [5.2. YomiMatch — Manga & Light Novel](#52-yomimatch--manga--light-novel)
  - [5.3. OtoMatch — Midnight Sonic Orbit](#53-otomatch--midnight-sonic-orbit)
  - [5.4. PlayMatch — Visual Novel Console & Dossier](#54-playmatch--visual-novel-console--dossier)
  - [5.5. TabiMatch — 360° Street View & Seichi Junrei](#55-tabimatch--360-street-view--seichi-junrei)
- [6. Kiến trúc Cloud & Cấu trúc Workspace](#6-kiến-trúc-cloud--cấu-trúc-workspace)
- [7. Benchmark & Tài liệu kiểm thử](#7-benchmark--tài-liệu-kiểm-thử)

---

## 1. Tổng quan Project Musubi 1.0

- **Kiến trúc Multi-App hợp nhất:** 5 phân hệ (**AniMatch · YomiMatch · OtoMatch · PlayMatch · TabiMatch**) cùng **Account Profile** vận hành ngang hàng qua thanh chuyển đổi bên trái (*Musubi Suite*) với định tuyến URL hash (`#/<app>/<subTab>`) và thanh điều hướng con riêng biệt cho từng app.
- **Inside-Out Taste DNA:** Thay vì xếp hạng đại trà, hệ thống học gu thể loại, mô típ (*themes*), thẩm mỹ thị giác (**SigLIP 768-dim**), bảng màu và thời kỳ từ chính các lượt tương tác Anime của bạn để chuyển giao tri thức sang 4 loại hình còn lại.
- **100% Cloud Persistence:** Toàn bộ tài khoản, phiên đăng nhập, hồ sơ gu, lịch sử swipe, thư viện 5 phân hệ, folder/playlist cá nhân và bài đánh giá đều lưu trực tiếp trên **PostgreSQL (Neon)** — không phụ thuộc `localStorage` của trình duyệt.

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

## 3. Giao diện & 5 Chủ đề (Themes)

Người dùng có thể chuyển đổi tức thì ngay trên Topbar và lưu vĩnh viễn theo tài khoản:

| Theme | ID | Phong cách thị giác |
| --- | --- | --- |
| **Midnight Atelier** | `dark` | Nền sơn mài tối `#0a0a0c`, nhấn vàng champagne `#c9b795` |
| **Studio Light** | `light` | Nền giấy gallery sáng `#f6f4ee`, nhấn đỏ chu sa `#c83e2b` |
| **Bauhaus Construct** | `bauhaus` | Hình học 1919 viền đậm `#141414`, tam sắc Đỏ · Vàng · Xanh Cobalt |
| **Kyoto Washi** | `washi` | Giấy dó thủ công ấm `#efe7d6` & dấu triện đỏ son *Shu-iro* `#b83227` |
| **Matcha Dusk** | `matcha` | Xanh lục trà trầm `#0e1511` & điểm nhấn matcha `#84b86c` |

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

- **Swipe & Blind Hook:** Làm mờ bìa và ẩn tên để bạn chọn truyện chỉ qua **1 câu hook cốt truyện** không spoiler.
- **Catalog & Knowledge Graph:** Truy vết trực tiếp các cạnh `SOURCE / ADAPTATION / SIDE_STORY / SPIN_OFF / SEQUEL / PREQUEL` từ tối đa 12 bộ Anime bạn đã thích gần nhất trên **AniList GraphQL**, kết hợp **Community CF + Local User-KNN** và nút **`+`** lưu thẳng vào *My Library*.
- **Reader Reviews & Reading List:** Đọc và viết review (lưu PostgreSQL), lọc riêng *Manga* / *Light Novel* và liên kết tới các nền tảng đọc bản quyền JP/EN.

### 5.3. OtoMatch — *Midnight Sonic Orbit*

- **Phòng nghe đĩa than Sonic Orbit 60fps:** Bìa đĩa xoay ở tâm, biểu đồ **Radial FFT Audio Visualizer**, thanh tiến độ vòng tròn và **Audio Stream Proxy** (`/api/musubi/oto/stream`).
- **Phrase-Quantized DJ Crossfader:** Gợi ý 3 **Vệ tinh chuyển nhịp** dựa trên hòa âm **Camelot Wheel (`1A–12B`)** và độ lệch **BPM**, tự động chuyển mượt tại **Cue Node** cuối khuông nhạc với *Equal-Power Crossfade + Bass-Swap*.
- **Track Catalog & Session Tape:** Kho **1.294+ bài nhạc Nhật thật** (City Pop, Jazz Fusion, Shibuya-kei, Lo-Fi, Shoegaze, Math Rock, Wagakki, J-Rock…), kèm lời bài hát từ **LRCLIB** và chuỗi lịch sử phiên nghe (*Session Tape*).

### 5.4. PlayMatch — *Visual Novel Console & Dossier*

- **Steam-Style Interactive Console (`0ms` Re-rank):** 3 thanh trượt **Popular ↔ Deep Niche**, **Classic ↔ Recent**, **Niche Shelves ↔ Anime DNA**; lọc theo thời lượng, thể loại, **Có bản dịch tiếng Việt**, **OELVN / Non-JP** và **Seed Anchoring**.
- **16:9 Hero Spotlight & CG Filmstrip:** Tôn vinh CG gốc màn hình ngang, xem Trailer YouTube nhúng trực tiếp và chuyển nhanh ảnh CG qua dải filmstrip.
- **VN Dossier Modal:** Tổng hợp đầy đủ **Publishers, Developers, Staff, Game Engine, Voice Level, Relations**, **Cấu hình tối thiểu / khuyến nghị** (Steam Store / SteamCMD / VNDB Releases) và **Player Reviews thật** có **Spoiler Guard**.
- **Niche Shelves:** Tạo kệ sưu tập riêng hoặc nhập trực tiếp danh sách công khai từ **VNDB (`u...`)** trên kho **649+ Visual Novel**.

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

## 7. Benchmark & Tài liệu kiểm thử

- **Sequential Benchmark (`benchmarks/results/summary.json`):** Đánh giá mô phỏng tuần tự trên tập **13.138 anime** qua 6 kịch bản (`eye-candy-first`, `content-first`, `lapsed-user`, `franchise-gated`, `nsfw-enabled`, `mmr-diversity`) với **`0` franchise violations** (Strict Sequel Gate hoạt động chính xác 100%).
- **QA & Benchmark Playbook:** Xem chi tiết bộ câu hỏi phản biện edge-case và phân tích độ tin cậy tại [QA_BENCHMARK_PLAYBOOK_VI.md](./QA_BENCHMARK_PLAYBOOK_VI.md).

---

## 8. Bảo mật & Giấy phép (Non-Commercial)

- **Bảo mật:** Xem chính sách báo cáo lỗ hổng riêng tư và kiến trúc bảo mật tại [SECURITY.md](./SECURITY.md).
- **Đóng góp:** Xem quy trình Pull Request tại [CONTRIBUTING.md](./CONTRIBUTING.md).
- **Giấy phép:** Mã nguồn được phát hành theo giấy phép **phi thương mại** — xem chi tiết tại [LICENSE](./LICENSE) (cho phép sử dụng cá nhân, học tập và nghiên cứu; **nghiêm cấm sử dụng vào mục đích thương mại** khi chưa có văn bản đồng ý của tác giả).

---

**Project Musubi 1.0** — Built with React 19, TypeScript, Motion, Web Audio API, Fastify, and PostgreSQL.
