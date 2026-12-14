# Kế hoạch – Top 10 Articles được yêu thích (`top-favorited-articles`)

Tham chiếu: [SRS](../srs/top-favorited-articles.md), [Giải pháp](../solution/top-favorited-articles.md), BRD-2. Dữ liệu máy đọc: `.hub/out/planning/tasks.json`, `.hub/out/planning/testcases.json`, `.hub/out/planning/assumptions.json`.

## 1. Danh sách task (thứ tự làm và commit)

```
T1 (BE) ──► T2 (FE dữ liệu) ──► T3 (FE UI + E2E)
```

| Task | Repo | Nội dung | Phụ thuộc | File dự kiến | Dòng (ước tính) |
| --- | --- | --- | --- | --- | --- |
| T1 | be | `getTopArticles(id?)` trong service (where tác giả demo/người dùng + `favoritedBy some`, orderBy `_count favoritedBy desc, createdAt desc, id desc`, `take 10`, `articleMapper`); route `GET /articles/top` với `auth.optional` khai báo trước `/articles/:slug`; unit test với prismaMock | – | `src/app/routes/article/article.service.ts`, `src/app/routes/article/article.controller.ts`, `src/tests/services/article.service.test.ts` | ~150 |
| T2 | fe | `agent.Articles.top()` có chuẩn hoá lỗi mạng (A-9); hằng `TOP_ARTICLES_LOADED`; reducer `home` lưu `topArticles`/`topArticlesError`; unit test reducer và chuẩn hoá lỗi | T1 | `src/agent.js`, `src/constants/actionTypes.js`, `src/reducers/home.js`, `src/reducers/home.test.js` (mới), `src/agent.test.js` (mới) | ~120 |
| T3 | fe | Component `TopArticles` (loading/rỗng/lỗi/danh sách, link, tim + số, ellipsis + tooltip); `Home` dispatch `TOP_ARTICLES_LOADED` riêng (không trong `Promise.all`), render dưới Popular Tags; test component; chạy E2E thủ công | T2 | `src/components/Home/TopArticles.js` (mới), `src/components/Home/TopArticles.test.js` (mới), `src/components/Home/index.js` | ~220 |

Đường dẫn file của T1 tính từ `node-express-realworld-example-app/`; của T2, T3 tính từ `react-redux-realworld-example-app/`. Không sửa `schema.prisma`, `buildFindAllQuery`/`getArticles`, `middleware.js`.

### Điểm cần lưu ý khi review

- T1: route `/articles/top` phải đứng **trước** `/articles/:slug` (nếu không sẽ 404). Không đọc `limit`/`offset`.
- T2: rejection của `Articles.top` luôn có `response.body`, nếu không `promiseMiddleware` ném TypeError và section kẹt ở trạng thái tải.
- T3: lời gọi top tách khỏi `HOME_PAGE_LOADED` (NFR-2); component không có avatar, không có nút favorite.

## 2. Truy vết AC → task → testcase

| AC | Ưu tiên | Task | Testcase |
| --- | --- | --- | --- |
| AC-1 | Must | T3 | TC-17 |
| AC-2 | Must | T1 | TC-1, TC-7 |
| AC-3 | Must | T1 | TC-1, TC-7 |
| AC-4 | Must | T1 | TC-1, TC-3, TC-7 |
| AC-5 | Must | T3 | TC-16, TC-23 |
| AC-6 | Must | T3 | TC-16, TC-23 |
| AC-7 | Must | T3 | TC-18 |
| AC-8 | Must | T3 | TC-13, TC-19 |
| AC-9 | Must | T3 | TC-14 |
| AC-10 | Must | T2, T3 | TC-11, TC-12, TC-15, TC-20 |
| AC-11 | Should | T2, T3 | TC-11, TC-21 |
| AC-12 | Must | T2, T3 | TC-9, TC-11, TC-22 |
| AC-13 | Must | T1 | TC-3, TC-4 |
| AC-14 | Must | T1 | TC-2, TC-5 |
| AC-15 | Must | T1 | TC-1, TC-2, TC-6 |
| AC-16 | Must | T1 | TC-8 |
| AC-17 | Must | T1 | TC-9, TC-22 |
| AC-18 | Must | T3 | TC-19 |
| AC-19 | Should | T1 | TC-10 |
| AC-20 | Should | T3 | TC-24 |
| AC-21 | Should | T1, T2, T3 | TC-1, TC-2, TC-3, TC-11, TC-13..TC-16, TC-25 |
| AC-22 | Should | T3 | TC-16, TC-24 |
| AC-23 | Must | T1 | TC-1, TC-7 |

Mọi AC (kể cả Should) đều có ít nhất một testcase.

## 3. Testcase (25)

| ID | Mức | Tự động | Nội dung | Task |
| --- | --- | --- | --- | --- |
| TC-1 | unit | có | getTopArticles (khách): where/orderBy/take đúng | T1 |
| TC-2 | unit | có | getTopArticles (có user): thêm điều kiện id, `favorited` đúng | T1 |
| TC-3 | unit | có | Định dạng phản hồi, `articlesCount`, danh sách rỗng | T1 |
| TC-4 | integration | không | `GET /api/articles/top?limit=50&offset=5` không token → 200, ≤10 bài | T1 |
| TC-5 | integration | không | `favorited` theo token / không token | T1 |
| TC-6 | integration | không | Bài của user không demo chỉ thấy khi user đó đăng nhập | T1 |
| TC-7 | integration | không | 15 bài → 10 bài giảm dần, tie-break createdAt, chỉ bài có favorite, kết quả xác định | T1 |
| TC-8 | integration | không | Hồi quy API cũ, không migration | T1 |
| TC-9 | integration | không | Xoá bài / favorite mới phản ánh ngay | T1 |
| TC-10 | performance | không | 100 yêu cầu tuần tự, p95 < 500 ms | T1 |
| TC-11 | unit | có | Reducer `home`: TOP_ARTICLES_LOADED thành công/lỗi, ổn định khi lọc tag/đổi tab/trang, reset khi unload | T2 |
| TC-12 | unit | có | Chuẩn hoá lỗi mạng của `Articles.top` | T2 |
| TC-13 | unit | có | TopArticles: "Loading articles..." | T3 |
| TC-14 | unit | có | TopArticles: "No favorited articles yet." | T3 |
| TC-15 | unit | có | TopArticles: "Could not load top articles." | T3 |
| TC-16 | unit | có | TopArticles: thứ hạng, link `/article/:slug`, `/@username`, tim + số, tooltip/ellipsis, không avatar/nút | T3 |
| TC-17 | e2e | không | Khách thấy section dưới Popular Tags | T3 |
| TC-18 | e2e | không | Người dùng đăng nhập (Your Feed) vẫn thấy section | T3 |
| TC-19 | e2e | không | Top chậm 3 s không chặn feed/tag; gửi song song | T3 |
| TC-20 | e2e | không | Top lỗi 500 / mất mạng: thông báo lỗi, phần còn lại bình thường | T3 |
| TC-21 | e2e | không | Lọc tag / đổi tab / phân trang không gọi lại top | T3 |
| TC-22 | e2e | không | Tải lại / quay lại Home phản ánh favorite mới, bài đã xoá biến mất | T3 |
| TC-23 | e2e | không | Nội dung mục và điều hướng link | T3 |
| TC-24 | e2e | không | Viewport 375 px, tiêu đề dài | T3 |
| TC-25 | unit | có | Chạy toàn bộ test BE (`nx test`) và FE (`npm test`) | T3 |

Chi tiết bước và kết quả mong đợi: `.hub/out/planning/testcases.json`.

## 4. Ước tính token

| Task | Input | Output |
| --- | --- | --- |
| T1 | 400 000 | 30 000 |
| T2 | 300 000 | 22 000 |
| T3 | 550 000 | 43 000 |
| **Tổng** | **1 250 000** | **95 000** |

Ước tính gồm đọc mã, viết code, chạy test, sửa lỗi và review; sai số khoảng ±30%. T3 lớn nhất vì repo FE chưa có file test nào (lần đầu chạy jest/jsdom của react-scripts 1.1.1) và có nhiều bước E2E.

## 5. Giả định lập kế hoạch

- PA-1: 3 task nối tiếp, mỗi task một repo.
- PA-2: testcase API thật và E2E chạy thủ công (không thêm supertest hay framework E2E).
- PA-3: tách hàm chuẩn hoá lỗi trong `agent.js` để unit test.
- PA-4: mô phỏng lỗi/chậm bằng DevTools; thay đổi tạm ở BE không commit.
- PA-5: sai số ước tính ±30%.

## 6. Rủi ro khi thực hiện

| Rủi ro | Giảm thiểu |
| --- | --- |
| Jest của react-scripts 1.1.1 (jsdom cũ) gặp lỗi khi render component với `MemoryRouter` | Dùng `react-dom` render vào `document.createElement('div')`; nếu cần, hạ mức test xuống render component thuần không Router bằng cách mock `Link`. |
| Dữ liệu seed ít bài có favorite nên khó kiểm TC-7 | Tạo thêm favorite thủ công bằng nhiều tài khoản trước khi kiểm thử. |
| Route khai báo sai thứ tự | TC-4 kiểm tra 200 thay vì 404. |
