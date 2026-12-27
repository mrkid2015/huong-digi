# Đăng nhập `/admin/`, REST API bài viết và MCP

Worker nằm ở `worker/admin-api.ts`, được khai báo trong `wrangler.jsonc` với `assets.binding = "ASSETS"` và `run_worker_first = ["/api/*"]`.

## 1. Biến môi trường / secret trên Cloudflare

Thêm trong **Cloudflare Dashboard → Workers & Pages → huong-digi → Settings → Variables and Secrets** (hoặc `wrangler secret put <TÊN>`). Không commit giá trị thật vào repo.

| Tên | Bắt buộc | Ý nghĩa |
| --- | --- | --- |
| `ADMIN_PASSWORD` | Có | Mật khẩu đăng nhập `/admin/` (tối thiểu 8 ký tự). |
| `SESSION_SECRET` | Có | Chuỗi ngẫu nhiên ≥ 16 ký tự để ký cookie phiên HMAC-SHA256. |
| `GITHUB_TOKEN` | Có | Fine-grained PAT chỉ vào repo `mrkid2015/huong-digi`, quyền **Contents: Read and write**. Chỉ nằm ở Worker, không gửi xuống trình duyệt. |
| `API_KEY` | Cho REST/MCP | Bearer key cho `/api/posts` và `/api/mcp`. Có thể dùng `MCP_API_KEY` thay thế. |
| `SESSION_TTL_HOURS` | Không | Thời hạn phiên (1–168, mặc định 12 giờ). |
| `GA4_PROPERTY_ID` | Cho báo cáo GA4 | Mã số property GA4 dạng `123456789` (không phải Measurement ID `G-...`). |
| `GA4_SERVICE_ACCOUNT_JSON` | Cho báo cáo GA4 | Toàn bộ nội dung file JSON key của service account Google Cloud. Worker dùng `private_key` để ký JWT lấy access token; khoá không gửi xuống trình duyệt. Có thể thay bằng `GA4_CLIENT_EMAIL` + `GA4_PRIVATE_KEY`. |
| `GA4_REFRESH_TOKEN`, `GA4_CLIENT_ID`, `GA4_CLIENT_SECRET` | Không bắt buộc | Cách xác thực thay thế nếu không dùng service account. |

Tạo chuỗi ngẫu nhiên cho `SESSION_SECRET` / `API_KEY` bằng PowerShell:

```powershell
-join ((48..57) + (65..90) + (97..122) | Get-Random -Count 48 | ForEach-Object { [char]$_ })
```

Ghi chú:

- Không cần đặt `GITHUB_TOKEN` hay bất kỳ khoá nào trong file `.env` của Astro hoặc mã nguồn.
- Khi Worker chưa được cấu hình (ví dụ bản preview tĩnh không có `/api/health`), `/admin/` tự quay về chế độ cũ: nhập GitHub PAT lưu trong `localStorage` của trình duyệt.
- Khi Worker đã bật, ô nhập PAT bị ẩn; `/admin/` chỉ hỏi mật khẩu và giữ phiên bằng cookie `HttpOnly; SameSite=Strict; Secure` (khi HTTPS). Token GitHub chỉ được Worker gắn vào request lên GitHub API.

## 2. API xác thực

Cookie phiên: `huong_admin_session`, `HttpOnly`, `SameSite=Strict`, `Path=/`, có `Secure` khi chạy HTTPS, hết hạn theo `expiresAt`.

| Method | Đường dẫn | Xác thực | Mô tả |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Không | Trạng thái cấu hình Worker (`auth`, `github`, `apiKey`, `mcp`). |
| `POST` | `/api/auth/login` | Mật khẩu JSON `{ "password": "..." }` | Đặt cookie phiên. Giới hạn 5 lần sai / 10 phút / IP. |
| `GET` | `/api/auth/session` | Cookie (nếu có) | Trả `{ authenticated, expiresAt }`. |
| `POST` | `/api/auth/logout` | Cookie | Xoá cookie phiên. |
| `GET` | `/api/analytics/ga4?range=28d` | Cookie phiên hoặc Bearer API key | Báo cáo GA4 cho `/admin/#ga4`. `range=7d\|28d\|90d`; thêm `refresh=1` để bỏ qua cache 5 phút. |
| `*` | `/api/github/*` | Cookie phiên | Proxy GitHub API, chỉ cho `/user` và repo `mrkid2015/huong-digi`, tự gắn `GITHUB_TOKEN` phía máy chủ. |

## 3. REST API bài viết — không giới hạn số bài

Mọi request cần header:

```http
Authorization: Bearer <API_KEY>
```

Hoặc dùng cookie phiên `/admin/` cho request cùng origin. Nội dung được đọc/ghi trực tiếp trong `src/content/posts/` trên nhánh `master` bằng GitHub Contents API; giới hạn duy nhất là giới hạn kích thước request của Worker (2 MB mỗi bài) và quota GitHub API, không có giới hạn số bài ở tầng ứng dụng.

| Method | Đường dẫn | Mô tả |
| --- | --- | --- |
| `GET` | `/api/posts` | Danh sách bài. Query tùy chọn: `status=draft\|published`, `category`, `tag`, `offset`, `limit` (bỏ `limit` để lấy tất cả). |
| `GET` | `/api/posts/{slug}` | Chi tiết bài: metadata + `body` Markdown + `raw`. |
| `POST` | `/api/posts` | Tạo bài mới. Bắt buộc `title`, `content`; nên có `image` (đường dẫn ảnh có sẵn trong repo). `slug` tự sinh từ `title` nếu bỏ trống. |
| `PUT` / `PATCH` | `/api/posts/{slug}` | Cập nhật một phần hoặc toàn bộ bài đã có. |
| `DELETE` | `/api/posts/{slug}` | Xoá bài (commit xoá file `.md`). |

Ví dụ tạo bài:

```bash
curl -X POST "https://huong-digi.io.vn/api/posts" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Tự động hoá báo cáo marketing bằng AI",
    "slug": "tu-dong-hoa-bao-cao-marketing-bang-ai",
    "description": "Cách tôi biến báo cáo thủ công thành quy trình tự động, dễ kiểm tra.",
    "category": "AI và công cụ",
    "tags": ["AI", "Tự động hóa", "Marketing"],
    "image": "/assets/images/huong/cover-ai-marketing.webp",
    "imageAlt": "Minh hoạ quy trình tự động hoá báo cáo marketing",
    "content": "## Vấn đề\n\n...\n\n## Cách làm\n\n..."
  }'
```

Trường hỗ trợ: `title`, `slug`, `content` (hoặc `body` / `markdown`), `description`, `published` (`YYYY-MM-DD`), `updated`, `category`, `tags` (mảng hoặc chuỗi phân tách bằng dấu phẩy), `image`, `imageAlt`, `seoTitle`, `lang`, `author`, `draft`, `pinned`, `overwrite`.

Lưu ý dữ liệu thật: chỉ đăng nội dung và số liệu đã kiểm chứng; không tự bịa khách hàng, chứng chỉ hay chỉ số. Ảnh bìa phải là file có thật trong `public/assets/...` và được commit trước/sẵn trong repo.

## 4. MCP (JSON-RPC 2.0 qua HTTP)

- Endpoint: `POST https://huong-digi.io.vn/api/mcp`
- Header: `Authorization: Bearer <API_KEY>`, `Content-Type: application/json`
- Hỗ trợ: `initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`; batch JSON-RPC và notification (trả `202`).
- Tool: `list_posts`, `get_post`, `create_post`, `update_post`, `delete_post`, `get_site_info`.

Ví dụ với MCP client cấu hình dạng HTTP:

```json
{
  "mcpServers": {
    "huong-digi": {
      "type": "http",
      "url": "https://huong-digi.io.vn/api/mcp",
      "headers": {
        "Authorization": "Bearer ${HUONG_DIGI_API_KEY}"
      }
    }
  }
}
```

Gọi thử bằng `curl`:

```bash
curl -X POST "https://huong-digi.io.vn/api/mcp" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## 5. Báo cáo GA4 trong `/admin/`

Trang quản trị có mục **Báo cáo GA4** (`/admin/#ga4`) hiển thị số liệu trực tiếp từ Google Analytics 4 qua Worker:

- 6 chỉ số chính kèm so sánh kỳ trước: người dùng hoạt động, phiên, lượt xem trang, tỷ lệ tương tác, thời lượng phiên trung bình, người dùng mới.
- Khoảng thời gian 7 / 28 / 90 ngày, biểu đồ xu hướng theo ngày.
- Trang xem nhiều, nguồn traffic (`sessionDefaultChannelGroup`), thiết bị, quốc gia/khu vực.
- Người dùng đang online trong 30 phút gần nhất.

### Cách kết nối

1. Mở **Google Cloud Console** → bật **Google Analytics Data API**.
2. Tạo **Service Account**, vào mục **Keys** → **Add key** → **Create new key** → **JSON**, tải file key về máy. Không commit file này.
3. Mở **GA4 → Quản trị → Quản lý quyền truy cập**, thêm email service account (`...@...iam.gserviceaccount.com`) với quyền **Viewer**.
4. Mở **GA4 → Quản trị → Thông tin chi tiết property**, sao chép **Property ID** dạng số (ví dụ `123456789`). Đây không phải Measurement ID `G-...`.
5. Trong **Cloudflare Dashboard → Workers & Pages → huong-digi → Settings → Variables and Secrets**, thêm:
   - `GA4_PROPERTY_ID`: property ID dạng số.
   - `GA4_SERVICE_ACCOUNT_JSON`: dán toàn bộ nội dung file JSON service account.

   Có thể tách thành `GA4_CLIENT_EMAIL` + `GA4_PRIVATE_KEY`, hoặc dùng `GA4_REFRESH_TOKEN` + `GA4_CLIENT_ID` + `GA4_CLIENT_SECRET`.
6. Lưu secrets, đợi Worker cập nhật rồi mở `/admin/#ga4` và bấm **Làm mới**.

### Lưu ý vận hành

- Worker tự ký JWT bằng `private_key` (RS256) và cache access token trong bộ nhớ; báo cáo được cache 5 phút cho mỗi khoảng thời gian, bấm **Làm mới** sẽ gọi `refresh=1` để lấy số mới.
- Nếu gặp lỗi 403: kiểm tra đã bật Google Analytics Data API và email service account đã được thêm vào property với quyền Viewer. Lỗi 404: kiểm tra lại `GA4_PROPERTY_ID`. Lỗi 503: Worker chưa nhận đủ biến môi trường.
- Endpoint yêu cầu cookie phiên quản trị (hoặc Bearer `API_KEY`); không trả khoá hay service account email ra trình duyệt.

## 6. Kiểm tra cục bộ (không dùng secret thật)

```powershell
# Terminal 1: chạy Worker + asset build
pnpm build
pnpm exec wrangler dev --port 8787 --var ADMIN_PASSWORD:test-password --var SESSION_SECRET:test-session-secret-1234 --var API_KEY:test-api-key

# Terminal 2
curl http://127.0.0.1:8787/api/health
```

Không dùng các giá trị mẫu ở trên cho môi trường thật.

## 7. Bảo mật / vận hành

- Cookie phiên `HttpOnly` + `SameSite=Strict`; thao tác ghi bằng cookie kiểm tra thêm `Origin`/`Referer` cùng host.
- Mật khẩu so sánh bằng digest SHA-256 + so sánh thời gian hằng; giới hạn thử sai theo IP (theo isolate; có thể bổ sung Cloudflare Rate Limiting rule cho `/api/auth/login`).
- `/admin/` có `noindex, nofollow`, bị loại khỏi sitemap, menu và Pagefind. Có thể bật thêm Cloudflare Access cho `/admin/` nếu muốn lớp xác thực thứ hai.
- Khi nghi ngờ lộ khoá: đổi ngay `ADMIN_PASSWORD`, `SESSION_SECRET`, `API_KEY` và thu hồi/tạo lại `GITHUB_TOKEN` trong GitHub.
