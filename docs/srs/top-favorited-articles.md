# SRS – Top 10 Articles được yêu thích trên Home page

- Tính năng: `top-favorited-articles`
- Nguồn: BRD-2 "Top 10 Articles được yêu thích trên Home page" (v1.0 – bản nháp)
- Bản máy đọc: `.hub/out/solution/srs.json`; giả định: `.hub/out/solution/assumptions.json`
- Giải pháp kỹ thuật: [docs/solution/top-favorited-articles.md](../solution/top-favorited-articles.md)

## 1. Tóm tắt

Thêm section "Top Articles" vào sidebar Home page (FE react-redux), ngay dưới Popular Tags, hiển thị tối đa 10 bài có số lượt favorite cao nhất (giảm dần; bằng nhau thì bài mới hơn trước). Mỗi mục có thứ hạng, tiêu đề (link `/article/:slug`), tác giả (link `/@username`) và số favorite. BE (node-express + Prisma) cung cấp endpoint mới `GET /api/articles/top` (`auth.optional`, định dạng `articleMapper`), chỉ xét bài có ít nhất 1 favorite trong tập bài của tác giả demo cộng bài của người dùng đang đăng nhập; không đổi hành vi `GET /api/articles` hiện có. Section có trạng thái đang tải, rỗng, lỗi và tải độc lập với feed và tag.

## 2. Yêu cầu chức năng

| Mã | Ưu tiên | Yêu cầu | BRD |
| --- | --- | --- | --- |
| FR-1 | Must | BE cung cấp `GET /api/articles/top` (xác thực tuỳ chọn), trả 200 với `{ "articles": [...], "articlesCount": n }`; tối đa 10 bài theo định dạng `articleMapper` (slug, title, description, body, tagList, createdAt, updatedAt, favorited, favoritesCount, author); `articlesCount` = số phần tử trả về. Không phân trang; `limit`/`offset` bị bỏ qua. | 3, 4, 5, 7 |
| FR-2 | Must | Sắp theo `favoritesCount` giảm dần, không giới hạn thời gian; bằng nhau thì `createdAt` lớn hơn trước (cuối cùng `id` giảm dần). Không cá nhân hoá thứ hạng: cùng tập bài thì cùng thứ tự. | 5, 6 |
| FR-3 | Must | Chỉ đưa bài có ít nhất 1 favorite; ít hơn 10 bài thì trả đúng số đang có (có thể 0). | 6 |
| FR-4 | Must | Tập bài xét giống Global Feed: bài của tác giả `demo = true`, cộng bài của chính người dùng đang đăng nhập. Khách chỉ thấy bài của tác giả demo. | 4, 6 |
| FR-5 | Must | Tính trực tiếp từ DB mỗi yêu cầu (không cache): bài đã xoá không xuất hiện, số favorite mới được phản ánh ở lần gọi kế tiếp. | 6 |
| FR-6 | Must | Home page hiển thị section "Top Articles" trong sidebar, ngay dưới Popular Tags, cho cả khách và người dùng đã đăng nhập (kể cả tab Your Feed mặc định). | 3, 5 |
| FR-7 | Must | Mỗi mục theo thứ tự API: thứ hạng (1–10), tiêu đề link `/article/:slug`, tên tác giả link `/@username`, icon tim + số favorite. Không avatar, không nút favorite. | 3, 5 |
| FR-8 | Must | Chưa có dữ liệu: hiển thị "Loading articles..." (cùng kiểu "Loading Tags..."). | 3, 5 |
| FR-9 | Must | Danh sách rỗng: hiển thị "No favorited articles yet.". | 3, 5 |
| FR-10 | Must | Lỗi tải (HTTP hoặc mạng): hiển thị "Could not load top articles.", thoát trạng thái loading; feed, Popular Tags và phần còn lại của Home vẫn hoạt động. | 3, 5 |
| FR-11 | Should | Click tag, đổi tab feed hoặc phân trang feed không gọi lại API top, không đổi nội dung section. | 5 |
| FR-12 | Must | Gọi API top mỗi lần Home được mount (tải lại/quay lại), xoá dữ liệu khi rời Home; không cập nhật real-time. | 6 |

## 3. Yêu cầu phi chức năng

| Mã | Ưu tiên | Yêu cầu | BRD |
| --- | --- | --- | --- |
| NFR-1 | Should | `GET /api/articles/top` p95 < 500 ms với dữ liệu seed; sắp xếp và `take: 10` thực hiện ở DB (orderBy `_count` của `favoritedBy`). | 7, 9 |
| NFR-2 | Must | Yêu cầu top gửi song song, tách biệt với feed và tag (action Redux riêng, không nằm trong `Promise.all` của `HOME_PAGE_LOADED`); không chặn Global Feed / Popular Tags. | 7 |
| NFR-3 | Must | Dùng `auth.optional` như `GET /api/articles`: không token vẫn 200; có token hợp lệ thì dùng id người dùng cho FR-4 và cho `favorited` / `author.following`. | 7 |
| NFR-4 | Must | Không phá vỡ API cũ (`/api/articles`, `/api/articles/feed`, `/api/articles/:slug` giữ nguyên); không đổi schema Prisma; dùng `articleMapper` hiện có. | 7, 9 |
| NFR-5 | Should | Dưới 768 px section theo layout Bootstrap của sidebar, không tràn ngang. | 7 |
| NFR-6 | Should | Unit test BE cho `getTopArticles` (prismaMock) và FE cho component `TopArticles` (loading, rỗng, lỗi, danh sách, link). | 7 |
| NFR-7 | Should | Style đồng bộ sidebar hiện có; tiêu đề dài cắt một dòng bằng "…", tooltip hiển thị tiêu đề đầy đủ. | 5 |

## 4. Tiêu chí chấp nhận

| Mã | Yêu cầu | Ưu tiên | Given | When | Then | BRD |
| --- | --- | --- | --- | --- | --- | --- |
| AC-1 | FR-6 | Must | Khách chưa đăng nhập | Mở `http://localhost:4100/` | Thấy section "Top Articles" ngay dưới Popular Tags | 5, 8 |
| AC-2 | FR-2 | Must | Có 15 bài (trong tập xét) có favorite với số khác nhau | Mở Home page / gọi API top | Đúng 10 bài có favoritesCount cao nhất, giảm dần | 5, 6, 8 |
| AC-3 | FR-2 | Must | Hai bài cùng 5 favorite, B tạo sau A | Danh sách hiển thị | B đứng trước A | 6, 8 |
| AC-4 | FR-3 | Must | Chỉ 3 bài có favorite | Mở Home page | Đúng 3 bài, không bài 0 favorite | 6, 8 |
| AC-5 | FR-7 | Must | Section đã tải | Xem từng mục | Có thứ hạng 1..n, tiêu đề, tác giả, tim + số khớp trang chi tiết; không avatar, không nút favorite | 5, 8 |
| AC-6 | FR-7 | Must | Section đã tải | Click tiêu đề mục 1, rồi click tên tác giả | Tới `/article/:slug` của bài, tới `/@username` của tác giả | 5, 8 |
| AC-7 | FR-6 | Must | Đã đăng nhập (tab Your Feed mặc định) | Mở Home page | Section vẫn hiển thị như với khách | 5, 8 |
| AC-8 | FR-8 | Must | API top chưa trả về | Home đang hiển thị | "Loading articles..." | 5, 8 |
| AC-9 | FR-9 | Must | API trả articles rỗng | Mở Home page | "No favorited articles yet." | 5, 8 |
| AC-10 | FR-10 | Must | API top lỗi 500 hoặc mất kết nối | Mở Home page | "Could not load top articles.", hết loading; Global Feed và Popular Tags bình thường | 5, 8 |
| AC-11 | FR-11 | Should | Section đã tải | Click tag / đổi tab feed / chuyển trang feed | Top Articles không đổi, không gọi lại `/api/articles/top` | 5, 8 |
| AC-12 | FR-12 | Must | Người dùng favorite một bài để nó vào top 10 | Tải lại / quay lại Home | Thứ hạng và số favorite phản ánh số mới | 6, 8 |
| AC-13 | FR-1 | Must | BE chạy với dữ liệu seed | `GET /api/articles/top` không token (kể cả `?limit=50&offset=5`) | 200; `articles` ≤ 10 phần tử đủ trường articleMapper; `articlesCount` = số phần tử; limit/offset bị bỏ qua | 3, 7 |
| AC-14 | NFR-3 | Must | Người dùng đã favorite một bài trong top | Gọi API có token và không token | Cả hai 200; có token: bài đó `favorited = true`; không token: mọi `favorited = false` | 7 |
| AC-15 | FR-4 | Must | Người dùng U (demo = false) có bài X đủ vào top | Khách gọi API; U đăng nhập gọi lại | Khách không thấy X; U thấy X đúng thứ hạng | 4, 6 |
| AC-16 | NFR-4 | Must | Tính năng đã triển khai | Gọi `/api/articles`, `/api/articles/feed`, `/api/articles/:slug` | Giống trước; `/api/articles` vẫn sắp createdAt giảm dần; không có migration mới | 7, 9 |
| AC-17 | FR-5 | Must | Bài Y đang trong top | Tác giả xoá Y, tải lại Home | Y không còn trong section | 6 |
| AC-18 | NFR-2 | Must | API top bị làm chậm 3 giây | Mở Home page | Feed và Popular Tags hiển thị ngay, section vẫn "Loading articles..."; `/articles/top` gửi cùng lúc với `/tags`, `/articles` | 7 |
| AC-19 | NFR-1 | Should | BE với dữ liệu seed | 100 yêu cầu tuần tự tới API top | p95 < 500 ms | 7 |
| AC-20 | NFR-5 | Should | Viewport 375 px | Mở Home có tiêu đề dài | Theo layout sidebar, không cuộn ngang | 7 |
| AC-21 | NFR-6 | Should | Mã sau triển khai | Chạy test BE (`nx test`) và FE (`npm test`) | Có test getTopArticles (where, orderBy, take 10, map) và TopArticles (loading, rỗng, lỗi, danh sách, link); đều pass | 7 |
| AC-22 | NFR-7 | Should | Bài có tiêu đề dài hơn sidebar | Section hiển thị | Cắt một dòng với "…", hover thấy đầy đủ; style đồng bộ Popular Tags | 5 |
| AC-23 | FR-2 | Must | Hai khách khác nhau, cùng tập bài | Cùng gọi API top khi dữ liệu không đổi | Cùng danh sách, cùng thứ tự | 6 |

## 5. Ngoài phạm vi

- Xếp hạng theo khoảng thời gian (top tuần, top tháng).
- Trang "Xem tất cả" hoặc phân trang cho Top Articles.
- Nút favorite/unfavorite trong section.
- Thay đổi Global Feed, Your Feed, bộ lọc tag và các trang khác.
- Cá nhân hoá danh sách theo người dùng.
- Ảnh đại diện tác giả (Q3).
- Analytics đo click (Q4).
- Cập nhật real-time; cập nhật section ngay khi người dùng favorite bài trong feed trên cùng trang.
- Thay đổi schema Prisma, thêm index hoặc cache.
- Thêm tham số sắp xếp vào `GET /api/articles`.

## 6. Giả định (tóm tắt)

| Mã | Chủ đề | Giả định | Liên quan |
| --- | --- | --- | --- |
| A-1 | Q1 | Giữ RULE-04 (demo + chính người dùng) | FR-4, AC-15 |
| A-2 | Q2 | Endpoint mới `GET /api/articles/top`, khai báo trước `/articles/:slug`; slug thật luôn có hậu tố `-<authorId>` nên không xung đột | FR-1, NFR-4, AC-13, AC-16 |
| A-3 | Q3 | Không hiển thị avatar | FR-7, AC-5 |
| A-4 | Q4 | Không làm analytics | FR-6 |
| A-5 | Số lượng | Cố định 10, bỏ qua limit/offset | FR-1, AC-13 |
| A-6 | Định dạng | `{ articles, articlesCount }`, articlesCount = số phần tử | FR-1, NFR-4 |
| A-7 | Tie-break | Thêm `id desc` sau `createdAt desc` | FR-2, AC-23 |
| A-8 | Lỗi | Câu "Could not load top articles." | FR-10, AC-10 |
| A-9 | Lỗi mạng FE | Chuẩn hoá rejection của `agent.Articles.top()` để có `response.body` | FR-10, AC-10 |
| A-10 | Cập nhật | Section không tự cập nhật khi favorite trong feed cùng trang | FR-12, FR-11, AC-12 |
| A-11 | Hiển thị | Thứ hạng theo vị trí mảng; icon `ion-heart` + số | FR-7, AC-5 |
| A-12 | Test | prismaMock ở BE; react-dom + MemoryRouter ở FE, không thêm thư viện | NFR-6, AC-21 |
| A-13 | Hiệu năng | Không thêm index/cache | NFR-1, FR-5, AC-19 |
