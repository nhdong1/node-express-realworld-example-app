# Giải pháp – Top 10 Articles được yêu thích (`top-favorited-articles`)

Tham chiếu: [SRS](../srs/top-favorited-articles.md), BRD-2. Tài liệu này mô tả thiết kế; chưa có mã nào bị thay đổi ở giai đoạn này.

## 1. Hiện trạng liên quan (đã đọc mã)

| Repo | File | Ghi chú |
| --- | --- | --- |
| BE | `src/app/routes/article/article.controller.ts` | Router Express; thứ tự route: `GET /articles`, `GET /articles/feed`, `POST /articles`, `GET /articles/:slug`, ... `/articles/feed` được khai báo trước `/articles/:slug` nên không bị nuốt. |
| BE | `src/app/routes/article/article.service.ts` | `buildFindAllQuery` dựng điều kiện tác giả `OR [demo = true, id = currentUser]`; `getArticles` luôn `orderBy createdAt desc`; mọi truy vấn bài dùng cùng `include` (tagList, author+followedBy, favoritedBy, `_count.favoritedBy`). |
| BE | `src/app/routes/article/article.mapper.ts` | `favoritesCount = favoritedBy.length`, `favorited` theo id người dùng, `author` qua `authorMapper`. |
| BE | `src/app/routes/tag/tag.service.ts` | Mẫu sẵn có: `orderBy: { articles: { _count: 'desc' } }, take: 10` với điều kiện tác giả demo/người dùng. |
| BE | `src/prisma/schema.prisma` | `Article.favoritedBy User[] @relation("UserFavorites")`, `User.demo Boolean`; xoá Article cascade. Prisma 4.16 (hỗ trợ orderBy theo `_count` quan hệ). |
| BE | `src/tests/prisma-mock.ts`, `src/tests/services/*.test.ts` | Jest + jest-mock-extended, mock prisma client. |
| FE | `src/components/Home/index.js` | `componentWillMount` dispatch `HOME_PAGE_LOADED` với `Promise.all([Tags.getAll(), articlesPromise()])`; sidebar chỉ có `<p>Popular Tags</p><Tags/>`. |
| FE | `src/components/Home/Tags.js` | Hiển thị "Loading Tags..." khi `tags` chưa có. |
| FE | `src/agent.js` | `API_ROOT = http://localhost:3000/api`, `requests.get` gắn token nếu có. |
| FE | `src/middleware.js` | `promiseMiddleware` resolve payload rồi dispatch lại action; khi lỗi đặt `action.error = true` và `action.payload = error.response.body` (sẽ ném lỗi nếu không có `response`, ví dụ mất mạng). |
| FE | `src/reducers/home.js`, `src/reducers/articleList.js` | `home` giữ `tags`, reset khi `HOME_PAGE_UNLOADED`; `articleList` xử lý `APPLY_TAG_FILTER`, `CHANGE_TAB`, `SET_PAGE` (không đụng tới `home`). |

## 2. Quyết định chính

- **Endpoint mới `GET /api/articles/top`** (giả định A-2) thay vì thêm `sort=favorites` vào `GET /api/articles`: không đổi hành vi API cũ (NFR-4), cố định `take: 10` và lọc `favoritedBy some` mà không làm phức tạp `buildFindAllQuery`. Slug thật luôn là `slugify(title)-<authorId>` nên không thể bằng `top`.
- **Tập bài xét giữ RULE-04** (A-1): tái dùng điều kiện tác giả của Global Feed.
- **FE tải top bằng action riêng** (NFR-2): không gộp vào `Promise.all` của `HOME_PAGE_LOADED`, để lỗi/chậm của top không ảnh hưởng feed và tag (BR-08).

## 3. Thay đổi BE (node-express-realworld-example-app)

### 3.1 Service – `article.service.ts`

Thêm hàm `getTopArticles(id?: number)`:

```ts
export const getTopArticles = async (id?: number) => {
  const authorOr: any[] = [{ demo: { equals: true } }];
  if (id) authorOr.push({ id: { equals: id } });

  const articles = await prisma.article.findMany({
    where: {
      author: { OR: authorOr },          // FR-4 (RULE-04)
      favoritedBy: { some: {} },         // FR-3 (RULE-03)
    },
    orderBy: [
      { favoritedBy: { _count: 'desc' } }, // FR-2 (RULE-01)
      { createdAt: 'desc' },               // FR-2 (RULE-02)
      { id: 'desc' },                      // A-7
    ],
    take: 10,                               // FR-1, NFR-1
    include: { /* giống getArticles: tagList, author(+followedBy), favoritedBy, _count */ },
  });

  return {
    articles: articles.map((a: any) => articleMapper(a, id)), // NFR-4
    articlesCount: articles.length,                            // A-6
  };
};
```

Có thể tách `include` dùng chung thành hằng số nội bộ, nhưng không bắt buộc; không sửa `getArticles`/`buildFindAllQuery`.

### 3.2 Controller – `article.controller.ts`

Thêm route **trước** `router.get('/articles/:slug', ...)` (đặt ngay sau `/articles/feed`):

```ts
/**
 * Get top 10 most favorited articles
 * @auth optional
 * @route {GET} /articles/top
 * @returns articles, articlesCount
 */
router.get('/articles/top', auth.optional, async (req, res, next) => {
  try {
    res.json(await getTopArticles(req.auth?.user?.id));
  } catch (error) {
    next(error);
  }
});
```

### 3.3 API

| Thuộc tính | Giá trị |
| --- | --- |
| Method / path | `GET /api/articles/top` |
| Auth | `auth.optional` (header `Authorization: Token <jwt>` tuỳ chọn) |
| Query | Không có; `limit`/`offset` bị bỏ qua (A-5) |
| 200 | `{ "articles": Article[], "articlesCount": number }`, tối đa 10 phần tử, `Article` theo `articleMapper` |
| Lỗi | Lỗi DB đi qua error handler hiện có (`next(error)`) → 500 |

Ví dụ:

```json
{
  "articles": [
    {
      "slug": "how-to-train-your-dragon-1",
      "title": "How to train your dragon",
      "description": "...",
      "body": "...",
      "tagList": ["dragons"],
      "createdAt": "2026-12-01T10:00:00.000Z",
      "updatedAt": "2026-12-01T10:00:00.000Z",
      "favorited": false,
      "favoritesCount": 12,
      "author": { "username": "jake", "bio": null, "image": "https://...", "following": false }
    }
  ],
  "articlesCount": 1
}
```

### 3.4 Dữ liệu

- Không đổi schema Prisma, không migration (NFR-4). Dùng bảng quan hệ ẩn `_UserFavorites`.
- Xoá bài cascade sẵn có ⇒ bài bị xoá tự biến mất ở lần gọi sau (FR-5).
- Không cache (FR-5, RULE-07).

### 3.5 Test BE

`src/tests/services/article.service.test.ts` (hoặc file mới cùng thư mục): mock `prismaMock.article.findMany`, kiểm tra:
- tham số gọi có `where.favoritedBy.some`, `where.author.OR` gồm `demo` (và `id` khi có user), `orderBy` đúng thứ tự 3 khoá, `take: 10`;
- kết quả map đúng định dạng, `articlesCount` = số phần tử, `favorited` theo user.

## 4. Thay đổi FE (react-redux-realworld-example-app)

| File | Thay đổi |
| --- | --- |
| `src/agent.js` | Thêm `Articles.top: () => requests.get('/articles/top')`, có `.catch` chuẩn hoá lỗi để rejection luôn có `response.body` (A-9), ví dụ `err => Promise.reject(err && err.response ? err : { response: { body: { errors: { network: ['unavailable'] } } } })`. |
| `src/constants/actionTypes.js` | Thêm `TOP_ARTICLES_LOADED`. |
| `src/reducers/home.js` | `TOP_ARTICLES_LOADED`: nếu `action.error` → `{ topArticles: null, topArticlesError: true }`; ngược lại `{ topArticles: action.payload.articles, topArticlesError: false }`. `HOME_PAGE_UNLOADED` đã reset `{}` (FR-12). Không xử lý `APPLY_TAG_FILTER`/`CHANGE_TAB`/`SET_PAGE` ⇒ FR-11. |
| `src/components/Home/index.js` | Thêm `onLoadTop: payload => dispatch({ type: TOP_ARTICLES_LOADED, payload })`; trong `componentWillMount` gọi `this.props.onLoadTop(agent.Articles.top())` cùng lúc với `onLoad(...)` (NFR-2). Render `<TopArticles articles={this.props.topArticles} error={this.props.topArticlesError} />` ngay sau `<Tags/>` trong `.sidebar`, kèm tiêu đề `<p>Top Articles</p>` (FR-6). |
| `src/components/Home/TopArticles.js` (mới) | Component hàm: `error` → `<div>Could not load top articles.</div>` (FR-10); `articles` undefined → `<div>Loading articles...</div>` (FR-8); rỗng → `<div>No favorited articles yet.</div>` (FR-9); còn lại → `<ol>` mỗi `<li>` gồm thứ hạng, `<Link to={`/article/${slug}`} title={title}>` , `<Link to={`/@${author.username}`}>`, `<i className="ion-heart"></i> {favoritesCount}` (FR-7, A-11). |
| CSS (inline style hoặc class trong component) | Tiêu đề: `display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%` (NFR-7, NFR-5). Khoảng cách theo `.sidebar` hiện có; tách với khối tag bằng margin-top. |
| `src/components/Home/TopArticles.test.js` (mới) | Render bằng `react-dom` trong `MemoryRouter` (jsdom của react-scripts), kiểm tra 4 trạng thái và href của link (NFR-6, A-12). |

Luồng dữ liệu:

```
Home mount
 ├─ dispatch HOME_PAGE_LOADED  (Promise.all[tags, feed])   → home.tags, articleList.*
 └─ dispatch TOP_ARTICLES_LOADED (agent.Articles.top())     → home.topArticles | home.topArticlesError
Home unmount → HOME_PAGE_UNLOADED → home = {}
```

## 5. Truy vết yêu cầu → thành phần

| Yêu cầu | BE | FE |
| --- | --- | --- |
| FR-1, NFR-3, NFR-4 | route `/articles/top`, `getTopArticles`, `articleMapper` | `agent.Articles.top` |
| FR-2, FR-3, FR-4, FR-5 | `where`/`orderBy`/`take` trong `getTopArticles` | hiển thị theo thứ tự mảng |
| FR-6, FR-7, NFR-7, NFR-5 | – | `Home/index.js`, `TopArticles.js` |
| FR-8, FR-9, FR-10 | – | `TopArticles.js`, `reducers/home.js`, `agent.js` (A-9) |
| FR-11, FR-12, NFR-2 | – | action riêng `TOP_ARTICLES_LOADED`, reducer `home` |
| NFR-1 | truy vấn `_count` + `take 10` | – |
| NFR-6 | test service | test component |

## 6. Rủi ro

| Rủi ro | Ảnh hưởng | Giảm thiểu |
| --- | --- | --- |
| Route `/articles/top` khai báo sau `/articles/:slug` | `/articles/top` bị coi là slug → 404, section luôn lỗi | Khai báo ngay sau `/articles/feed`; AC-13 kiểm tra. |
| `promiseMiddleware` đọc `error.response.body` khi lỗi mạng | TypeError, action không được dispatch, section kẹt "Loading articles..." | Chuẩn hoá rejection trong `agent.Articles.top` (A-9); AC-10 kiểm tra cả trường hợp mất kết nối. |
| Gộp nhầm top vào `Promise.all` của `HOME_PAGE_LOADED` | Lỗi top làm hỏng cả feed và tag | Dùng action riêng (NFR-2); AC-10, AC-18. |
| `orderBy _count` trên toàn bảng chậm khi dữ liệu lớn | Home tải chậm | `take: 10`, đo theo AC-19; về sau cân nhắc index/cache (A-13). |
| Dữ liệu seed ít bài có favorite | Section rỗng khi demo | Trạng thái rỗng (FR-9); có thể favorite thủ công trước khi demo. |
| Kết quả top trả về muộn sau khi đã rời Home (`viewChangeCounter` trong middleware đọc ở root state nên không chặn) | `home.topArticles` có thể bị ghi lại sau `HOME_PAGE_UNLOADED` | Ảnh hưởng nhỏ: lần mount sau gọi lại API và ghi đè; không cần xử lý thêm trong phạm vi này. |
| Số favorite trong section lệch với nút tim ở feed sau khi người dùng favorite trên cùng trang | Hiển thị tạm thời không khớp | Chấp nhận theo RULE-07 (A-10). |
| Người dùng đăng nhập thấy bài của chính mình trong top, khách không | Khác biệt giữa hai góc nhìn | Đúng RULE-04 (A-1); thứ tự vẫn không cá nhân hoá trên cùng tập bài. |
