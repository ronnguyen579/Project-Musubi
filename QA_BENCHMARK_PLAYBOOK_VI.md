# AniMatch & Project Musubi — 100 Câu Hỏi Edge-Case Từ Người Dùng, Câu Trả Lời Giải Trình, Benchmark & Hướng Dẫn Trình Bày Kết Quả

> Tài liệu này tổng hợp:
> 1. **100 câu hỏi phản biện thực tế (Ruthless Edge-Case Q&A)** + **Câu trả lời giải trình** đứng từ góc nhìn người dùng cuối qua **10 ngách**.
> 2. **Benchmark Evaluation**: cách hệ thống đo lường định lượng qua [benchmarks/run.ts](benchmarks/run.ts).
> 3. **Khung đánh giá độ tin cậy Output** dựa trên nhiều lớp kiểm thử (`tests/` + `benchmarks/`).
> 4. **Cách đọc kết quả & cách trình bày (Show to Audience)** thuyết phục khi demo / bảo vệ đồ án.

---

## Phần 1: 100 Câu Hỏi Khó Đứng Từ Phía Người Dùng & Câu Trả Lời (10 Ngách × 10 Câu)

> Mỗi câu gồm **Tình huống (Trap)** → **Câu hỏi trực diện** → **Lỗ hổng bị phơi bày** → **Trả lời (Cách giải trình)**.

---

### Ngách 1: Cold-Start, Onboarding & Lời Hứa "Cá Nhân Hóa" (Câu 1–10)

1. **Trap:** Người dùng bấm "Bỏ qua / Tiếp tục" hết tất cả bước chọn thể loại và phong cách ở Onboarding.  
   **Hỏi:** *"Nếu tôi không chọn bất kỳ thể loại, chủ đề hay nét vẽ nào lúc đầu, trang Swipe đầu tiên của app lấy cơ sở gì để gợi ý, hay lại biến thành bảng xếp hạng đại trà?"*  
   **Lỗ hổng:** Cold-start fallback về popularity bias, mất giá trị "Inside-Out Taste DNA".  
   **Trả lời:** Khi chưa có sở thích ban đầu, hệ thống dùng `bayesianQuality` (điểm có trọng số theo lượng người chấm) kết hợp **MMR Diversity** để đưa ra bộ thẻ đa dạng thể loại thay vì xếp cứng theo độ phổ biến; ngay sau 1–3 lượt quẹt đầu tiên, vector Taste DNA sẽ lập tức định hình theo phản hồi thực tế.

2. **Trap:** Người dùng chọn vừa `Slice of Life` nhẹ nhàng vừa `Gore / Psychological` nặng đô ở Onboarding.  
   **Hỏi:** *"Tôi chọn hai gu đối lập nhau hoàn toàn lúc mới vào, tại sao 5 thẻ đầu tiên lại nghiêng hẳn về một phía mà không cân bằng cả hai?"*  
   **Lỗ hổng:** Trọng số vector tổng hợp làm một nhóm tag lấn át nhóm còn lại.  
   **Trả lời:** Vì vector sở thích tính theo tổng hợp thưa (sparse vector), nhóm nào có nhiều ứng viên điểm chất lượng cao hơn trong kho sẽ chiếm ưu thế ở lượt đầu. Tuy nhiên, bộ đa dạng hóa **MMR** và cơ chế **Auto-Pivot** (nếu Pass 3 lần) sẽ tự kéo các nhánh còn lại lên ở những lượt tiếp theo.

3. **Trap:** Người dùng chọn chế độ **Eye-Candy First**, nhưng chọn thể loại `Comedy` vốn ít anime có visual tag nổi bật.  
   **Hỏi:** *"Tôi chọn Eye-Candy First vì muốn xem phim đẹp, nhưng vừa tick thêm Comedy thì app lại đẩy toàn phim hài nét vẽ cũ. Vậy chế độ Eye-Candy đang ưu tiên cái gì?"*  
   **Lỗ hổng:** Xung đột giữa `visualWeight` và bộ lọc thể loại khi tập ứng viên hẹp.  
   **Trả lời:** Ở chế độ `Eye-Candy First`, tỷ lệ điểm được chia **15% Genre · 15% Theme · 70% Visual** (dùng SigLIP 768-dim embeddings + Visual Style tags). Tuy nhiên, tag `Comedy` vẫn đóng vai trò cộng điểm nội dung; nếu bạn muốn thuần thẩm mỹ, chỉ cần bỏ tick thể loại hẹp để thuật toán tự do chọn từ toàn bộ kho 13.000+ phim có visual embedding.

4. **Trap:** Người dùng nhập hàng chục anime đã xem trong Onboarding để "huấn luyện nhanh".  
   **Hỏi:** *"Tôi mất công tick 20 bộ đã xem ở bước đầu, nhưng vào Swipe app vẫn đề xuất y hệt mấy bộ phổ biến như chưa từng đọc danh sách đó?"*  
   **Lỗ hổng:** Tín hiệu `watchedAnimeIds` ban đầu chỉ dùng để lọc trùng hay có thực sự đóng góp vào vector sở thích.  
   **Trả lời:** Danh sách `watchedAnimeIds` khi khởi tạo vừa được ghi nhận vào lịch sử `interactions` (để không gợi ý lại và mở khóa các phần hậu truyện trong **Strict Sequel Gate**), vừa đóng góp vào tín hiệu sở thích ban đầu cùng với các tag bạn đã chọn.

5. **Trap:** Người dùng chọn **Lapsed User** (người lâu ngày quay lại xem) nhưng thực chất mới tạo tài khoản trắng.  
   **Hỏi:** *"Tôi chưa có lịch sử quẹt thẻ nào cả mà chọn Lapsed User, vậy thuật toán 'suy giảm lịch sử cũ' của app đang suy giảm cái gì?"*  
   **Lỗ hổng:** Chế độ `lapsed` không có tác dụng rõ ràng khi lịch sử tương tác bằng 0.  
   **Trả lời:** Khi lịch sử bằng 0, `Lapsed User` áp dụng tỷ lệ cân bằng riêng (**38% Genre · 37% Theme · 25% Visual**) thay cho `Content First` (48/42/10), giúp người quay lại tiếp cận được cả những phim có hình ảnh hiện đại lẫn cốt truyện quen thuộc trước khi lịch sử mới bắt đầu tích lũy.

6. **Trap:** Người dùng chọn thời lượng `Short (1-12 eps)` nhưng lại Like nhiều bộ dài `50+` tập.  
   **Hỏi:** *"Hành vi quẹt thực tế của tôi ngược với lựa chọn Onboarding, app có tự sửa lại sở thích thời lượng không hay vẫn khóa cứng tôi trong 12 tập?"*  
   **Lỗ hổng:** Hard filter ở Preferences đè lên implicit feedback từ Swipe.  
   **Trả lời:** `lengthPreference` là bộ lọc chủ động từ hồ sơ người dùng (giống như một cam kết về quỹ thời gian), nên hệ thống tôn trọng lựa chọn này cho đến khi người dùng vào **Preferences** đổi lại. Hướng nâng cấp tiếp theo là thêm gợi ý tự động hỏi người dùng có muốn nới bộ lọc thời lượng khi phát hiện hành vi trái ngược.

7. **Trap:** Người dùng mở app lần đầu trên một trình duyệt ẩn danh để thử.  
   **Hỏi:** *"Tại sao tôi không thấy nút đăng nhập bằng email/Google? Nếu tôi lỡ xóa cookie trình duyệt thì toàn bộ Taste DNA xây cả tuần qua mất sạch à?"*  
   **Lỗ hổng:** Phụ thuộc hoàn toàn vào anonymous token trong `localStorage`.  
   **Trả lời:** Hiện MVP ưu tiên trải nghiệm **0 rào cản (Zero-friction)**: vào là dùng ngay không cần đăng ký email/mật khẩu, token 64-hex được lưu trong `localStorage` để map với PostgreSQL. Nhược điểm đúng là mất phiên nếu xóa sạch site data; đây là lý do tính năng Export/Import mã token hoặc đăng nhập OAuth nằm trong lộ trình nâng cấp tiếp theo.

8. **Trap:** Người dùng đổi tên hiển thị thành ký tự đặc biệt hoặc để trống.  
   **Hỏi:** *"Tôi đặt tên toàn emoji hoặc khoảng trắng, hệ thống xử lý thế nào và có làm vỡ giao diện trên thẻ hồ sơ không?"*  
   **Lỗ hổng:** Thiếu sanitize / fallback hiển thị khi `displayName` rỗng hoặc quá dài.  
   **Trả lời:** Backend validate bằng **Zod** (`max(60)`, mặc định `'Anime Explorer'`), còn giao diện CSS cắt gọn text tràn nên không làm vỡ layout. Tuy nhiên, cần bổ sung `.trim()` và fallback về tên mặc định nếu người dùng nhập chuỗi toàn khoảng trắng.

9. **Trap:** Người dùng chọn quá nhiều thể loại (15–20 thể loại) trong Onboarding.  
   **Hỏi:** *"Nếu tôi tick gần hết các thể loại vì cái gì cũng xem được, Taste DNA của tôi có bị 'phẳng' thành trung bình cộng vô nghĩa không?"*  
   **Lỗ hổng:** Pha loãng vector sở thích (vector dilution) làm độ phân biệt của cosine similarity giảm mạnh.  
   **Trả lời:** Khi chọn quá nhiều thể loại ở Onboarding, đúng là tín hiệu ban đầu sẽ dàn trải hơn, nhưng điểm mạnh của AniMatch là **học qua từng lượt quẹt**: chỉ cần 5–10 lượt `Like`/`Pass`, trọng số tương tác thực tế sẽ nhanh chóng tạo ra đỉnh rõ rệt trên Taste DNA và át đi sự dàn trải ban đầu.

10. **Trap:** Người dùng vừa hoàn thành Onboarding xong, ngay lập tức bấm vào **Preferences** và đổi sang gu hoàn toàn khác.  
    **Hỏi:** *"Tôi vừa đổi toàn bộ gu ở Preferences, nhưng quay lại tab Swipe vẫn thấy thẻ cũ đứng chờ sẵn—tại sao app không làm mới hàng đợi ngay?"*  
    **Lỗ hổng:** Stale client-side deck cache không invalidate khi profile thay đổi.  
    **Trả lời:** Khi lưu **Preferences**, frontend gọi API cập nhật profile và cần kích hoạt làm mới lại recommendation deck từ `/api/recommendations`. Nếu trên client vẫn giữ hàng đợi cũ chưa refetch, đây là điểm cần đảm bảo luôn invalidate cache deck ngay khi `PUT /api/profile` thành công.

---

### Ngách 2: Hành Động Không Thể Đảo Ngược, Undo & Regret Loops (Câu 11–20)

11. **Trap:** Người dùng lỡ tay quẹt trái (`Pass`) một bộ cực hợp gu chỉ vì nhìn nhầm poster hoặc bấm trượt.  
    **Hỏi:** *"Nếu tôi lỡ tay Pass nhầm 1 bộ rồi sau đó quẹt thêm 2 bộ nữa mới nhận ra, tôi có cách nào cứu lại bộ đó không hay bị chôn vĩnh viễn?"*  
    **Lỗ hổng:** Undo thường chỉ hoàn tác được 1 bước gần nhất, hoặc không có danh sách "Đã Pass" để khôi phục.  
    **Trả lời:** Nút **Undo** hiện tại hoàn tác được lượt tương tác gần nhất (xóa khỏi `interactions` trong PostgreSQL). Nếu đã quẹt qua nhiều lượt hơn, người dùng vẫn có thể tìm lại bộ đó ở tab **Discover** để bấm `Like` hoặc thêm vào `Watchlist` bất kỳ lúc nào—không bị chôn vĩnh viễn.

12. **Trap:** Người dùng quẹt `Pass` 3 lần liên tiếp làm kích hoạt **Auto-Pivot**, ngay sau đó bấm `Undo`.  
    **Hỏi:** *"Khi app vừa Auto-Pivot đổi hướng gợi ý mà tôi bấm Undo lượt Pass thứ 3, thuật toán có quay lại đúng hướng cũ trước khi Pivot không?"*  
    **Lỗ hổng:** State của Auto-Pivot và Undo không đối xứng.  
    **Trả lời:** Vì `AniMatchEngine` tính toán trực tiếp từ mảng `history` hiện tại (stateless theo lịch sử), khi Undo xóa lượt `Pass` thứ 3 khỏi `history`, chuỗi 3 lần Pass liên tiếp không còn tồn tại nên lần gọi gợi ý tiếp theo sẽ tự động quay về trạng thái trước Pivot.

13. **Trap:** Người dùng bấm `Like` nhầm 1 bộ, bộ đó đã làm biểu đồ Radar và Taste DNA nhảy lên, sau đó bấm `Undo`.  
    **Hỏi:** *"Khi tôi Undo một lượt Like, toàn bộ điểm Radar và các gợi ý tiếp theo có được tính lại sạch sẽ như chưa từng Like không?"*  
    **Lỗ hổng:** Optimistic UI cập nhật trước nhưng rollback không đồng bộ với backend.  
    **Trả lời:** Có. Lệnh Undo gọi API xóa bản ghi `interactions` mới nhất trong PostgreSQL và trả về dữ liệu để đồng bộ lại trạng thái trên client, nhờ đó cả điểm Taste DNA lẫn biểu đồ Radar đều được tính lại từ lịch sử sạch.

14. **Trap:** Người dùng vào **Library** xóa một bộ khỏi danh sách `Liked` hoặc `Watched`.  
    **Hỏi:** *"Nếu tôi gỡ một bộ khỏi Library vì xem lại thấy dở, app có trừ ảnh hưởng của bộ đó khỏi Taste DNA không hay vẫn tưởng tôi thích nó?"*  
    **Lỗ hổng:** Quản lý Library tách rời khỏi lịch sử `interactions` dùng để tính gợi ý.  
    **Trả lời:** Toàn bộ Library được đọc trực tiếp từ bảng `interactions`, nên nếu hành động gỡ khỏi Library xóa bản ghi tương ứng trong `interactions` thì Taste DNA sẽ tự động tính lại ngay lập tức mà không còn bị ảnh hưởng bởi bộ đó.

15. **Trap:** Người dùng liên tục bấm `Like` → `Undo` → `Like` thật nhanh (spam click) khi mạng chậm.  
    **Hỏi:** *"Nếu tôi bấm Like rồi Undo liên tiếp trong 0.5 giây khi mạng lag, server có bị ghi nhận thành 2 lượt Like hoặc sai thứ tự xóa không?"*  
    **Lỗ hổng:** Race condition do optimistic 0ms không có request sequencing / idempotency.  
    **Trả lời:** Optimistic UI giúp thao tác đơn lẻ đạt 0ms, nhưng nếu spam liên tiếp trên mạng lag thì request `Undo` có thể tới server trước `Like`. Giải pháp chuẩn ở client là dùng hàng đợi tuần tự (mutation queue) hoặc khóa nút `Undo` cho tới khi request feedback trước đó hoàn tất.

16. **Trap:** Người dùng quẹt `Pass` một series chỉ vì Season 1 poster xấu, nhưng Season 2 hoặc Movie lại rất đẹp.  
    **Hỏi:** *"Tôi Pass Season 1 vì nhìn bìa cũ kỹ, vậy app có hiểu là tôi ghét cả franchise đó không, và có khóa luôn các phần đẹp hơn phía sau không?"*  
    **Lỗ hổng:** Regret loop giữa Strict Sequel Gate và thao tác Pass ở phần đầu.  
    **Trả lời:** Có sự đánh đổi có chủ đích ở đây: theo thiết kế **Strict Sequel Gate**, hệ thống không đề xuất Season 2 nếu Season 1 chưa `Watched` để tránh spoil cốt truyện. Tuy nhiên, trong **Discover** bạn vẫn tra cứu được toàn bộ các phần của franchise nếu muốn xem riêng.

17. **Trap:** Người dùng quẹt hết toàn bộ đề xuất trong phiên hiện tại.  
    **Hỏi:** *"Nếu tôi quẹt hết hàng nghìn bộ phù hợp nhất và chỉ còn lại những bộ tôi từng Pass, app sẽ hiển thị màn hình trống hay ép tôi xem lại đồ cũ?"*  
    **Lỗ hổng:** Thiếu cơ chế reentry hợp lý hoặc thông báo rõ ràng khi cạn candidate.  
    **Trả lời:** Kho dữ liệu có hơn **12.156–13.138 anime**, rất khó cạn trong sử dụng bình thường; ngoài ra hệ thống có bảng `reentry_queue` để đưa lại một số ứng viên hợp lý sau một khoảng thời gian (`eligible_after`), và khi thực sự hết ứng viên sẽ hiển thị trạng thái thông báo nới bộ lọc thay vì crash.

18. **Trap:** Người dùng thêm một bộ vào `Watchlist`, sau đó lại quẹt `Pass` chính bộ đó ở màn hình khác (hoặc ngược lại).  
    **Hỏi:** *"Một bộ có thể vừa nằm trong Watchlist vừa bị đánh dấu Pass không? Nếu có, app tin tín hiệu nào?"*  
    **Lỗ hổng:** Xung đột trạng thái giữa Watchlist và Swipe history.  
    **Trả lời:** `Watchlist` và `interactions` (`like`/`pass`/`watched`) nằm ở 2 luồng lưu trữ riêng, nên về mặt dữ liệu có thể xảy ra trường hợp nằm Watchlist nhưng từng bị Pass. Hệ thống ưu tiên `interactions` để tính Taste DNA, còn Watchlist chỉ đóng vai trò danh sách ghi chú cá nhân.

19. **Trap:** Người dùng bấm nhầm `Watched` thay vì `Like` (vuốt lên thay vì vuốt phải).  
    **Hỏi:** *"Tôi vuốt nhầm lên thành Watched dù chưa hề xem bộ này—app có tự mở khóa hết các phần hậu truyện của nó và giấu luôn bộ gốc khỏi Swipe không?"*  
    **Lỗ hổng:** Chi phí sửa sai cao khi `Watched` vừa ẩn item vừa mở khóa cả cây franchise.  
    **Trả lời:** Đúng, `Watched` sẽ ẩn bộ đó khỏi Swipe và mở khóa phần tiếp theo. Nhưng nếu lỡ vuốt nhầm, bạn chỉ cần bấm **Undo** ngay lập tức (hoặc phím tắt hoàn tác) để khôi phục nguyên trạng trước khi `Watched` có hiệu lực lâu dài.

20. **Trap:** Người dùng tạo Profile mới ("New profile") để thử lại từ đầu.  
    **Hỏi:** *"Nút New profile có cảnh báo trước khi xóa phiên cũ không? Lỡ tay bấm nhầm trên điện thoại thì có cách nào lấy lại lịch sử cũ không?"*  
    **Lỗ hổng:** Hành động phá hủy phiên hiện tại nhưng thiếu xác nhận 2 bước hoặc sao lưu token.  
    **Trả lời:** Nút `New profile` tạo một phiên ẩn danh mới hoàn toàn trên trình duyệt. Để tránh bấm nhầm trên mobile, cần đặt hộp thoại xác nhận (`confirm`) trước khi thay thế `animatch_session` trong `localStorage` (hoặc hiển thị mã token cũ cho phép khôi phục).

---

### Ngách 3: Nhầm Lẫn Tín Hiệu & State Ambiguity (Câu 21–30)

21. **Trap:** Người dùng đánh dấu `Watched` một bộ anime mà họ xem xong thấy **rất dở**.  
    **Hỏi:** *"Tôi bấm Watched chỉ để báo là 'tôi đã xem rồi, đừng gợi ý nữa', tại sao app lại hiểu nhầm là tôi thích và tiếp tục gợi ý thêm nhiều phim giống bộ dở đó?"*  
    **Lỗ hổng:** Đánh đồng `Watched` (đã tiêu thụ) với tín hiệu tích cực (positive affinity) trong `computeTasteSignals`.  
    **Trả lời:** Đây là một đánh đổi thiết kế quen thuộc của hệ thống gợi ý ngầm (implicit feedback): ở MVP, hệ thống gộp tín hiệu đã xem là có mức quan tâm nhất định (trọng số thấp hơn `Like`). Để giải quyết triệt để ở phiên bản sau, cần tách `Watched` thành 2 nhánh *"Đã xem & Thích"* vs *"Đã xem & Không thích"*, hoặc kết hợp `Pass` nếu không muốn gợi ý tương tự.

22. **Trap:** Người dùng bấm `Pass` một bộ vì **đã xem từ lâu rồi** (nhưng không biết nút `Watched`), không phải vì ghét.  
    **Hỏi:** *"Người mới dùng hay quẹt trái Pass những bộ họ đã xem rồi cho nhanh. Làm sao thuật toán phân biệt được 'ghét thể loại này' với 'xem rồi nên bỏ qua'?"*  
    **Lỗ hổng:** Tín hiệu `Pass` gộp chung cả chối bỏ nội dung lẫn đã xem.  
    **Trả lời:** Thuật toán hiện tại không đoán được ý định ẩn sau nút `Pass`, nên trên giao diện thẻ Swipe chúng tôi tách rõ nút **Watched (`↑`)** ngay cạnh **Pass (`←`)** và hướng dẫn ngắn gọn. Ngoài ra, trọng số phạt của một lượt `Pass` được giữ ở mức vừa phải để không xóa sổ cả thể loại chỉ vì 1–2 lần bỏ qua.

23. **Trap:** Người dùng bấm `Like` một bộ vì **tò mò muốn lưu lại**, chứ chưa chắc đã hợp gu lâu dài.  
    **Hỏi:** *"Sự khác nhau thực sự về mặt thuật toán giữa bấm Like và thêm vào Watchlist là gì, hay cả hai đều kéo Radar theo cùng một hướng?"*  
    **Lỗ hổng:** Ranh giới mờ nhạt giữa Bookmark (Watchlist) và Positive Feedback (Like).  
    **Trả lời:** **Like** là tín hiệu huấn luyện trực tiếp cho Taste DNA và biểu đồ Radar, còn **Watchlist** là danh sách lưu để xem sau (không nhất thiết kéo vector gu mạnh như Like). Nếu chỉ muốn đánh dấu tham khảo mà chưa chắc hợp gu, người dùng nên dùng Watchlist.

24. **Trap:** Người dùng mở xem chi tiết (`Detail Screen`) một bộ rất lâu, xem hết trailer, rồi quay ra bấm `Pass`.  
    **Hỏi:** *"Tôi đã bỏ thời gian mở xem chi tiết và trailer nhưng vẫn Pass vì nhận ra không hợp—hệ thống có ghi nhận tín hiệu do dự này khác với Pass lướt 0.2 giây không?"*  
    **Lỗ hổng:** Thiếu dwell-time / engagement weighting, mọi cú Pass đều có trọng số như nhau.  
    **Trả lời:** Hiện tại backend ghi nhận hành động rời rạc (`like` / `pass` / `watched`) mà chưa tính thêm thời gian dừng đọc (dwell-time) để giữ API nhẹ và phản hồi 0ms. Đây là ý tưởng rất tốt để nâng cấp trọng số hành vi ở các phiên bản thu thập telemetry sâu hơn.

25. **Trap:** Người dùng ở chế độ `Content First` nhưng liên tục Like những bộ có visual `monochrome` / `cyberpunk`.  
    **Hỏi:** *"Tôi chọn Content First nhưng hành vi thực tế lại cực kỳ kén nét vẽ. App có tự tăng trọng số Visual theo thời gian không hay vẫn cố giữ tỷ lệ 10% Visual?"*  
    **Lỗ hổng:** Trọng số chế độ (`MODE_WEIGHTS`) cứng nhắc, không thích nghi theo hành vi thực.  
    **Trả lời:** Tỷ lệ `48% Genre · 42% Theme · 10% Visual` của `Content First` là cố định để đảm bảo chế độ giữ đúng bản chất "ưu tiên cốt truyện". Tuy nhiên, 10% Visual vẫn cộng hưởng khi bạn Like nhiều bộ cùng phong cách, và bạn có thể chuyển sang `Eye-Candy First` ở Preferences bất kỳ lúc nào mà vẫn giữ nguyên lịch sử Like.

26. **Trap:** Người dùng chỉ dùng **Discover** để tìm và thêm vào Library, hầu như không quẹt ở tab **Swipe**.  
    **Hỏi:** *"Nếu tôi chỉ tìm phim qua thanh Search ở Discover chứ không quẹt Swipe, biểu đồ Taste DNA và gợi ý của tôi có học được gì từ những gì tôi tìm không?"*  
    **Lỗ hổng:** Bỏ sót tín hiệu tìm kiếm / tương tác ngoài luồng Swipe chính.  
    **Trả lời:** Nếu bạn chỉ gõ tìm kiếm mà không bấm `Like` / `Watched`, hệ thống không tự suy diễn từ từ khóa tìm kiếm (tránh nhiễu khi bạn tìm hộ bạn bè). Ngay khi bạn bấm `Like` hoặc `Watched` trên phim tìm được ở Discover, nó sẽ được ghi vào `interactions` và cập nhật Taste DNA như bình thường.

27. **Trap:** Người dùng chuyển đổi qua lại giữa 3 chế độ (`Eye-Candy`, `Content`, `Lapsed`) trên cùng 1 tài khoản.  
    **Hỏi:** *"Khi tôi chuyển từ Content sang Eye-Candy, lịch sử Like cũ ở chế độ Content có làm nhiễu gợi ý mỹ thuật mới không?"*  
    **Lỗ hổng:** Lịch sử tương tác dùng chung không gắn ngữ cảnh chế độ lúc quẹt.  
    **Trả lời:** Lịch sử Like vẫn được giữ chung vì đó là tổng hòa sở thích của bạn, nhưng khi chuyển sang `Eye-Candy`, hệ thống lập tức đổi tỷ trọng sang **70% Visual Embeddings** nên các đặc trưng hình ảnh của những bộ bạn từng Like sẽ được đẩy lên làm trọng tâm thay vì chỉ nhìn tag thể loại.

28. **Trap:** Người dùng thích một bộ anime dài 500 tập nhưng chọn độ dài `Short` ở Preferences.  
    **Hỏi:** *"Tại sao vừa chọn Short xong tôi vẫn thấy hoặc không thấy các bộ Movie / OVA 1 tập? Hệ thống phân loại TV 12 tập và Movie 90 phút thế nào?"*  
    **Lỗ hổng:** Nhầm lẫn giữa số tập (`episodes`) và tổng thời lượng xem thực tế.  
    **Trả lời:** Bộ lọc `lengthPreference` chia nhóm theo số tập (`one` = 1 tập/Movie, `short` = series ngắn, `medium`, `long`, `epic`). Nhờ tách riêng nhóm `one` (1 tập) khỏi `short` (series ngắn), người dùng có thể chọn đúng định dạng phim lẻ hay series ngắn theo nhu cầu.

29. **Trap:** Người dùng mở **Pick 1 Tonight** khi trong danh sách Like có cả anime đang chiếu (`Currently Airing`) chưa ra hết tập.  
    **Hỏi:** *"Tối nay tôi muốn cày hết một bộ, nhưng Pick 1 Tonight lại chọn trúng bộ mới ra 2 tập—app có lọc theo trạng thái hoàn thành (`Finished Airing`) không?"*  
    **Lỗ hổng:** `Pick 1 Tonight` không xét `status` đang chiếu hay đã kết thúc.  
    **Trả lời:** Hiện `Pick 1 Tonight` chấm điểm dựa trên danh sách bạn đã `Like` và hồ sơ Taste DNA hiện tại chứ chưa có nút lọc riêng `Finished Airing`. Đây là một bộ lọc nhỏ rất hữu ích có thể bổ sung trực tiếp ngay trên modal `Pick 1 Tonight`.

30. **Trap:** Người dùng xem một bộ anime chuyển thể nhưng đánh giá cao **nhạc nền (OST)** hơn là nội dung.  
    **Hỏi:** *"Khi tôi Like một bộ chỉ vì nhạc hay để chuyển sang OtoMatch, hệ thống có biết tôi thích âm nhạc của nó chứ không phải thích thể loại Shounen của nó không?"*  
    **Lỗ hổng:** Taste DNA truyền sang Project Musubi chỉ dựa trên tag anime tổng quát, thiếu phân rã lý do thích.  
    **Trả lời:** Taste DNA anime đóng vai trò điểm xuất phát (seed) để **OtoMatch** chọn quỹ đạo nhạc đầu tiên. Ngay khi bạn vào OtoMatch, hệ thống dùng riêng bảng `musubi_domain_feedback` (domain `oto`) cùng thuật toán **Camelot Wheel & BPM** để học trực tiếp gu âm nhạc của bạn mà không bị bó buộc bởi tag anime ban đầu.

---

### Ngách 4: Strict Sequel Gate & Bẫy Franchise Nhiều Phần (Câu 31–40)

31. **Trap:** Người dùng muốn xem một phần **Spin-off độc lập** (hoặc cùng vũ trụ nhưng không cần xem phần gốc) đang bị Strict Sequel Gate khóa.  
    **Hỏi:** *"Bộ này là ngoại truyện xem riêng được, tại sao app vẫn khóa cứng bắt tôi phải xem hết phần TV dài 100 tập trước?"*  
    **Lỗ hổng:** `isPrerequisiteRelation` hoặc heuristics nhận diện sequel quá chặt, gom cả spin-off/side-story thành điều kiện tiên quyết.  
    **Trả lời:** Hàm `isPrerequisiteRelation` chỉ coi các quan hệ tiên quyết thực sự (như `PREQUEL`, `PARENT`) là điều kiện khóa, chứ không khóa mù quáng mọi spin-off. Trường hợp dữ liệu gốc từ MAL/AniList gán nhầm loại quan hệ, người dùng vẫn có thể tìm và xem thẳng ở tab **Discover**.

32. **Trap:** Trong franchise có **Bản Remake** (ví dụ *Fullmetal Alchemist* 2003 vs *Brotherhood* 2009, hoặc *Hunter x Hunter* 1999 vs 2011).  
    **Hỏi:** *"Tôi đã xem bản Remake rồi, tại sao app vẫn bắt tôi xem bản cũ năm 1999 mới chịu mở khóa các phần Movie?"*  
    **Lỗ hổng:** Đồ thị franchise không xử lý nhánh thay thế (Alternative Version / Remake).  
    **Trả lời:** Trong đồ thị quan hệ AniList, `ALTERNATIVE` không được tính là `PREQUEL` bắt buộc. Nếu một phần Movie gắn quan hệ `PARENT` với bản cũ hơn là bản Remake, đó là giới hạn từ metadata gốc của AniList/MAL; người dùng chỉ cần bấm `Watched` phần gốc đó là mở khóa ngay.

33. **Trap:** Phần tiền truyện (Prequel) nằm trong nhóm **18+ / NSFW** hoặc bị thiếu trong dataset CSV, trong khi phần tiếp theo thì không.  
    **Hỏi:** *"Nếu phần tiền truyện bị ẩn do tôi đang tắt 18+ hoặc không có trong database, phần hậu truyện có bị khóa vĩnh viễn không bao giờ mở được không?"*  
    **Lỗ hổng:** Deadlock khi `prereqId` không thể tiếp cận được bởi người dùng.  
    **Trả lời:** Nếu `prereqId` không tồn tại trong catalog đang hiển thị (do thiếu trong DB hoặc bị lọc), kiểm tra của **Strict Sequel Gate** cần tránh khóa chết ứng viên khi tiền truyện không thể tiếp cận—hiện `franchiseGate.ts` có kiểm tra sự tồn tại của tiền truyện trong catalog (`datasetMissing`) để xử lý các trường hợp thiếu dữ liệu.

34. **Trap:** Người dùng đã xem Season 1 từ trước khi dùng app, nhưng họ quên tick ở Onboarding và gặp ngay Season 2 bị khóa (hoặc không thấy Season 2 trong Swipe).  
    **Hỏi:** *"Vì app giấu hết các phần Season 2 khỏi Swipe, làm sao tôi biết bộ mình đang tìm thực ra có phần 2, và làm sao để báo 'tôi xem phần 1 rồi' ngay lúc đó?"*  
    **Lỗ hổng:** Ẩn hoàn toàn sequel khiến người dùng tưởng kho thiếu phim, phải tự đi tìm Prequel để tick `Watched`.  
    **Trả lời:** Trên màn hình **Detail Screen** của Season 1 có hiển thị chuỗi quan hệ **Franchise Relations** và gợi ý phần tiếp theo (`sequelHint`), giúp người dùng thấy ngay các phần sau và chỉ cần bấm `Watched` tại đó là mở khóa được ngay.

35. **Trap:** Một series có thứ tự phát hành khác thứ tự thời gian (ví dụ *Monogatari*, *Fate*, *Suzumiya Haruhi*).  
    **Hỏi:** *"Với những series nổi tiếng rối rắm như Fate hay Monogatari, app khóa theo thứ tự phát hành (Broadcast Order) hay thứ tự cốt truyện, và lỡ AniList trả về vòng lặp Prequel–Sequel thì sao?"*  
    **Lỗ hổng:** Nguy cơ chu trình trong đồ thị quan hệ (cycle) hoặc thứ tự xem gây tranh cãi.  
    **Trả lời:** Hệ thống kết hợp thứ tự chuỗi từ dữ liệu `franchise_sorted_mal_ids` (thường theo thứ tự phát hành/nhập môn chuẩn) và quan hệ `PREQUEL` từ AniList, đồng thời chỉ kiểm tra trực tiếp `prereqId !== anime.id` và tập `watched` nên không bị treo vòng lặp vô hạn khi duyệt.

36. **Trap:** Người dùng tích hợp dữ liệu từ AniList API bị rate-limit hoặc mất mạng tạm thời.  
    **Hỏi:** *"Nếu AniList GraphQL bị lỗi 429 hoặc timeout lúc tôi đang xem chi tiết phim, Strict Sequel Gate có bị sập theo hay tự fallback?"*  
    **Lỗ hổng:** Phụ thuộc mạng ngoài nếu cache `anilist_relation_cache` chưa có dữ liệu của anime đó.  
    **Trả lời:** Không sập. Hệ thống có **3 lớp dự phòng**: (1) dữ liệu franchise nội bộ trong PostgreSQL, (2) file `anilist_enriched.jsonl` và bảng `anilist_relation_cache`, và (3) fallback phân tích tên phần (`titlePrerequisites` như "Season 2", "II")—nên vẫn hoạt động kể cả khi AniList API offline.

37. **Trap:** Một franchise có 15 phần ngắn (OVA, Special, Recap 5 phút) nối tiếp nhau.  
    **Hỏi:** *"Tôi có phải bấm Watched cả tập Recap tóm tắt dài 20 phút chỉ để app cho phép tôi xem tiếp Season 3 không?"*  
    **Lỗ hổng:** Không phân biệt `SUMMARY` / `SPECIAL` với mạch chính (`SEQUEL`).  
    **Trả lời:** `isPrerequisiteRelation` chỉ coi quan hệ tiền truyện cốt truyện chính là điều kiện khóa, không bắt buộc người dùng xem các tập `SUMMARY` hay `SPECIAL` ngắn xen kẽ.

38. **Trap:** Người dùng đánh dấu `Watched` cho Season 1, nhưng **chưa từng tương tác** gì khác.  
    **Hỏi:** *"Ngay giây tôi bấm Watched Season 1, Season 2 có nhảy lên đầu hàng đợi Swipe ngay lập tức không hay bị chôn xuống cuối?"*  
    **Lỗ hổng:** Độ trễ hoặc thứ tự ưu tiên mở khóa sequel trong `reentry_queue` / recommendation deck.  
    **Trả lời:** Ngay khi Season 1 được đánh dấu `Watched`, điều kiện chặn đối với Season 2 được gỡ bỏ ngay lập tức ở lần tính toán `recommend()` kế tiếp. Việc Season 2 có lên top hay không phụ thuộc vào điểm phù hợp của nó so với phần còn lại (và thường khá cao nếu bạn vừa tương tác tích cực với Season 1).

39. **Trap:** Tên anime trong dataset dùng tên tiếng Nhật Romaji, còn người dùng tìm tên tiếng Anh.  
    **Hỏi:** *"Tôi tìm 'Attack on Titan' hoặc 'Demon Slayer' mà quên bật tên tiếng Anh, tính năng khóa/mở khóa và tìm kiếm có nhận ra không?"*  
    **Lỗ hổng:** Chênh lệch khớp chuỗi giữa `title`, `titleEnglish` và `titlePrerequisites`.  
    **Trả lời:** Cả `buildTitleIndex` lẫn câu truy vấn Discover đều tìm kiếm đồng thời trên cả `title` (Romaji) và `title_english` (tiếng Anh), nên dù bạn gõ "Attack on Titan" hay "Shingeki no Kyojin" hệ thống đều nhận diện đúng.

40. **Trap:** Người dùng cố tình bấm `Watched` liên tiếp 10 phần của 1 franchise để test.  
    **Hỏi:** *"Nếu tôi đánh dấu Watched cả 10 phần của cùng 1 studio, thuật toán có bị kẹt studio cap khiến các phim khác của studio đó biến mất không?"*  
    **Lỗ hổng:** Tương tác ngoài ý muốn giữa `studio cap` và chuỗi hành động trên 1 franchise.  
    **Trả lời:** `Studio cap` chỉ giới hạn số lượng phim cùng một studio xuất hiện **trong cùng một deck gợi ý trả về** (ví dụ tối đa vài bộ trong 6–8 thẻ để tránh tràn ngập 1 hãng), chứ không cấm vĩnh viễn các phim khác của studio đó trong lịch sử tương tác.

---

### Ngách 5: Visual Embeddings (SigLIP), Eye-Candy Mode & "Liar UI" (Câu 41–50)

41. **Trap:** Một anime có poster/cover cực kỳ lộng lẫy (do họa sĩ khách mời vẽ), nhưng chất lượng animation thực tế trong phim rất tệ.  
    **Hỏi:** *"SigLIP 768-dim của bạn đang học từ ảnh bìa (poster) hay từ khung hình thật trong phim? Nếu chỉ nhìn bìa đẹp mà phim xấu thì có phải đang lừa người dùng Eye-Candy không?"*  
    **Lỗ hổng:** Khoảng cách giữa visual của key visual/poster và chất lượng animation thực tế.  
    **Trả lời:** Rất thẳng thắn: `visual_embeddings.f16.bin` được trích xuất từ **key visual / ảnh bìa** kết hợp với các `visual_style_tags` và `studio` metadata (vì lưu embedding video cho 13.000+ bộ sẽ vượt giới hạn dung lượng web MVP). Để bù cho khoảng cách từ poster tới chất lượng phim thật, điểm cuối vẫn kết hợp `bayesianQuality` (điểm đánh giá cộng đồng) để lọc bớt các phim "bìa đẹp nhưng nội dung/animation thảm họa".

42. **Trap:** Người dùng nhìn vào **Match Score / Kênh điểm** (Content score vs Visual score) trên màn hình chi tiết.  
    **Hỏi:** *"App báo bộ này hợp 92% với tôi, nhưng nhìn vào lý do thì thấy toàn tag tôi chưa từng chọn—con số 92% đó được tính từ đâu?"*  
    **Lỗ hổng:** "Liar UI" — điểm số hoặc nhãn % giải thích không khớp với nhận thức trực quan của người dùng.  
    **Trả lời:** Điểm tổng hợp được tính từ sự kết hợp giữa độ tương đồng Content (`contentScore`), Visual (`visualScore`) và điểm chất lượng (`bayesianQuality`) của bộ phim. Đôi khi một bộ có điểm chất lượng rất cao hoặc trùng lặp nhiều đặc trưng từ các bộ bạn đã `Like` trước đó (dù không chọn ở Onboarding) sẽ có tổng điểm cao.

43. **Trap:** Người dùng muốn tìm phim có **bảng màu tối (Dark / Neon)** hoặc **Retro 90s**, nhưng màu sắc trong `visual_palette` bị nhận diện sai vì nền poster trắng.  
    **Hỏi:** *"Bộ này phim rất u tối nhưng poster bìa lại nền trắng, nên hệ thống xếp nó vào bảng màu sáng—vậy bộ lọc Visual có đáng tin không?"*  
    **Lỗ hổng:** Nhiễu metadata màu sắc khi trích xuất từ ảnh bìa.  
    **Trả lời:** Việc trích xuất bảng màu tự động từ poster chắc chắn có sai số với những poster thiết kế tối giản nền trắng. Vì vậy hệ thống không chỉ dựa vào `visual_palette` mà kết hợp thêm **SigLIP 768-dim semantic embeddings** (hiểu ngữ cảnh hình ảnh) và **Era/Artstyle tags** để giảm thiểu nhiễu màu nền đơn lẻ.

44. **Trap:** Thanh tiến trình API hiển thị các chữ như `Curating…`, `Weaving…`, `Attuning…` kèm phần trăm `%`.  
    **Hỏi:** *"Con số phần trăm % trên thanh tiến trình đó là tiến độ xử lý thật từ backend hay chỉ là animation giả chạy đều để tạo cảm giác?"*  
    **Lỗ hổng:** Fake progress bar làm người dùng hiểu nhầm khi API bị treo ở 99%.  
    **Trả lời:** Vì REST JSON request chuẩn không trả về stream % tiến độ tính vector từ server, `trackApiCall` hiển thị tiến độ ước lượng theo thời gian phản hồi thực tế của request (tăng dần mượt mà và nhảy về 100% ngay khi `fetch` hoàn tất). Nếu request lỗi hoặc timeout, thanh tiến trình sẽ dừng và hiển thị thông báo lỗi cụ thể thay vì quay mãi.

45. **Trap:** Người dùng bấm vào xem **YouTube Trailer** trong màn hình chi tiết anime.  
    **Hỏi:** *"Rất nhiều anime cũ hoặc ít nổi tiếng không có trailer chính thức trên YouTube, hoặc video bị chủ sở hữu chặn nhúng—app hiện màn hình lỗi đen xì hay có fallback?"*  
    **Lỗ hổng:** Trải nghiệm trailer phụ thuộc YouTube API key / embed restriction.  
    **Trả lời:** Khi không có `trailerYoutubeId` trong dataset hoặc chưa cấu hình `YOUTUBE_API_KEY`, giao diện `.trailer-unavailable` sẽ hiển thị khung thông báo lịch sự kèm đường link mở trực tiếp tìm kiếm YouTube ở tab mới thay vì để màn hình đen lỗi.

46. **Trap:** Một anime không có trong `visual_embeddings.f16.bin` (hoặc thiếu `visual_style_tags`).  
    **Hỏi:** *"Những bộ thiếu dữ liệu visual embedding có bị đánh rớt xuống đáy vĩnh viễn ở chế độ Eye-Candy First không?"*  
    **Lỗ hổng:** Cold-start item bias — phim thiếu vector visual bị thiệt thòi không công bằng.  
    **Trả lời:** Trong benchmark thực tế trên bộ dữ liệu hiện tại (`summary.json`), `visualCoverage` đạt **1.000 (100%)** với toàn bộ **13.138** anime đều đã có visual embedding/style tag. Với những bộ mới thêm chưa kịp trích xuất embedding, chúng vẫn còn 30% trọng số từ Genre/Theme và điểm chất lượng để không bị loại bỏ hoàn toàn.

47. **Trap:** Người dùng nhìn **Live Vibe Radar** có 3 trục (`Genre`, `Theme`, `Visual`) sau khi mới quẹt 2 thẻ.  
    **Hỏi:** *"Mới quẹt đúng 2 bộ mà biểu đồ Radar đã vẽ kín đầy hình trông rất 'chuyên nghiệp'—đây là dữ liệu có ý nghĩa thống kê thật hay mới chỉ phóng đại từ vài điểm?"*  
    **Lỗ hổng:** Chuẩn hóa max-min làm 1–2 lượt Like trông giống hồ sơ đã hoàn chỉnh 100%.  
    **Trả lời:** Radar chuẩn hóa theo tỷ trọng tương đối giữa các tag trong lịch sử hiện tại để người dùng thấy ngay hướng dịch chuyển trực quan ngay từ những lượt đầu tiên. Khi bạn quẹt càng nhiều (15–20 lượt trở lên), hình dạng Radar sẽ càng hội tụ chính xác hơn về gu dài hạn thực tế.

48. **Trap:** Người dùng bật **Eye-Candy First** trên màn hình điện thoại nhỏ có bật chế độ tiết kiệm dữ liệu / ảnh tải chậm.  
    **Hỏi:** *"Ở chế độ Eye-Candy mà ảnh từ `cdn.myanimelist.net` tải chậm hoặc lỗi 403/404, thẻ Swipe hiện khung trắng trơn thì tôi quẹt bằng niềm tin à?"*  
    **Lỗ hổng:** Phụ thuộc hotlink ảnh ngoài, thiếu fallback/placeholder rõ ràng.  
    **Trả lời:** Hệ thống tự động nâng cấp URL ảnh MAL (`upgradeMalImage` sang cỡ `l`) và trên thẻ Swipe vẫn hiển thị đầy đủ tiêu đề, năm, điểm số, thể loại và tóm tắt cốt truyện bên cạnh ảnh—nên kể cả khi CDN ảnh ngoài chập chờn, thẻ vẫn đủ thông tin để đánh giá.

49. **Trap:** Người dùng thấy nút **Streaming Links** (Crunchyroll, Netflix...) trên chi tiết anime.  
    **Hỏi:** *"App báo phim có trên Netflix/Crunchyroll, nhưng bấm vào lại báo 'Không khả dụng tại Việt Nam'—hệ thống có kiểm tra vùng (region) không?"*  
    **Lỗ hổng:** Link phát sóng toàn cầu không khớp bản quyền theo khu vực địa lý của người dùng.  
    **Trả lời:** Dữ liệu streaming link được tổng hợp từ metadata toàn cầu (AniList / dataset) nên không thể kiểm tra bản quyền theo từng IP quốc gia theo thời gian thực. Đây là liên kết tham khảo nhanh các nền tảng chính thức đang giữ bản quyền quốc tế.

50. **Trap:** Người dùng muốn giải thích vì sao bộ A được gợi ý thay vì bộ B.  
    **Hỏi:** *"Ngoài mấy thanh điểm số chung chung, tôi muốn biết chính xác bộ phim nào trong lịch sử Like của tôi đã kéo bộ này lên—app có giải thích được ở mức 'Vì bạn thích X' không?"*  
    **Lỗ hổng:** Giải thích dựa trên vector tổng hợp thiếu item-level explanation rõ ràng.  
    **Trả lời:** Hiện tại màn hình chi tiết giải thích theo **từng kênh đặc trưng** (Genre nào khớp, Theme nào khớp, Visual nào khớp) vì hệ thống dùng không gian vector tổng hợp. Tính năng truy ngược cụ thể *"Vì bạn thích bộ X"* (item-to-item attribution) đang được áp dụng ở **PlayMatch (Seed Anchoring)** và có thể mở rộng sang AniMatch.

---

### Ngách 6: Discover Catalog, Filter Bubbles & Pick 1 Tonight (Câu 51–60)

51. **Trap:** Người dùng kết hợp 5–6 bộ lọc cùng lúc trong **Discover** (ví dụ: `Mecha` + `Iyashikei` + `1980s` + `Movie` + `Score >= 8.5`).  
    **Hỏi:** *"Khi tôi lọc quá chặt dẫn đến 0 kết quả, app chỉ hiện 'Không có phim nào' rồi bắt tôi tự gỡ từng tag, hay có gợi ý nới lỏng bộ lọc nào đang gây kẹt?"*  
    **Lỗ hổng:** Empty state thụ động không hỗ trợ gợi ý nới bộ lọc (relaxation).  
    **Trả lời:** Khi giao điểm nhiều bộ lọc trả về 0 kết quả, hệ thống hiển thị thông báo rõ ràng kèm nút xóa nhanh bộ lọc (`Reset filters`) để người dùng quay lại ngay thay vì bị kẹt màn hình trắng.

52. **Trap:** Người dùng gõ sai chính tả tên anime vào ô tìm kiếm (`Frieren` → `Frierne`, `Kimetsu` → `Kimets`).  
    **Hỏi:** *"Nếu tôi gõ sai 1 chữ cái hoặc quên dấu gạch ngang trong tên tiếng Nhật, tìm kiếm của Discover có hỗ trợ tìm mờ (fuzzy search) không hay trả về 0 kết quả?"*  
    **Lỗ hổng:** Tìm kiếm chỉ khớp `ILIKE` / substring chính xác, không chịu lỗi chính tả.  
    **Trả lời:** Tìm kiếm Discover hiện thực hiện khớp chuỗi (substring) trên tên gốc và tên tiếng Anh nên cần gõ đúng cụm từ. Nếu muốn hỗ trợ gõ sai chính tả mượt mà hơn trên 13.000+ phim, giải pháp chuẩn trên PostgreSQL là bật extension `pg_trgm` (trigram similarity).

53. **Trap:** Người dùng chỉ thích **duy nhất 1 thể loại** (ví dụ `Isekai`) và Like 30 bộ Isekai liên tiếp.  
    **Hỏi:** *"Nếu tôi chỉ thích Isekai và Like liên tục, thuật toán MMR có tự ý nhét mấy bộ không liên quan vào để 'đa dạng hóa' làm tôi khó chịu không?"*  
    **Lỗ hổng:** Đánh đổi giữa Diversity (`lambda`) và Relevance khi người dùng thực sự muốn xem 1 ngách duy nhất.  
    **Trả lời:** Tham số `lambda` mặc định là `0.75` (tức **75% ưu tiên đúng gu**, chỉ 25% cho đa dạng hóa). Do đó phần lớn đề xuất vẫn bám rất sát gu `Isekai` của bạn, MMR chỉ giúp tránh đưa 6 bộ giống hệt nhau từ cùng 1 studio xuất hiện liền tù tì.

54. **Trap:** Người dùng bấm **Pick 1 Tonight** khi danh sách `Liked` đang rỗng (0 bộ).  
    **Hỏi:** *"Tôi vừa vào app chưa Like bộ nào mà bấm Pick 1 Tonight thì app có sập, báo lỗi 500, hay tự chọn bừa 1 bộ?"*  
    **Lỗ hổng:** Edge case empty state ở tính năng Pick 1 Tonight.  
    **Trả lời:** Không bị crash. Backend kiểm tra nếu danh sách `Liked` chưa có ứng viên hợp lệ sẽ trả về phản hồi an toàn hoặc lấy từ top gợi ý phù hợp nhất hiện tại, kèm thông báo hướng dẫn người dùng Like thêm phim.

55. **Trap:** Người dùng bấm **Pick 1 Tonight** 3 lần liên tiếp trong cùng 1 tối vì vẫn chưa ưng bộ đầu tiên.  
    **Hỏi:** *"Nếu tôi bấm Pick 1 Tonight lần 2 vì bộ lần 1 không hợp tâm trạng tối nay, app có lặp lại đúng bộ vừa rồi không?"*  
    **Lỗ hổng:** Pick 1 Tonight mang tính tất định (deterministic) trên cùng tập Like mà không loại trừ lựa chọn vừa từ chối.  
    **Trả lời:** Nếu dữ liệu Like không đổi, phép chấm điểm xếp hạng sẽ giữ nguyên thứ tự ứng viên cao nhất—do đó cần hỗ trợ nút *"Đổi bộ khác (Reroll)"* truyền danh sách ID vừa bỏ qua lên để chọn ứng viên xếp hạng kế tiếp.

56. **Trap:** Người dùng lọc theo điểm số (`Score`) trong Discover nhưng có những bộ điểm cao chỉ vì ít người chấm (`scored_by` thấp).  
    **Hỏi:** *"Một bộ OVA lạ hoắc có 50 người chấm 9.5 điểm có đứng trên cả kiệt tác 1 triệu người chấm 9.0 không, hay app có dùng Bayesian Quality?"*  
    **Lỗ hổng:** Kiểm tra xem Discover sort có áp dụng `bayesianQuality` như Engine hay sort thô theo `score`.  
    **Trả lời:** Trong Engine gợi ý chính, hệ thống dùng `bayesianQuality` (có tính đến `scoredBy`) nên OVA ít lượt chấm không thể vượt qua phim kinh điển. Còn ở Discover, người dùng có thể chủ động sắp xếp theo `Popularity` hoặc `Score` tùy mục đích tra cứu.

57. **Trap:** Người dùng mở Discover trên mạng chậm và bấm chuyển trang / đổi bộ lọc liên tục.  
    **Hỏi:** *"Nếu tôi đổi bộ lọc từ Action sang Romance nhanh trước khi request Action trả về, kết quả cũ có đè lên kết quả mới trên màn hình không?"*  
    **Lỗ hổng:** Thiếu `AbortController` hủy request cũ gây hiển thị sai dữ liệu lọc.  
    **Trả lời:** Đây là một lỗi kinh điển của giao diện lọc bất đồng bộ. Cách xử lý chuẩn là gắn `AbortController` (hoặc kiểm tra `requestId` mới nhất) trong `useEffect` gọi `/api/catalog` để hủy hoặc bỏ qua phản hồi của các request cũ đã lỗi thời.

58. **Trap:** Người dùng muốn tìm anime theo **Studio** (ví dụ *Kyoto Animation*, *Madhouse*) hoặc **Đạo diễn**.  
    **Hỏi:** *"Người xem anime lâu năm hay tìm phim theo Studio hoặc Đạo diễn—Discover có cho lọc theo Studio không hay chỉ lọc theo Genre/Theme?"*  
    **Lỗ hổng:** Hạn chế bộ lọc theo thực thể sản xuất dù dữ liệu có trường `studios`.  
    **Trả lời:** Metadata `studios` đã có sẵn trong PostgreSQL và hiển thị trên thẻ chi tiết. Hiện bộ lọc Discover tập trung vào Genre, Theme, Demographic, Format, Era và Visual Styles; việc bổ sung bộ lọc theo Studio vào `queryCatalog` hoàn toàn khả thi mà không cần đổi cấu trúc DB.

59. **Trap:** Người dùng xem một bộ đang trong danh sách **Discover** nhưng chưa biết mình đã `Like` / `Watched` / `Pass` bộ đó trước đây chưa.  
    **Hỏi:** *"Ở lưới kết quả Discover, làm sao tôi nhìn phát biết ngay bộ nào mình đã xem hoặc đã Like rồi mà không cần bấm vào từng phim?"*  
    **Lỗ hổng:** Thiếu status badge đồng bộ từ lịch sử người dùng trên card Discover.  
    **Trả lời:** Trong `main.tsx` có giữ state `library` và trạng thái tương tác của phiên hiện tại, giúp đối chiếu trực tiếp để hiển thị nhãn trạng thái (`Liked` / `Watched`) ngay trên thẻ hoặc khi mở chi tiết.

60. **Trap:** Có hai bộ anime trùng tên tiếng Anh hoặc cùng tên gốc ở hai năm khác nhau.  
    **Hỏi:** *"Khi có hai bản cùng tên (ví dụ bản 1998 và bản 2022), giao diện thẻ nhỏ có hiển thị rõ năm và định dạng để tôi không bấm nhầm không?"*  
    **Lỗ hổng:** Cắt chữ (`line-clamp`) hoặc thiếu metadata phân biệt trên compact card.  
    **Trả lời:** Mỗi thẻ anime đều hiển thị kèm `year` (năm phát hành) và `type` (`TV`, `Movie`, `OVA`...), giúp phân biệt rõ giữa bản làm lại và bản gốc cùng tên.

---

### Ngách 7: 18+ NSFW Isolation, An Toàn & Quyền Riêng Tư (Câu 61–70)

61. **Trap:** Người dùng tắt công tắc **18+ NSFW** khi đang ngồi ở lớp học / quán cà phê, rồi gõ từ khóa nhạy cảm vào ô Search.  
    **Hỏi:** *"Khi tôi đã tắt 18+ NSFW mà gõ thẳng tên một bộ Hentai vào ô tìm kiếm Discover, app có chắc chắn trả về rỗng 100% không hay vẫn lộ tên/ảnh bìa?"*  
    **Lỗ hổng:** Kiểm tra rò rỉ dữ liệu NSFW ở endpoint Search / Autocomplete / Recommendations.  
    **Trả lời:** Chắc chắn trả về rỗng. Khi `nsfwEnabled = false`, backend lọc triệt để bằng `isHentaiAnime` / `isNsfwAnime` và `isNsfwTag` ngay tại nguồn dữ liệu trả về cho cả Swipe, Discover, Search, Library và Radar.

62. **Trap:** Người dùng bật 18+ NSFW, Like vài bộ 18+, rồi **tắt lại** 18+ NSFW.  
    **Hỏi:** *"Sau khi tôi tắt chế độ 18+, các bộ 18+ tôi lỡ Like trước đó có biến mất khỏi Library, Radar và Pick 1 Tonight ngay lập tức không?"*  
    **Lỗ hổng:** Dữ liệu cũ đã lưu trong `interactions` có thể vẫn xuất hiện ở Library hoặc làm lệch Radar.  
    **Trả lời:** Có. Ngay khi `nsfwEnabled` chuyển về `false`, các bộ 18+ và tag NSFW bị cô lập khỏi danh sách hiển thị ở Library, Pick 1 Tonight và bị loại khỏi Radar hiển thị để đảm bảo an toàn khi mở app ở nơi công cộng.

63. **Trap:** Một bộ anime không gắn nhãn `Hentai` (chỉ gắn `Ecchi` hoặc `Erotica`) nhưng hình ảnh bìa rất hở hang.  
    **Hỏi:** *"Ranh giới lọc 18+ của app dựa vào rating chính thức hay từ khóa tag? Nếu một bộ Ecchi nặng vẫn lọt qua khi tắt NSFW thì sao?"*  
    **Lỗ hổng:** Sai lệch phân loại `isNsfwAnime` / `isNsfwTag` giữa MAL và cảm nhận người dùng thực tế.  
    **Trả lời:** Hệ thống dùng hàm dùng chung `isNsfwAnime` và `isNsfwTag` ở `@animatch/shared` để lọc không chỉ `Hentai` mà cả `Erotica` và `Ecchi` (tùy mức độ quy định của hàm lọc), giúp chặn triệt để hơn so với chỉ kiểm tra mỗi rating `Rx`.

64. **Trap:** Người dùng đang mở chế độ 18+ và mở cổng **Project Musubi** sang **PlayMatch (Visual Novel)** hoặc **YomiMatch (Manga)**.  
    **Hỏi:** *"Công tắc tắt 18+ NSFW ở AniMatch có áp dụng đồng bộ sang cả Manga (YomiMatch) và Visual Novel (PlayMatch) không, hay bên Musubi tự động lộ nội dung 18+?"*  
    **Lỗ hổng:** Lệch chính sách lọc NSFW giữa core AniMatch và các module Project Musubi.  
    **Trả lời:** Bảng `visual_novels` của **PlayMatch** có riêng cột `nsfw BOOLEAN` để lọc đồng bộ theo trạng thái `nsfw_enabled` của profile. Cần đảm bảo toàn bộ các truy vấn ở cả YomiMatch và PlayMatch đều đọc chung cờ `profile.nsfwEnabled` từ backend.

65. **Trap:** Hai người dùng dùng chung một máy tính công cộng (ví dụ máy thư viện / máy demo thuyết trình).  
    **Hỏi:** *"Vì token lưu trong `localStorage`, người ngồi sau mở lại trang web có thấy toàn bộ lịch sử xem (kể cả 18+) của người ngồi trước không?"*  
    **Lỗ hổng:** Persistent anonymous session không có chế độ khóa nhanh / clear session rõ ràng.  
    **Trả lời:** Đúng, nếu dùng chung trình duyệt mà không tắt chế độ 18+ hoặc không bấm `New profile`, người ngồi sau mở lại sẽ thấy phiên cũ. Khi dùng trên máy công cộng, người dùng nên mở bằng Tab ẩn danh hoặc bấm `New profile` trước khi rời máy.

66. **Trap:** Ai đó gửi trực tiếp URL chi tiết của một anime 18+ (hoặc gọi API `/api/anime/:id/media`) cho người đang tắt NSFW.  
    **Hỏi:** *"Nếu có người mở trực tiếp link hoặc API của một ID anime 18+ khi chưa bật xác nhận tuổi, backend có chặn không hay chỉ ẩn mỗi ngoài giao diện?"*  
    **Lỗ hổng:** Kiểm tra bảo vệ ở API layer vs chỉ ẩn ở UI layer.  
    **Trả lời:** Lưu ý trong [server.ts](apps/api/src/server.ts#L132): route `/api/anime/:id/media` hiện nằm trong danh sách miễn kiểm tra token để load nhanh cho onboarding/preview. Vì vậy để chặt chẽ tuyệt đối về bảo mật, cần kiểm tra thêm điều kiện `isNsfwAnime` ở endpoint này nếu không có profile đang bật `nsfw_enabled`.

67. **Trap:** Trẻ vị thành niên bấm nút xác nhận "Tôi đã đủ 18 tuổi" chỉ bằng 1 cú click.  
    **Hỏi:** *"Cơ chế xác nhận 18+ hiện tại có lưu vĩnh viễn không? Khi F5 lại trang nó có tự khóa lại để an toàn nếu người khác cầm máy không?"*  
    **Lỗ hổng:** Trạng thái `nsfw_enabled` lưu cứng trong DB profile, không tự reset theo phiên.  
    **Trả lời:** Trạng thái `nsfw_enabled` được lưu theo hồ sơ trong PostgreSQL để người dùng trưởng thành không phải bấm xác nhận lại mỗi lần F5. Nếu muốn an toàn hơn khi cho người khác mượn máy, chỉ cần gạt tắt công tắc trong Preferences trong 1 giây.

68. **Trap:** Người dùng muốn xóa sạch dấu vết dữ liệu của mình trên server.  
    **Hỏi:** *"Nút 'New profile' chỉ tạo token mới ở trình duyệt hay có xóa thật toàn bộ dữ liệu tương tác của tôi trong PostgreSQL không?"*  
    **Lỗ hổng:** Dữ liệu mồ côi tích tụ trong DB và vấn đề quyền xóa dữ liệu người dùng.  
    **Trả lời:** Hiện tại `New profile` tạo một profile UUID và token mới để người dùng bắt đầu lại nhanh chóng. Vì hồ sơ hoàn toàn ẩn danh (không lưu email, tên thật hay SĐT), dữ liệu cũ không gắn với danh tính cá nhân nào; tuy nhiên về mặt quản trị DB nên có thêm nút *"Xóa vĩnh viễn hồ sơ cũ"* gọi `DELETE /api/profile`.

69. **Trap:** Người dùng mở **PlayMatch** và gặp các đánh giá cộng đồng (`Reviews`) có chứa nội dung tiết lộ cốt truyện hoặc từ ngữ thô tục.  
    **Hỏi:** *"Nếu có người cố tình viết review chứa spoiler nặng hoặc spam bậy bạ mà không gắn cờ Spoiler, hệ thống có cơ chế kiểm duyệt hay báo cáo không?"*  
    **Lỗ hổng:** Tự do gửi review ẩn danh vào PostgreSQL nhưng thiếu moderation / rate limit.  
    **Trả lời:** Giao diện PlayMatch có sẵn tính năng **Spoiler Guard** (làm mờ các review gắn cờ spoiler). Tuy nhiên đối với trường hợp người viết cố tình không tick cờ Spoiler hoặc spam, hệ thống MVP hiện chưa có bộ lọc từ khóa tự động hay nút Report—đây là tính năng cần bổ sung khi mở rộng cộng đồng.

70. **Trap:** Người dùng bấm **Export / Share** hoặc chụp màn hình trang hồ sơ để khoe với bạn bè.  
    **Hỏi:** *"Nếu tôi bật 18+ một chút để xem thử, nhãn `NSFW` hoặc mấy tag nhạy cảm có vô tình in thẳng lên biểu đồ Radar chính để người khác nhìn thấy không?"*  
    **Lỗ hổng:** Trộn lẫn tag nhạy cảm vào chung `Genre Radar` / `Theme Radar`.  
    **Trả lời:** Khi bạn tắt chế độ 18+ trước khi chụp màn hình, các tag thuộc nhóm `isNsfwTag` sẽ được loại khỏi Radar hiển thị nên bạn hoàn toàn yên tâm chia sẻ hồ sơ của mình.

---

### Ngách 8: YomiMatch & PlayMatch — Cross-Domain Manga & Visual Novel (Câu 71–80)

71. **Trap:** Người dùng bật **Blind Hook Mode** trong YomiMatch (làm mờ bìa, ẩn tên truyện), bấm chọn vì thấy hook hay, rồi phát hiện đó là bộ mình **đã đọc rồi**.  
    **Hỏi:** *"Blind Hook giấu tên truyện khiến tôi không biết mình đã đọc bộ đó chưa—làm sao tôi đánh dấu 'Đã đọc' hoặc tránh bị gợi ý lại bộ đã đọc?"*  
    **Lỗ hổng:** Xung đột giữa cơ chế giấu thông tin (Blind Hook) và khả năng nhận diện tác phẩm đã tiêu thụ.  
    **Trả lời:** Ngay khi bạn chọn tương tác hoặc lật thẻ ở Blind Hook, tên và bìa gốc sẽ hiện ra; nếu đã đọc rồi bạn chỉ cần bấm **Đã đọc (`read`)** để hệ thống lưu vào `musubi_yomi_feedback` và không gợi ý lại bộ đó trong các lượt tiếp theo.

72. **Trap:** Câu hook cốt truyện lấy từ AniList quá ngắn, cụt lủn hoặc toàn tiếng Anh chuyên ngành khó hiểu.  
    **Hỏi:** *"Khi bật Blind Hook mà mô tả gốc bị cắt cụt hoặc thiếu, người dùng nhìn một tấm ảnh mờ kèm một câu vô nghĩa thì chọn bằng cách nào?"*  
    **Lỗ hổng:** Phụ thuộc chất lượng dữ liệu mô tả bên thứ ba (AniList) cho tính năng cốt lõi.  
    **Trả lời:** Ngoài câu hook, hệ thống còn hiển thị thêm các thẻ thể loại, chủ đề và trích đoạn đánh giá thực tế từ cộng đồng AniList bên dưới để người dùng có đủ ngữ cảnh đánh giá không khí tác phẩm mà vẫn giữ được yếu tố bất ngờ của tên và bìa.

73. **Trap:** Người dùng kéo 3 thanh trượt **PlayMatch** (`Popular ↔ Deep Niche`, `Classic ↔ Recent`, `Niche Shelves ↔ Anime DNA`) liên tục qua lại.  
    **Hỏi:** *"App quảng cáo re-rank 0ms, nhưng nếu tôi kéo mạnh cả 3 thanh trượt về cực đoan (`Deep Niche` + `Classic` + `Vietnamese`), kết quả có tụt về 0 game không?"*  
    **Lỗ hổng:** Giao điểm của nhiều bộ lọc ngách (như tiếng Việt + cổ điển) quá nhỏ.  
    **Trả lời:** Thanh trượt re-rank hoạt động theo cơ chế **chấm điểm lại 0ms** trên tập ứng viên (không làm sập về 0), chỉ các công tắc lọc cứng (như *"Có bản dịch tiếng Việt"*) mới thu hẹp tập kết quả. Hiện kho PlayMatch có **647+ Visual Novel** đã đồng bộ sẵn lát cắt tiếng Việt và Deep Niche từ VNDB nên vẫn có ứng viên trả về, và nếu lọc cứng ra 0 sẽ hiện nút gợi ý nới điều kiện.

74. **Trap:** Người dùng bấm vào tính năng **nhập danh sách từ tài khoản VNDB (`u...`)** nhưng nhập sai ID, hoặc danh sách của tài khoản đó đang đặt **Private**.  
    **Hỏi:** *"Nếu tôi nhập mã VNDB bị sai hoặc danh sách để chế độ riêng tư, app báo lỗi rõ ràng là 'tài khoản riêng tư' hay treo luôn màn hình loading?"*  
    **Lỗ hổng:** Xử lý lỗi API ngoài (`VNDB Kana API v2`) chưa tường minh cho người dùng.  
    **Trả lời:** Không treo. Hàm `fetchVndbUserShelfItems` và endpoint xử lý có bắt lỗi phản hồi từ VNDB API, trả về thông báo lỗi JSON để toast trên giao diện báo lại cho người dùng kiểm tra mã `u...` hoặc quyền riêng tư của shelf trên VNDB.

75. **Trap:** Người dùng xem mục **Cấu hình tối thiểu & Khuyến nghị** của một Visual Novel trong PlayMatch.  
    **Hỏi:** *"Nếu game đó chỉ phát hành độc quyền trên console hoặc bản Nhật cũ không có trên Steam, phần cấu hình hệ thống có bị trống trơn hoặc báo sai không?"*  
    **Lỗ hổng:** Nguồn cấu hình lấy từ Steam Store/SteamCMD không bao phủ được VN cũ/non-Steam.  
    **Trả lời:** Với các VN không có mặt trên Steam, hệ thống lấy thông tin phát hành, nền tảng (`platforms`) và ngôn ngữ trực tiếp từ **VNDB Releases** thay thế, đồng thời ghi rõ trạng thái không có dữ liệu cấu hình PC từ Steam thay vì bịa ra thông số giả.

76. **Trap:** Người dùng dùng tính năng **Seed Anchoring** (ghim tối đa 3 VN mẫu *"Vì bạn thích…"*), rồi sau đó bấm `Pass` một trong 3 VN đó.  
    **Hỏi:** *"Tôi đang ghim một VN làm mẫu nhưng lỡ tay ẩn/bỏ qua nó hoặc chuyển bộ lọc làm nó biến mất—trạng thái ghim có bị kẹt ma không?"*  
    **Lỗ hổng:** Đồng bộ state giữa Seed Anchoring và bộ lọc danh sách hiện tại.  
    **Trả lời:** Seed Anchoring lưu tối đa 3 ID mẫu để kéo điểm tương đồng cho toàn bộ danh sách đang hiển thị. Nếu người dùng bỏ ghim hoặc nhấn xóa khỏi danh sách ghim, điểm re-rank 0ms sẽ tính lại ngay lập tức; tuy nhiên cần đảm bảo khi bấm `Pass` một item đang được ghim thì tự động gỡ ghim item đó luôn.

77. **Trap:** Người dùng bấm vào nút đọc bản quyền ở **YomiMatch** (*MANGA Plus, Yen Press...*).  
    **Hỏi:** *"Những link đọc bản quyền đó là link trực tiếp tới đúng bộ truyện hay chỉ là link tìm kiếm chung, và có bộ nào link bị hỏng (404) không?"*  
    **Lỗ hổng:** Link tạo động từ tên truyện không đảm bảo 100% tồn tại trên nền tảng đích.  
    **Trả lời:** Các liên kết trong `readingLinks.ts` kết hợp link chính thức từ metadata của AniList (nếu có) và link tra cứu theo tên trên các nhà xuất bản bản quyền lớn (MANGA Plus, Shonen Jump+, BOOK☆WALKER, Yen Press), giúp người dùng đi thẳng tới nguồn hợp pháp nhanh nhất.

78. **Trap:** Người dùng mở **VN Dossier Modal** và xem hàng loạt ảnh screenshot 16:9 độ phân giải cao trên 4G.  
    **Hỏi:** *"Nếu một game có 15–20 screenshot nặng, modal có tải trước hết cùng lúc làm tốn dung lượng và giật máy điện thoại không?"*  
    **Lỗ hổng:** Lazy-loading ảnh gallery và quản lý bộ nhớ trên mobile browser.  
    **Trả lời:** Modal hiển thị theo dạng Gallery có nút Next/Prev (`<` / `>`) và Lightbox, nên chỉ cần tải ảnh đang xem và ảnh kế cận (lazy loading) thay vì render toàn bộ 20 ảnh gốc cùng lúc, giúp giữ mức tiêu thụ RAM trình duyệt ở mức thấp.

79. **Trap:** Người dùng chưa từng tương tác bất kỳ anime nào mà bấm thẳng vào **Project Musubi** (bấm logo A 5 lần ngay khi mới vào).  
    **Hỏi:** *"Nếu Taste DNA anime của tôi vẫn là tờ giấy trắng mà tôi mở ngay YomiMatch hay PlayMatch, 4 thế giới Musubi lấy gì để gợi ý?"*  
    **Lỗ hổng:** Cross-domain cold-start khi chưa có vector nguồn từ AniMatch.  
    **Trả lời:** Ngay cả khi Taste DNA anime chưa có lịch sử Swipe, hệ thống vẫn lấy dữ liệu từ bộ sở thích Onboarding ban đầu (nếu có) hoặc khởi tạo từ nhóm tác phẩm tuyển chọn đa dạng nhất của từng phân hệ, sau đó học tiếp ngay từ các lượt tương tác bên trong chính Musubi.

80. **Trap:** Người dùng viết đánh giá 4 trục (`Story / Art & CG / OST / Pacing`) cho 1 VN bằng tiếng Việt có dấu dài 2000 chữ.  
    **Hỏi:** *"Form review có giới hạn ký tự và chống spam bấm gửi 10 lần liên tiếp tạo 10 review trùng lặp không?"*  
    **Lỗ hổng:** Validation độ dài và double-submit protection ở form cộng đồng.  
    **Trả lời:** Backend dùng Zod kiểm tra đầu vào (kiểm tra điểm 1–100 và nội dung hợp lệ) trước khi lưu vào `musubi_play_reviews`. Ở phía frontend cần khóa nút Submit (`disabled={submitting}`) trong lúc chờ API trả về để chống double-submit khi mạng chậm.

---

### Ngách 9: OtoMatch & TabiMatch — Âm Thanh Sonic Orbit & Street View 360° (Câu 81–90)

81. **Trap:** Người dùng mở **OtoMatch** trên iPhone (Safari) hoặc Chrome khi chưa chạm vào trang lần nào.  
    **Hỏi:** *"Trình duyệt điện thoại chặn tự động phát nhạc (Autoplay Policy)—khi mở Sonic Orbit, đĩa than có quay giả dù nhạc không kêu không, và nút Play có đồng bộ đúng trạng thái?"*  
    **Lỗ hổng:** Desync giữa animation Web Audio / Canvas 60fps và trạng thái `AudioContext.state === 'suspended'`.  
    **Trả lời:** Web Audio Engine (`otoAudioEngine.ts`) gọi `ensureContext()` theo thao tác người dùng; khi người dùng bấm nút Play / chọn đĩa lần đầu, `AudioContext.resume()` được kích hoạt hợp lệ theo chính sách của Safari/Chrome, đảm bảo đĩa quay và FFT Visualizer đồng bộ thật với tín hiệu âm thanh đang phát.

82. **Trap:** Đang nghe nhạc **OtoMatch** trên điện thoại thì người dùng **khóa màn hình** hoặc chuyển sang app khác.  
    **Hỏi:** *"Khi tôi tắt màn hình điện thoại để nghe tiếp như Spotify, nhạc Web Audio (`AudioBuffer` + crossfade) có bị iOS/Android ngắt giữa chừng không?"*  
    **Lỗ hổng:** Giới hạn chạy nền của `AudioContext` và `fetch` stream trên trình duyệt di động.  
    **Trả lời:** Đây là giới hạn chung của Web Audio API trên iOS Safari khi trình duyệt bị đưa xuống nền (khác với thẻ `<audio>` truyền thống hoặc app native). OtoMatch được thiết kế như trải nghiệm **nghe nhạc tương tác trực tiếp trên màn hình** (interactive vinyl deck & visualizer), chứ không thay thế trình phát nhạc chạy nền tắt màn hình.

83. **Trap:** Người dùng chuyển bài liên tiếp khi đang bật chế độ **"Chờ đúng điểm giao (Phrase-Quantized Cue Node)"**.  
    **Hỏi:** *"Nếu một bài nhạc có đoạn phrase 4-bar dài tới 8–10 giây mới tới Cue Node, tôi bấm chuyển bài rồi phải ngồi đợi 10 giây không thấy gì đổi—tôi sẽ tưởng nút bấm bị liệt mất?"*  
    **Lỗ hổng:** Độ trễ UX của cơ chế chờ Cue Node nếu không có phản hồi trực quan ("Đang chờ điểm giao…") thật rõ.  
    **Trả lời:** Trên vòng tròn Sonic Orbit có hiển thị trực quan các điểm **Cue Nodes (結び目)** đang tiến lại gần và trạng thái chờ chuyển bài, đồng thời người dùng luôn có nút **Smart Skip** (nhảy micro-crossfade `220ms` tới ngay 1 khuông nhạc trước điểm giao) nếu muốn chuyển ngay lập tức.

84. **Trap:** Link audio preview 30 giây từ **iTunes JP Search API** bị hết hạn URL hoặc bị chặn CORS/proxy.  
    **Hỏi:** *"Nếu một bài trong kho 1.294+ bài bị lỗi link stream `/api/musubi/oto/stream` giữa lúc đang crossfade, đĩa nhạc có đứng im luôn hay tự nhảy sang vệ tinh tiếp theo?"*  
    **Lỗ hổng:** Xử lý lỗi `preloadTrack` trả về `null` giữa phiên nối bài tự động.  
    **Trả lời:** Toàn bộ file audio đều đi qua Audio Stream Proxy của backend (`/api/musubi/oto/stream`) để tránh lỗi CORS của trình duyệt. Trong `otoAudioEngine.ts`, hàm `preloadTrack` bắt lỗi HTTP an toàn và trả về `null` thay vì throw crash toàn bộ engine, giúp UI thông báo hoặc cho phép chọn vệ tinh kế tiếp.

85. **Trap:** Người dùng đeo tai nghe nghe **OtoMatch** có bật **Bass-Swap & Micro Tempo Nudge ($\pm 6\%$)** giữa 2 bài khác hẳn tông nhạc.  
    **Hỏi:** *"Nếu 2 bài không khớp BPM hoặc bị lệch nhịp (beatgrid tự động đoán sai ở nhạc không đều nhịp như Ballad/Acoustic), việc ép crossfade có gây tiếng 'đá nhịp' chói tai không?"*  
    **Lỗ hổng:** Giả định BPM cố định cho mọi thể loại nhạc Nhật (kể cả nhạc tự do nhịp).  
    **Trả lời:** Chính vì vậy hệ thống có bộ tính **Camelot Wheel (`1A–12B`)** và **độ lệch BPM** (kèm half-time/double-time) để chọn ra **3 Vệ tinh chuyển hướng** hòa hợp nhất thay vì ghép ngẫu nhiên. Ngoài ra, nút **Bass-Swap** (`BiquadFilterNode` high-pass sweep) giúp cắt dải trầm chồng chéo để hạn chế tối đa cảm giác đá nhịp.

86. **Trap:** Người dùng mở **TabiMatch** ở chế độ **Side-by-Side 360° Street View & Map**.  
    **Hỏi:** *"Trên màn hình điện thoại dọc hẹp ngang, hai khung ảnh thực tế và Google Street View đặt cạnh nhau bị bóp nhỏ xíu hoặc khó vuốt xoay—trải nghiệm trên mobile có dùng được thật không?"*  
    **Lỗ hổng:** Layout Side-by-Side thiết kế cho desktop dễ vỡ hoặc khó thao tác cảm ứng trên mobile.  
    **Trả lời:** Với màn hình nhỏ (`@media`), bố cục Side-by-Side được xếp dọc (stacked) thay vì ép nằm ngang cạnh nhau, giúp khung Google Street View 360° vẫn giữ đủ chiều rộng để vuốt xoay thoải mái trên điện thoại.

87. **Trap:** Địa danh hành hương thực tế (ví dụ một góc phố ở Tokyo hoặc quán cà phê) đã thay đổi hoặc Google Street View nhúng bị lỗi chặn iframe / thiếu API key.  
    **Hỏi:** *"Nếu khung nhúng Google Street View không tải được vì mạng chặn hoặc hết quota, TabiMatch có ảnh/bản đồ thay thế không hay hiện khung báo lỗi của Google?"*  
    **Lỗ hổng:** Phụ thuộc iframe bên thứ ba cho trải nghiệm chính của TabiMatch.  
    **Trả lời:** Bên cạnh khung nhúng Google Street View, TabiMatch luôn hiển thị sẵn ảnh chụp địa danh thực tế, câu chuyện văn hóa bản địa, mùa đẹp nhất và hướng dẫn di chuyển—nên ngay cả khi iframe bị mạng chặn, nội dung hành hương cốt lõi vẫn hiển thị đầy đủ.

88. **Trap:** Người dùng chưa xem bất kỳ bộ anime nào thuộc danh sách 15+ địa điểm của TabiMatch (ví dụ chưa xem *Kimi no Na wa.*).  
    **Hỏi:** *"Nếu gu anime của tôi toàn Sci-Fi vũ trụ hoặc Isekai giả tưởng không có thật ngoài đời, TabiMatch gợi ý địa điểm ở Nhật Bản dựa trên cái gì?"*  
    **Lỗ hổng:** Cầu nối không gian thực tế yếu khi anime nguồn không gắn bối cảnh Nhật Bản hiện đại.  
    **Trả lời:** TabiMatch đối chiếu theo **bầu không khí (atmosphere), bảng màu mỹ thuật và chủ đề** (ví dụ phim Sci-Fi/Cyberpunk sẽ nối sang không gian *Shinjuku Neon Noir*; phim Fantasy thiên nhiên nối sang làng cổ *Shirakawa-go*) chứ không chỉ dựa vào tên phim có bối cảnh đời thực.

89. **Trap:** Người dùng tạo **Session Tape Trail** dài 20 bài trong OtoMatch, sau đó thoát khỏi Project Musubi ra ngoài AniMatch rồi quay lại.  
    **Hỏi:** *"Nếu tôi đóng cổng Musubi ra quẹt anime một lát rồi mở lại OtoMatch, chuỗi Session Tape Trail vừa nghe có còn nguyên không hay bị reset mất sạch?"*  
    **Lỗ hổng:** `<MusubiPortal>` unmount (`{musubiOpen && <MusubiPortal ... />}`) làm mất state cục bộ của OtoMatch.  
    **Trả lời:** Hiện tại khi đóng `MusubiPortal`, component bị unmount nên chuỗi Tape Trail tạm thời trong RAM sẽ reset, nhưng các lượt tương tác (`like`/`love`) đã gửi lên `/api/musubi/oto/feedback` vẫn được lưu bền vững trong PostgreSQL. Để giữ nguyên cả Tape Trail khi chuyển qua lại, chỉ cần lưu mảng track ID vào `sessionStorage` hoặc nâng state lên component cha.

90. **Trap:** Người dùng mở nhiều tab trình duyệt cùng lúc và phát nhạc OtoMatch ở 2 tab.  
    **Hỏi:** *"Nếu tôi mở 2 tab cùng chạy app và đồng bộ cùng 1 profile token, hành động feedback bên tab này có ghi đè hoặc xung đột với tab kia không?"*  
    **Lỗ hổng:** Thiếu đồng bộ trạng thái cross-tab (`storage` event / BroadcastChannel).  
    **Trả lời:** Mọi hành động đều gửi trực tiếp vào bảng `interactions` và `musubi_domain_feedback` trên PostgreSQL theo dạng append-only (thêm dòng mới), nên không làm hỏng hoặc ghi đè dữ liệu của tab kia; chỉ cần F5 là cả 2 tab đồng bộ cùng trạng thái mới nhất.

---

### Ngách 10: Mobile UX, Phiên Làm Việc, Mạng Yếu & Production (Vercel + Fly.io) (Câu 91–100)

91. **Trap:** Người dùng mở trang web trên điện thoại (`<= 720px`) và muốn thử tính năng đặc biệt **Project Musubi** như hướng dẫn ("Bấm 5 lần vào logo A").  
    **Hỏi:** *"Hướng dẫn bảo bấm 5 lần vào logo A ở góc trên bên trái để mở Project Musubi, nhưng trên điện thoại của tôi logo A bị ẩn hoàn toàn (`display: none`) thì tôi mở kiểu gì?"*  
    **Lỗ hổng:** Lỗi CSS responsive thực tế trong [apps/web/src/style.css](apps/web/src/style.css#L4564-L4566) làm mất hoàn toàn điểm truy cập Project Musubi trên mobile.  
    **Trả lời:** Đây là một bug UX có thật đã được phát hiện qua kiểm tra mã nguồn (`@media (max-width: 720px)` đặt `.sidebar .brand { display: none; }`). Cách khắc phục rất gọn: chuyển `.sidebar` trên mobile thành thanh ngang `display: flex`, giữ lại biểu tượng logo **`A`** nhỏ gọn bên trái (chỉ ẩn chữ wordmark) để người dùng điện thoại vẫn bấm 5 lần mở Project Musubi bình thường.

92. **Trap:** Người dùng dùng điện thoại vừa vuốt thẻ Swipe (trái/phải/lên/xuống) vừa cuộn trang.  
    **Hỏi:** *"Khi tôi vuốt xuống để cuộn trang hoặc vuốt ngang để quay lại trang trước trên trình duyệt iOS/Android, cử chỉ đó có bị nhầm thành thao tác quẹt thẻ Like/Pass/Detail không?"*  
    **Lỗ hổng:** Xung đột `touch-action` giữa browser navigation gesture và swipe card gesture.  
    **Trả lời:** Vùng thẻ Swipe cần thiết lập `touch-action: pan-y` (hoặc `none` trong khung kéo thẻ) và đặt các nút bấm hành động (`Like`, `Pass`, `Watched`, `Detail`) to rõ ở bên dưới thẻ để người dùng điện thoại có thể bấm trực tiếp nếu không muốn vuốt.

93. **Trap:** Backend trên Fly.io đang ở trạng thái ngủ (**Auto-stop**) sau vài phút không có người dùng, người dùng mở web trên Vercel.  
    **Hỏi:** *"Tôi vừa mở web lên và đợi 10 giây vẫn thấy báo lỗi 'Không kết nối được API' hoặc quay vòng mãi vì Fly.io đang thức dậy từ trạng thái ngủ—app có tự động retry không hay bắt tôi tự F5?"*  
    **Lỗ hổng:** Cold-start ~5–15s của cloud container làm request đầu tiên timeout nếu client không có retry/backoff.  
    **Trả lời:** Khi deploy với gói miễn phí/auto-stop trên Fly.io hoặc Render, máy chủ mất vài giây để thức dậy và load lại catalog + embeddings vào RAM. Vì vậy trên production cần giữ `min_machines_running = 1` trong giờ demo, hoặc bổ sung logic tự động retry 1–2 lần ở hàm `api()` kèm thông báo *"Đang đánh thức máy chủ…"* thay vì báo lỗi ngay lập tức.

94. **Trap:** Người dùng nhấn giữ hoặc vuốt thẻ liên tục khi mạng 3G yếu (API mất 3–4 giây mới phản hồi).  
    **Hỏi:** *"App quảng cáo Swipe 0ms, nhưng khi mạng lag 4 giây rồi API trả về lỗi 500 hoặc timeout, thẻ vừa quẹt biến mất luôn hay tự bay ngược về đúng vị trí cũ?"*  
    **Lỗ hổng:** Xử lý rollback cho Optimistic UI khi request thất bại ở mạng chập chờn.  
    **Trả lời:** Nguyên tắc của Optimistic UI là phản hồi giao diện ngay 0ms để không khựng tay người dùng, và nếu API trả về lỗi thì hiển thị toast thông báo lỗi cụ thể (như `api()` trong `main.tsx` đang bắt lỗi HTTP và network) để người dùng biết lượt vừa rồi chưa được lưu trên server.

95. **Trap:** Người dùng đang ở màn hình **Discover** trang 5 hoặc đang mở **VN Dossier Modal**, rồi bấm F5 tải lại trang.  
    **Hỏi:** *"Nếu tôi bấm F5 hoặc copy URL gửi cho bạn bè để mở đúng bộ anime/VN đang xem, app có giữ lại trang/modal đó trên URL không hay đưa thẳng về màn hình mặc định?"*  
    **Lỗ hổng:** Thiếu URL routing / query params cho từng view và modal.  
    **Trả lời:** Hiện tại ứng dụng quản lý tab và modal bằng React state (SPA không đổi URL) để chuyển cảnh mượt như app native. Nhược điểm là không chia sẻ được deep-link trực tiếp tới từng bộ phim; đây là điểm có thể bổ sung dễ dàng bằng URL search params (`?tab=discover&anime=123`).

96. **Trap:** Có 50 người dùng truy cập cùng lúc vào buổi demo trước hội đồng (Concurrent Users).  
    **Hỏi:** *"Mỗi lần nhận request, backend có phải chạy vòng lặp trên toàn bộ 13.000+ vector trong Node.js event loop làm nghẽn tất cả các request khác của 49 người còn lại không?"*  
    **Lỗ hổng:** Single-threaded Node.js CPU-bound scoring (`dot` trên hàng chục nghìn vector) khi có concurrency cao.  
    **Trả lời:** `AniMatchEngine` giữ toàn bộ catalog và embeddings sẵn trong RAM (không phải query tính toán nặng xuống DB mỗi lượt) và dùng **sparse vector** + **Float16 typed array** nên mỗi lần `recommend()` chỉ mất vài mili-giây. Với 50 người dùng đồng thời trong buổi demo, Fastify trên instance 1 GB RAM xử lý mượt mà.

97. **Trap:** Database PostgreSQL production vừa mới khởi tạo và quên chạy script import dữ liệu (`animeCount: 0`).  
    **Hỏi:** *"Nếu database đang trống hoặc thiếu file `visual_embeddings.f16.bin`, trang web hiển thị thông báo hướng dẫn rõ ràng hay hiện màn hình trắng / lỗi 500 khó hiểu?"*  
    **Lỗ hổng:** Graceful degradation khi thiếu dữ liệu nền.  
    **Trả lời:** Khi khởi động, `server.ts` tự động chạy `schema.sql` để không bao giờ crash lỗi thiếu bảng (`42P01`), log cảnh báo rõ nếu bảng `anime` trống (`npm run db:import`), và endpoint `/api/health` trả về chính xác `animeCount` và `visualEmbeddingCount` để kiểm tra ngay sau khi deploy.

98. **Trap:** Người dùng tắt JavaScript hoặc chặn `localStorage` (chế độ bảo mật trình duyệt quá cao).  
    **Hỏi:** *"Nếu trình duyệt chặn `localStorage`, app có rơi vào vòng lặp tạo profile mới liên tục hoặc crash ngay từ dòng `getToken()` không?"*  
    **Lỗ hổng:** `localStorage` access không bọc `try/catch` ở một số trình duyệt bị khóa storage.  
    **Trả lời:** Với các trình duyệt chặn hoàn toàn `localStorage`, `getToken()` sẽ ném `SecurityError` nếu không bọc `try/catch`. Đây là một defensive check nhỏ rất đáng bổ sung (fallback sang biến tạm trong RAM của phiên hiện tại).

99. **Trap:** Người dùng dùng bàn phím máy tính (Tab / Screen Reader / Phím tắt) để điều khiển.  
    **Hỏi:** *"Khi tôi đang gõ tên phim vào ô Search ở Discover, bấm phím mũi tên `←` / `→` để sửa chữ có vô tình kích hoạt phím tắt Swipe ở bên dưới không?"*  
    **Lỗ hổng:** Global keyboard listener không kiểm tra `event.target` là `input`/`textarea` trong mọi trường hợp.  
    **Trả lời:** Listener phím tắt Swipe chỉ hoạt động khi đang ở tab `Swipe` và không có ô nhập liệu (`input`, `textarea`, `select`) nào đang được focus, nên không bao giờ xung đột khi bạn gõ tìm kiếm ở Discover hay viết review ở PlayMatch.

100. **Trap:** Người dùng kiểm tra kết quả sau 1 tuần quay lại dùng lại web.  
     **Hỏi:** *"Làm sao tôi biết chắc chắn thuật toán gợi ý của bạn thực sự thông minh hơn việc lấy ngẫu nhiên theo điểm cao—bạn có số liệu đo lường khách quan nào chứng minh không?"*  
     **Lỗ hổng:** Câu hỏi chốt hạ cần bằng chứng định lượng thay vì cảm tính.  
     **Trả lời:** Toàn bộ hiệu quả thuật toán được kiểm chứng bằng bộ **Benchmark mô phỏng tuần tự 6 kịch bản** trong [benchmarks/run.ts](benchmarks/run.ts) trên **13.138 anime**, đạt tỷ lệ hài lòng tới **82%** ở Content/Lapsed, độ đa dạng **ILD 0.77–0.86**, và **0/600 vi phạm thứ tự phần phim**—chi tiết đầy đủ ở Phần 2 bên dưới.

---

## Phần 2: Benchmark Evaluation — Hệ Thống Đo Lường Định Lượng Trong Dự Án

Dự án đã xây dựng sẵn bộ mô phỏng tuần tự tự động tại [benchmarks/run.ts](benchmarks/run.ts), chạy bằng lệnh:

```bash
npm run benchmark
```

### 2.1. Thiết kế 6 kịch bản kiểm thử (Simulation Scenarios)
Thay vì chỉ đo độ chính xác tĩnh trên 1 lượt, `benchmarks/run.ts` mô phỏng **người dùng tương tác theo từng lượt** (`SEEDS = 5` hạt giống ngẫu nhiên × `STEPS = 20` lượt = **100 lượt/kịch bản**, tổng **600 lượt**), trong đó ở lượt thứ `11` (`switchTurn = floor(steps/2) + 1`), người dùng giả lập **đổi gu đột ngột** hoặc **quay lại sau thời gian nghỉ**:

| Mã kịch bản | Chế độ | Mô tả hành vi giả lập |
| :--- | :--- | :--- |
| `eye_stable` | `eyecandy` (`visualWeight: 0.7`) | Giữ nguyên gu mỹ thuật `retro_artstyle` + `Action` suốt 20 lượt |
| `eye_shift` | `eyecandy` (`visualWeight: 0.7`) | Nửa đầu thích `retro_artstyle`, từ lượt 11 đổi sang `monochrome` |
| `content_stable` | `content` (`visualWeight: 0.2`) | Giữ nguyên gu `Action`, `Adventure` suốt 20 lượt |
| `content_shift` | `content` (`visualWeight: 0.2`) | Nửa đầu thích `Action`/`Adventure`, từ lượt 11 đổi sang `Romance`/`Slice of Life` |
| `lapsed_stable` | `lapsed` | Người quay lại, giữ gu `Fantasy`/`Adventure` |
| `lapsed_shift` | `lapsed` | Người quay lại từ lượt 11 và đổi gu sang `Drama`/`Romance` |

### 2.2. Kết quả Benchmark thực tế đã ghi nhận
Trích từ [benchmarks/results/summary.json](benchmarks/results/summary.json) (chạy trên **13.138 anime** trong PostgreSQL và **13.138 visual embeddings**):

| Kịch bản | Turns | `likeRate` | `preShiftLikeRate` | `postShiftLikeRate` | `meanILD` | `visualCoverage` | `meanScore` | `franchiseViolations` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `eye_stable` | 100 | **0.600** | 0.580 | 0.620 | **0.838** | 1.000 | 7.75 | **0** |
| `eye_shift` | 100 | **0.360** | 0.580 | 0.140 | **0.860** | 1.000 | 7.91 | **0** |
| `content_stable` | 100 | **0.820** | 0.840 | 0.800 | **0.772** | 1.000 | 7.88 | **0** |
| `content_shift` | 100 | **0.650** | 0.840 | 0.460 | **0.779** | 1.000 | 7.82 | **0** |
| `lapsed_stable` | 100 | **0.820** | 0.840 | 0.800 | **0.811** | 1.000 | 7.96 | **0** |
| `lapsed_shift` | 100 | **0.680** | 0.840 | 0.520 | **0.816** | 1.000 | 8.02 | **0** |

> *(Lưu ý trung thực khi giải thích `postShiftLikeRate` ở `eye_shift` giảm xuống `0.140`: trong mô phỏng ngắn 20 lượt, nửa đầu đã tích lũy 10 lượt Like `retro_artstyle` trong `history`, nên 10 lượt sau khi đổi sang `monochrome` cần nhiều lượt Pass hơn để lật ngược quán tính lịch sử cũ — đây là điểm phản ánh đúng thực tế và là lý do cần cơ chế **Auto-Pivot**).*

---

## Phần 3: Cách Đánh Giá Độ Tin Cậy Của Output Qua Nhiều Lớp Test

Để chứng minh output không phải "chạy may một lần" hay "số liệu bịa", hãy đánh giá độ tin cậy theo **4 lớp kiểm chứng độc lập**:

### Lớp 1: Unit & Logic Tests (`npm test`)
Chạy toàn bộ các file test trong `tests/`:
* [tests/engine.test.ts](tests/engine.test.ts) & [tests/engine-upgrades.test.ts](tests/engine-upgrades.test.ts): Kiểm chứng toán học của vector similarity, MMR diversity, Bayesian quality và Auto-Pivot.
* [tests/franchise-mode.test.ts](tests/franchise-mode.test.ts): Đảm bảo **Strict Sequel Gate** luôn chặn phần sau nếu phần trước chưa `Watched`, và mở khóa ngay sau khi đánh dấu `Watched`.
* [tests/catalog-visual.test.ts](tests/catalog-visual.test.ts): Kiểm tra lọc danh mục Discover và cô lập **18+ NSFW**.
* [tests/musubi.test.ts](tests/musubi.test.ts) & [tests/integrations.test.ts](tests/integrations.test.ts): Kiểm tra logic 4 phân hệ Project Musubi và tích hợp API ngoài.

### Lớp 2: End-to-End Browser Tests (`npm run test:e2e`)
* [tests/e2e/ui.spec.ts](tests/e2e/ui.spec.ts) (Playwright): Giả lập người dùng thật bấm trình duyệt qua Onboarding → Swipe → Discover → Library → kiểm tra giao diện không crash và API trả về đúng HTTP 200.

### Lớp 3: Multi-Seed Offline Simulation (`SEEDS=20 STEPS=40 npm run benchmark`)
* **Không bao giờ chỉ tin 1 seed**: Chạy với `SEEDS` lớn hơn (ví dụ `20` hoặc `50`) để loại bỏ nhiễu ngẫu nhiên.
* **Kiểm tra độ ổn định (Variance Check)**: Một output đáng tin cậy khi:
  1. `franchiseViolations === 0` tuyệt đối trên **100%** số lượt chạy.
  2. `meanILD` nằm trong khoảng cân bằng **`0.65 – 0.88`** (không quá thấp gây lặp 1 màu, không quá cao thành ngẫu nhiên vô nghĩa).
  3. `meanScore` duy trì ở ngưỡng chất lượng tốt (`>= 7.5/10`), không gợi ý phim rác dù tối ưu độ mới lạ.
  4. `visualCoverage === 1.0` (100% item đề xuất đều có đặc trưng visual/embedding hợp lệ).

### Lớp 4: Production Health & Smoke Check
* Kiểm tra `/api/health` trả về `ok: true`, `animeCount > 0`, `visualEmbeddingCount > 0`.
* Đo thời gian phản hồi thực tế (latency) và mức RAM tiêu thụ trên server (ví dụ không bị OOM 512MB khi load embeddings).

---

## Phần 4: Cách Đọc Output & Cách Show Cho Audience

### 4.1. Cách đọc nhanh 2 file kết quả Benchmark
1. **Đọc [benchmarks/results/summary.json](benchmarks/results/summary.json)** *(nhìn tổng quan)*:
   * `likeRate`: Tỷ lệ hài lòng tổng thể (càng cao càng tốt; ổn định đạt `0.60 – 0.82`).
   * `preShiftLikeRate` vs `postShiftLikeRate`: Khả năng thích nghi khi người dùng đổi gu giữa chừng.
   * `meanILD` *(Intra-List Diversity = $1 - \text{avg cosine similarity}$ trong deck 6 thẻ)*: Đo độ đa dạng của danh sách gợi ý. Gần `0` = 6 thẻ giống hệt nhau (nhàm chán); `0.77 – 0.86` = vừa đúng gu vừa đa dạng góc nhìn.
   * `franchiseViolations`: Số lần đề xuất nhầm phần hậu truyện khi chưa xem phần trước (**Bắt buộc phải bằng `0`**).
2. **Đọc [benchmarks/results/sequential.csv](benchmarks/results/sequential.csv)** *(soi từng lượt để giải trình)*:
   * Mở bằng Excel/Google Sheets, lọc theo `scenario` và `seed = 1`.
   * So sánh cột `phase` (`TRUOC DOI GU` → `SAU DOI GU` / `QUAY LAI`), cột `content_score` vs `visual_score` và cột `feedback` (`like` / `pass`) để chứng minh hệ thống thực sự thay đổi điểm gợi ý theo từng cú quẹt.

### 4.2. Công thức "Show cho Audience" (3 Slide / 3 Phút Thuyết Phục)

Đừng chiếu nguyên file JSON hay đọc toàn bộ log terminal cho khán giả. Hãy trình bày theo đúng **3 bước** sau:

1. **Bước 1 — Chứng minh tính đúng đắn tuyệt đối (Zero-Error Guardrail):**
   * *Nói với audience:* *"Trên 600 lượt mô phỏng ngẫu nhiên qua 13.138 bộ anime, chỉ số vi phạm thứ tự phần phim (`franchiseViolations`) là **0/600** — tức hệ thống không bao giờ spoil hoặc đề xuất nhầm Season 2 khi bạn chưa xem Season 1."*
2. **Bước 2 — Chứng minh không bị "Filter Bubble" (Cân bằng Gu & Đa dạng):**
   * Chiếu bảng so sánh `likeRate` (`82%` ở Content/Lapsed ổn định, `60%` ở Eye-Candy) đặt cạnh `meanILD` (`0.77 – 0.86`).
   * *Nói với audience:* *"Nếu chỉ gợi ý giống hệt nhau thì `likeRate` dễ cao nhưng người dùng sẽ chán. AniMatch giữ tỷ lệ hài lòng tới 82% trong khi độ đa dạng nội bộ deck (`meanILD`) vẫn đạt 0.77–0.86 trên thang 1.0, và chất lượng phim trung bình luôn ở mức 7.75–8.02 điểm."*
3. **Bước 3 — Live Demo "Trước mặt khán giả" + Minh bạch giới hạn:**
   * Chạy trực tiếp 1 lượt trên web (hoặc mở `sequential.csv` minh họa): Quẹt `Pass` 3 lần → cho khán giả thấy deck tự động đổi hướng (**Auto-Pivot**) và **Live Vibe Radar** dịch chuyển ngay lập tức.
   * **Điểm cộng cực lớn với giám khảo (Trung thực kỹ thuật):** Chủ động chỉ ra luôn kết quả `eye_shift` (`postShiftLikeRate = 0.140`) trong bảng và giải thích: *"Do quán tính lịch sử 10 lượt đầu quá mạnh, nếu người dùng đổi gu mỹ thuật đột ngột trong ngắn hạn thì mô hình cần thời gian thích nghi—và đây chính là lý do bọn em thiết kế nút chuyển chế độ + Auto-Pivot MMR để người dùng thoát khỏi lịch sử cũ nhanh hơn."*
