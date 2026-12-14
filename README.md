# Project Musubi (結び) — v1.2.0

**One Taste DNA · Five Cultural Worlds · Built for Both Cold-Start & Lapsed Explorers**

Project Musubi là nền tảng khám phá và theo dõi văn hóa Nhật Bản – Á Đông đa lĩnh vực (phát triển từ nguyên mẫu **Anime Starter** → **AniMatch** → hệ sinh thái **5 thế giới hợp nhất** bởi nhóm **Ngũ Vị Hương — Lớp 25C04, Trường Đại học Khoa học Tự nhiên — ĐHQG TP.HCM**).

Hệ thống học **Taste DNA đa phương thức** (thể loại, mô típ, đặc trưng thị giác **SigLIP 768 chiều**, và đồ thị phần trước/phần sau) từ thao tác quẹt thẻ 0ms của người dùng, đồng thời mở rộng thành sợi chỉ đỏ kết nối sang **Manga / Manhwa / Manhua / Light Novel**, **Âm nhạc Nhật Bản**, **Visual Novel** và **Du lịch hành hương bối cảnh Anime (Seichi Junrei)** — kèm công cụ **Lapsed Catch-Up & Story Arc Recap** giúp người đọc/xem lâu năm quay lại mạch truyện mà không sợ quên hay dính spoiler.

---

## Hệ sinh thái 5 Thế giới (Musubi Suite)

| Phân hệ | Miền nội dung | Thuật toán & Nguồn dữ liệu nổi bật |
| :--- | :--- | :--- |
| **AniMatch** | **11,783+ Anime** (MyAnimeList + Jikan + AniList) | Hybrid Multi-Channel Scoring (Genre + Theme + SigLIP Visual Cosine) + **MMR Re-ranking** + **Auto-Pivot** + **Franchise Prequel Gate** + **SEER-Greedy (IJCAI-20)** Review Explanations + **Spoiler-Free Characters & Early Relationships** |
| **YomiMatch** | **Manga (JP) · Manhwa (KR) · Manhua (CN) · Light Novel** | 2-Hop **Knowledge Graph** (`Page(idMal_in)`) + **Cross-Domain Collaborative Filtering** (AniList Community CF + Local User-KNN) + **Story Arcs Recap & Memory Anchor** |
| **OtoMatch** | **Âm nhạc Nhật Bản** (City Pop, J-Rock, Shibuya-kei, Lo-fi, Anisong…) | **Vibe-to-Sound Bridge** + Harmonic **Camelot Key & BPM** Mixing + 30s Audio Preview Stream + On-demand **LRCLIB Lyrics** |
| **PlayMatch** | **Visual Novel** (VNDB + Steam Store) | **Story / Art / OST / Pacing** multi-axis filtering + VNDB Public Shelf Import + Full VNDB Dossier (screenshots, specs, trailer, reviews) |
| **TabiMatch** | **Địa điểm hành hương Nhật Bản** (*Seichi Junrei*) | **Visual-to-Place Bridge** + Kết nối cảnh phim thật + **Google Street View 360°** & Google Maps nhúng trực tiếp |

---

## Tính năng nổi bật đến bản v1.2.0

### 1. Lapsed User Catch-Up, Story Arc Recap & Manhwa/Manhua (Mới ở v1.2.0)
- **Tóm tắt chia theo Story Arc (Progressive Disclosure):** Mỗi Arc hiển thị sẵn *Tên Arc + Khoảng chương/tập + 1 câu bối cảnh mở đầu không spoil* để nhận diện vị trí; phần tóm tắt diễn biến chi tiết được **đóng kín mặc định** và đánh dấu cảnh báo các Arc nằm sau mốc đọc hiện tại.
- **Điểm neo trí nhớ (Memory Anchor):** Lưu số chương/tập đang dừng, Arc hiện tại, trạng thái (`Đang theo dõi`, `Tạm nghỉ`, `Hoàn thành`, `Tạm drop`) và ghi chú 1 dòng ngay trong hồ sơ Anime / YomiMatch / My Library. Tự động tính số chương/tập mới ra thêm và số ngày bỏ dở.
- **Nguồn dữ liệu kép:** Tự động lấy & cache Story Arc từ **Wikipedia MediaWiki API** (30 ngày) kết hợp **Đóng góp cộng đồng (Community Arc Notes)**.
- **Dải Lapsed Catch-Up trong My Library:** Hiển thị ngay các bộ đang đọc/xem dở kèm badge tiến độ (`Ch. 85` / `Ep. 12`) trên từng thẻ poster.
- **Mở rộng YomiMatch cho Manhwa & Manhua:** Bổ sung lát cắt dữ liệu AniList riêng cho **Manhwa (KR)** và **Manhua (CN)** cùng bộ lọc 5 chế độ (`Tất cả` · `Manga (JP)` · `Manhwa (KR)` · `Manhua (CN)` · `Light Novel`).

### 2. My Library Hợp nhất 5 Phân hệ & Xem Chi Tiết Toàn Diện
- **Nhấp chuột trái xem đầy đủ hồ sơ** cho tất cả 5 thế giới (Anime, Manga/Manhwa/Manhua/LN, Âm nhạc có phát thử 30s & lời bài hát, Visual Novel VNDB dossier, Địa điểm có Street View 360° & bản đồ).
- Quản lý **Folder / Playlist tùy chỉnh**, sắp xếp thứ tự thẻ, tìm kiếm tức thì và tính năng **Pick 1 Tonight** chọn ngẫu nhiên thông minh theo từng phân hệ hoặc từng Folder.

### 3. Giải thích cá nhân hóa SEER-Greedy & Nhân vật không Spoiler
- **SEER-Greedy (Le & Lauw, IJCAI-20):** Tổng hợp câu trích dẫn đánh giá thực tế từ cộng đồng AniList/Jikan theo đúng các khía cạnh (Aspect Demand) khớp với Taste DNA người dùng, tự động lọc spoiler và câu cảm xúc trái chiều.
- **Characters & Early-Story Relationships:** Hiển thị dàn nhân vật kèm ảnh đại diện, vai trò, mô tả đầu truyện đã lọc sạch spoiler và mối quan hệ mở đầu suy luận tự động.

### 4. Tài khoản Tách biệt (Google vs Web), OTP 6 chữ số, reCAPTCHA & New Profile
- **Tách riêng hoàn toàn Tài khoản Google và Tài khoản Web** (`UNIQUE(email, auth_provider)`): dữ liệu, Taste DNA và thư viện độc lập kể cả khi dùng chung một địa chỉ Gmail.
- **Xác minh mã 6 chữ số qua Gmail (OTP):** Băm SHA-256, hiệu lực 10 phút, giới hạn 5 lần thử; hỗ trợ gửi email qua **Brevo**, **Resend**, hoặc **Google Apps Script Webhook** (không cần cài thêm gói npm).
- **Bảo vệ reCAPTCHA:** Hỗ trợ **Google reCAPTCHA v2 Checkbox** (`RECAPTCHA_SITE_KEY` + `RECAPTCHA_SECRET_KEY`) và tự động chuyển sang Anti-Bot ký HMAC khi chạy cục bộ chưa cấu hình key.
- **Bảo mật tầng ứng dụng:** HttpOnly Session Cookie, xác thực chữ ký RS256 JWKS cho Google Sign-In, chống CSRF (`Sec-Fetch-Site` + `Origin`), kiểm tra magic bytes nhị phân cho ảnh Avatar tải lên, CSP/HSTS headers.
- **New Profile (Tạo hồ sơ mới):** Nút reset hồ sơ trong Preferences kèm hộp thoại cảnh báo không thể hoàn tác (bắt buộc tích xác nhận) để bắt đầu lại Onboarding từ đầu.

### 5. Giao diện, Đa ngôn ngữ & Trải nghiệm UX
- **7 Giao diện (Themes):** *Midnight Dark*, *Studio Light*, *Bauhaus*, *Kyoto Washi*, *Matcha Dusk*, **Neo Brutalism**, và **Manga Screentone** (đồng bộ theo tài khoản).
- **Đa ngôn ngữ toàn trang:** `Default` / `English` / `Tiếng Việt` áp dụng trên mọi tab, bộ lọc, modal và hướng dẫn (bảo toàn tên tác phẩm gốc).
- **Thông báo cập nhật 1 lần (One-Time Release Modal):** Tự hiển thị khi có phiên bản mới (`last_seen_changelog_version`), sau khi đóng sẽ không lặp lại.
- **Tối ưu UX Tâm lý Hành vi:** Thanh điều hướng 5 thế giới đặt tại vùng ngón cái trên di động (`≤ 720px`), Progressive Disclosure cho bộ lọc Discover, 220ms debounce + 12-tile poster skeleton shimmer, và bước xác nhận an toàn cho Onboarding.

### 6. Public Read-Only Scraper API v1
- Cung cấp bộ endpoint công khai chỉ đọc `/api/public/v1/*` (`docs`, `anime`, `anime/:id`, `export/anime.ndjson`, `manga`, `manga/:id/characters`, `vn`, `tracks`) hỗ trợ tùy chọn bảo vệ qua `SCRAPER_API_KEY`.

---

## Kiến trúc Monorepo

```text
Project-Musubi/
├── apps/
│   ├── api/                 # Fastify + TypeScript REST API (PostgreSQL, SigLIP loader, Auth OTP/reCAPTCHA, Story Arcs, Public API v1)
│   └── web/                 # React 19 + Vite + Framer Motion SPA (7 themes, i18n, 5-world suite, My Library)
├── packages/
│   ├── engine/              # Core Recommendation Engine (Hybrid Scoring, MMR, Auto-Pivot, SEER-Greedy)
│   └── shared/              # Shared TypeScript interfaces, tag normalization & visual style helpers
├── database/
│   └── schema.sql           # PostgreSQL 17 schema & idempotent migrations
├── data/
│   ├── visual_embeddings.f16.bin       # Precomputed 768-dim SigLIP visual vectors (float16)
│   └── visual_embeddings_ids.json      # Anime ID index for visual embeddings
├── scripts/                 # Catalog enrichment, review importer, dataset utilities
├── benchmarks/              # Synthetic evaluation suite (Eye-Candy / Content / Lapsed)
└── tests/                   # Node native test runner unit tests (engine, musubi, seer, characters, authSecurity, storyArcs)
```

---

## Cài đặt & Chạy Cục bộ

### Yêu cầu hệ thống
- **Node.js** `>= 20` (khuyến nghị Node 22/24)
- **PostgreSQL** `>= 15` (tương thích hoàn toàn với **Neon PostgreSQL**)

### 1. Cài đặt dependencies & tạo file `.env`
```bash
npm install
cp .env.example .env
```

Điền tối thiểu `DATABASE_URL` vào `.env`. Các biến tùy chọn quan trọng (xem chi tiết tại [.env.example](.env.example)):
- `WEB_ORIGIN`: Origin frontend được phép CORS/CSRF (ví dụ `http://localhost:5173` hoặc domain Vercel).
- `GOOGLE_CLIENT_ID`: Bật đăng nhập bằng Google Identity Services.
- `RECAPTCHA_SITE_KEY` & `RECAPTCHA_SECRET_KEY`: Bật Google reCAPTCHA v2 Checkbox *(nếu để trống sẽ tự dùng Anti-Bot ký HMAC tích hợp sẵn)*.
- `BREVO_API_KEY` hoặc `RESEND_API_KEY` hoặc `EMAIL_WEBHOOK_URL` (+ `EMAIL_FROM`): Gửi mã xác minh 6 chữ số thực tế về Gmail.
- `YOUTUBE_API_KEY`: Bổ sung tìm trailer YouTube trực tiếp.
- `SCRAPER_API_KEY`: Tùy chọn khóa API cho `/api/public/v1/*`.

### 2. Chạy Backend & Frontend
```bash
# Terminal 1 — Backend API (port 3001, tự động chạy migration từ database/schema.sql)
npm run dev:api

# Terminal 2 — Frontend Vite SPA (port 5173, proxy /api -> 127.0.0.1:3001)
npm run dev:web
```

### 3. Kiểm thử & Build
```bash
# Chạy unit test (Node test runner)
npm test

# Kiểm tra TypeScript & build production
npm run build -w @animatch/web
npm run build -w @animatch/api

# Chạy bộ benchmark đánh giá thuật toán gợi ý
npm run benchmark
```

---

## Triển khai Production (Deployment)
- **Frontend:** Deploy trên **Vercel** (cấu hình sẵn trong [vercel.json](vercel.json), kèm CSP chuẩn cho Google Sign-In, reCAPTCHA, YouTube & Google Maps Street View).
- **Backend:** Deploy trên nền tảng Node.js dài hạn có tối thiểu `512 MB – 1 GB RAM` (Railway, VPS Ubuntu + PM2 + Cloudflare Tunnel, hoặc Azure/DigitalOcean) để nạp trọn bộ `visual_embeddings.f16.bin` vào bộ nhớ.
- **Database:** **Neon PostgreSQL 17** (hỗ trợ tự động migration khi khởi động server).

---

## Ghi công & Tác giả
Thực hiện bởi nhóm **Ngũ Vị Hương** — Môn học *Tư duy Tính toán (Computational Thinking)*, lớp **25C04**, Khoa Công nghệ Thông tin, Trường Đại học Khoa học Tự nhiên — ĐHQG TP.HCM.
Trân trọng cảm ơn **Thầy Lê Trung Hoàng** cùng toàn thể các bạn lớp **25C04** đã đóng góp những ý tưởng thực tiễn định hình nên Project Musubi hôm nay.
