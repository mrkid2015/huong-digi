/**
 * Cloudflare Worker API cho /admin/.
 *
 * - Đăng nhập bằng mật khẩu (ADMIN_PASSWORD) → cookie phiên HttpOnly ký HMAC (SESSION_SECRET).
 * - Proxy GitHub API phía server bằng GITHUB_TOKEN (không bao giờ gửi token về trình duyệt).
 * - Báo cáo GA4 (/api/analytics/ga4) lấy số liệu từ Google Analytics Data API phía server.
 * - REST API bài viết (/api/posts) và MCP JSON-RPC (/api/mcp) xác thực bằng Bearer API_KEY.
 * - Không giới hạn số bài viết ở tầng ứng dụng.
 *
 * Biến môi trường (Cloudflare secrets/vars):
 *   ADMIN_PASSWORD, SESSION_SECRET, GITHUB_TOKEN, API_KEY (hoặc MCP_API_KEY)
 * Tùy chọn: SESSION_TTL_HOURS (mặc định 12), API_KEY_LEGACY (bí danh cũ, không bắt buộc).
 * GA4 (tùy chọn): GA4_PROPERTY_ID + GA4_SERVICE_ACCOUNT_JSON (hoặc GA4_CLIENT_EMAIL + GA4_PRIVATE_KEY),
 *   hoặc GA4_REFRESH_TOKEN + GA4_CLIENT_ID + GA4_CLIENT_SECRET.
 */

interface AssetFetcher {
	fetch(request: Request): Promise<Response>;
}

interface Env {
	ASSETS?: AssetFetcher;
	ADMIN_PASSWORD?: string;
	SESSION_SECRET?: string;
	GITHUB_TOKEN?: string;
	API_KEY?: string;
	MCP_API_KEY?: string;
	API_KEY_LEGACY?: string;
	SESSION_TTL_HOURS?: string;
	/** GA4 Data API: mã số property (dạng 123456789, không phải G-...). */
	GA4_PROPERTY_ID?: string;
	/** Nội dung file JSON của service account Google Cloud (dùng private_key để ký JWT). */
	GA4_SERVICE_ACCOUNT_JSON?: string;
	/** Cách thay thế nếu không dùng JSON: email + private key riêng. */
	GA4_CLIENT_EMAIL?: string;
	GA4_PRIVATE_KEY?: string;
	/** Hoặc dùng OAuth refresh token của Google (cần đủ 3 biến). */
	GA4_REFRESH_TOKEN?: string;
	GA4_CLIENT_ID?: string;
	GA4_CLIENT_SECRET?: string;
}

const OWNER = "mrkid2015";
const REPO = "huong-digi";
const BRANCH = "master";
const REPO_API = `/repos/${OWNER}/${REPO}`;
const POSTS_DIR = "src/content/posts";
const SITE_URL = "https://huong-digi.io.vn";
const COOKIE_NAME = "huong_admin_session";
const SESSION_TTL_SECONDS_DEFAULT = 12 * 60 * 60;
const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_WINDOW_MS = 10 * 60 * 1000;

const SECURITY_HEADERS: Record<string, string> = {
	"Cache-Control": "no-store",
	"X-Content-Type-Options": "nosniff",
	"Referrer-Policy": "no-referrer",
	"X-Frame-Options": "DENY",
};

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const json = (data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response =>
	new Response(JSON.stringify(data), {
		status,
		headers: {
			"Content-Type": "application/json; charset=utf-8",
			...SECURITY_HEADERS,
			...extraHeaders,
		},
	});

const empty = (status = 204, extraHeaders: Record<string, string> = {}): Response =>
	new Response(null, { status, headers: { ...SECURITY_HEADERS, ...extraHeaders } });

const errorJson = (status: number, message: string, code = "error", extra: Record<string, unknown> = {}): Response =>
	json({ ok: false, error: { code, message, ...extra } }, status);

function toBase64Url(bytes: Uint8Array): string {
	let binary = "";
	const chunk = 0x8000;
	for (let i = 0; i < bytes.length; i += chunk) {
		binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
	}
	return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string): Uint8Array | null {
	try {
		const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
		const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
		const binary = atob(padded);
		const bytes = new Uint8Array(binary.length);
		for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
		return bytes;
	} catch {
		return null;
	}
}

function toBase64(bytes: Uint8Array): string {
	let binary = "";
	const chunk = 0x8000;
	for (let i = 0; i < bytes.length; i += chunk) {
		binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
	}
	return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
	const binary = atob(value.replace(/\s+/g, ""));
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
	return diff === 0;
}

async function secureEqual(a: string, b: string): Promise<boolean> {
	const [da, db] = await Promise.all([crypto.subtle.digest("SHA-256", textEncoder.encode(a)), crypto.subtle.digest("SHA-256", textEncoder.encode(b))]);
	return timingSafeEqual(new Uint8Array(da), new Uint8Array(db));
}

async function hmacSign(secret: string, data: string): Promise<string> {
	const key = await crypto.subtle.importKey("raw", textEncoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
	const signature = await crypto.subtle.sign("HMAC", key, textEncoder.encode(data));
	return toBase64Url(new Uint8Array(signature));
}

function ttlSeconds(env: Env): number {
	const parsed = Number.parseInt(env.SESSION_TTL_HOURS || "", 10);
	if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 168) return parsed * 60 * 60;
	return SESSION_TTL_SECONDS_DEFAULT;
}

type SessionPayload = { sub: string; iat: number; exp: number };

async function createSessionToken(env: Env): Promise<{ token: string; expiresAt: number }> {
	const now = Date.now();
	const ttl = ttlSeconds(env);
	const payload: SessionPayload = { sub: "admin", iat: now, exp: now + ttl * 1000 };
	const encoded = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
	const signature = await hmacSign(env.SESSION_SECRET || "", encoded);
	return { token: `${encoded}.${signature}`, expiresAt: payload.exp };
}

function parseCookies(request: Request): Record<string, string> {
	const header = request.headers.get("Cookie") || "";
	const out: Record<string, string> = {};
	for (const part of header.split(";")) {
		const index = part.indexOf("=");
		if (index <= 0) continue;
		const name = part.slice(0, index).trim();
		const value = part.slice(index + 1).trim();
		if (!name) continue;
		try {
			out[name] = decodeURIComponent(value);
		} catch {
			out[name] = value;
		}
	}
	return out;
}

async function verifySession(request: Request, env: Env): Promise<SessionPayload | null> {
	if (!env.SESSION_SECRET) return null;
	const token = parseCookies(request)[COOKIE_NAME];
	if (!token) return null;
	const dot = token.indexOf(".");
	if (dot <= 0 || dot === token.length - 1) return null;
	const encoded = token.slice(0, dot);
	const signature = token.slice(dot + 1);
	const expected = await hmacSign(env.SESSION_SECRET, encoded);
	const providedBytes = textEncoder.encode(signature);
	const expectedBytes = textEncoder.encode(expected);
	if (!timingSafeEqual(providedBytes, expectedBytes)) return null;
	const payloadBytes = fromBase64Url(encoded);
	if (!payloadBytes) return null;
	try {
		const payload = JSON.parse(textDecoder.decode(payloadBytes)) as SessionPayload;
		if (!payload || payload.sub !== "admin" || typeof payload.exp !== "number") return null;
		if (payload.exp <= Date.now()) return null;
		return payload;
	} catch {
		return null;
	}
}

function sessionCookie(token: string, maxAge: number, request: Request): string {
	const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
	return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

function clearSessionCookie(request: Request): string {
	return sessionCookie("", 0, request);
}

/**
 * Chặn CSRF cho các thao tác dùng cookie phiên: nếu request có Origin/Referer thì host phải trùng host hiện tại.
 * (SameSite=Strict là lớp bảo vệ chính; kiểm tra này là lớp thứ hai.)
 */
function isSameOriginRequest(request: Request): boolean {
	const origin = request.headers.get("Origin");
	const referer = request.headers.get("Referer");
	const host = new URL(request.url).host;
	const check = (value: string): boolean => {
		try {
			return new URL(value).host === host;
		} catch {
			return false;
		}
	};
	if (origin && origin !== "null") return check(origin);
	if (referer) return check(referer);
	// Không có Origin/Referer (ví dụ curl cùng phiên) — cookie SameSite=Strict vẫn bảo vệ trình duyệt.
	return true;
}

// ── Rate limit đăng nhập (theo isolate; lớp bảo vệ cơ bản chống dò mật khẩu) ──
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function clientIp(request: Request): string {
	return request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() || "unknown";
}

function checkLoginRateLimit(request: Request): { limited: boolean; retryAfter: number } {
	const now = Date.now();
	const key = clientIp(request);
	const entry = loginAttempts.get(key);
	if (!entry || entry.resetAt <= now) {
		if (entry) loginAttempts.delete(key);
		return { limited: false, retryAfter: 0 };
	}
	if (entry.count >= LOGIN_MAX_ATTEMPTS) return { limited: true, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
	return { limited: false, retryAfter: 0 };
}

function recordLoginFailure(request: Request): void {
	const now = Date.now();
	const key = clientIp(request);
	const entry = loginAttempts.get(key);
	if (!entry || entry.resetAt <= now) {
		loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
	} else {
		entry.count += 1;
	}
	if (loginAttempts.size > 5000) {
		for (const [mapKey, value] of loginAttempts) {
			if (value.resetAt <= now) loginAttempts.delete(mapKey);
		}
	}
}

function clearLoginFailures(request: Request): void {
	loginAttempts.delete(clientIp(request));
}

function adminConfigured(env: Env): { password: boolean; session: boolean; github: boolean; apiKey: boolean; ga4: boolean } {
	return {
		password: Boolean(env.ADMIN_PASSWORD && env.ADMIN_PASSWORD.length >= 8),
		session: Boolean(env.SESSION_SECRET && env.SESSION_SECRET.length >= 16),
		github: Boolean(env.GITHUB_TOKEN),
		apiKey: Boolean(apiKeyFor(env)),
		ga4: Boolean(resolveGa4Config(env)),
	};
}

function apiKeyFor(env: Env): string {
	return (env.API_KEY || env.MCP_API_KEY || env.API_KEY_LEGACY || "").trim();
}

async function requireBearer(request: Request, env: Env): Promise<boolean> {
	const expected = apiKeyFor(env);
	if (!expected) return false;
	const auth = request.headers.get("Authorization") || "";
	const bearer = /^Bearer\s+(.+)$/i.exec(auth)?.[1]?.trim() || "";
	const headerKey = (request.headers.get("X-API-Key") || "").trim();
	const provided = bearer || headerKey;
	if (!provided) return false;
	return secureEqual(provided, expected);
}

async function requireAdmin(request: Request, env: Env): Promise<boolean> {
	if (await requireBearer(request, env)) return true;
	return (await verifySession(request, env)) !== null;
}

// ── GitHub API (server-side token) ───────────────────────────────────────────
class HttpError extends Error {
	status: number;
	details: unknown;
	constructor(status: number, message: string, details: unknown = null) {
		super(message);
		this.status = status;
		this.details = details;
	}
}

function isAllowedGithubPath(path: string): boolean {
	if (path === "/user") return true;
	return path === REPO_API || path.startsWith(`${REPO_API}/`) || path.startsWith(`${REPO_API}?`);
}

async function githubRequest(
	env: Env,
	method: string,
	pathWithQuery: string,
	body?: unknown,
	rawBody?: string,
): Promise<Response> {
	if (!env.GITHUB_TOKEN) throw new HttpError(503, "Worker chưa cấu hình GITHUB_TOKEN.");
	const path = pathWithQuery.startsWith("/") ? pathWithQuery : `/${pathWithQuery}`;
	if (!isAllowedGithubPath(path)) throw new HttpError(403, "Đường dẫn GitHub API không được phép.");
	const headers: Record<string, string> = {
		Accept: "application/vnd.github+json",
		Authorization: `Bearer ${env.GITHUB_TOKEN}`,
		"X-GitHub-Api-Version": "2022-11-28",
		"User-Agent": "huong-digi-admin-worker",
	};
	let payload: string | undefined;
	if (rawBody !== undefined) {
		payload = rawBody;
		headers["Content-Type"] = "application/json";
	} else if (body !== undefined) {
		payload = JSON.stringify(body);
		headers["Content-Type"] = "application/json";
	}
	return fetch(`https://api.github.com${path}`, {
		method,
		headers,
		body: payload,
	});
}

async function githubJson<T = any>(env: Env, method: string, path: string, body?: unknown): Promise<{ data: T; response: Response }> {
	const response = await githubRequest(env, method, path, body);
	const text = await response.text();
	let data: any = null;
	if (text) {
		try {
			data = JSON.parse(text);
		} catch {
			data = text;
		}
	}
	if (!response.ok) {
		const message = data && typeof data === "object" && typeof data.message === "string" ? data.message : `GitHub API HTTP ${response.status}`;
		throw new HttpError(response.status, message, data);
	}
	return { data: data as T, response };
}

function encodeGhPath(path: string): string {
	return path.split("/").map(encodeURIComponent).join("/");
}

type PostFrontmatter = {
	title: string;
	published: string;
	updated?: string;
	description: string;
	image: string;
	tags: string[];
	category: string;
	lang: string;
	author: string;
	pinned: boolean;
	draft: boolean;
	seoTitle?: string;
	imageAlt?: string;
	[key: string]: unknown;
};

type ParsedPost = { data: PostFrontmatter; body: string };

function stripWrappingQuotes(value: string): string {
	const trimmed = value.trim();
	if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
		if (trimmed.startsWith('"')) {
			try {
				return JSON.parse(trimmed) as string;
			} catch {
				return trimmed.slice(1, -1);
			}
		}
		return trimmed.slice(1, -1).replace(/''/g, "'");
	}
	return trimmed;
}

function parseYamlValue(raw: string): unknown {
	const value = raw.trim();
	if (value === "") return "";
	if (value === "true") return true;
	if (value === "false") return false;
	if (value.startsWith("[") || value.startsWith("{")) {
		try {
			return JSON.parse(value);
		} catch {
			// YAML inline list không có nháy kép: [a, b]
			if (value.startsWith("[") && value.endsWith("]")) {
				const inner = value.slice(1, -1).trim();
				if (!inner) return [];
				return inner.split(",").map((item) => stripWrappingQuotes(item.trim()));
			}
		}
	}
	return stripWrappingQuotes(value);
}

function parseFrontmatter(raw: string): ParsedPost {
	const normalized = raw.replace(/\r\n/g, "\n");
	if (!normalized.startsWith("---\n")) {
		return {
			data: {
				title: "",
				published: "",
				description: "",
				image: "",
				tags: [],
				category: "",
				lang: "vi",
				author: "Hướng Nguyễn",
				pinned: false,
				draft: false,
			},
			body: normalized,
		};
	}
	const end = normalized.indexOf("\n---", 4);
	if (end === -1) throw new HttpError(422, "Frontmatter không có dòng --- đóng.");
	const header = normalized.slice(4, end);
	const afterEnd = normalized.indexOf("\n", end + 1);
	const body = afterEnd === -1 ? "" : normalized.slice(afterEnd + 1).replace(/^\n+/, "");
	const data: Record<string, unknown> = {
		title: "",
		published: "",
		description: "",
		image: "",
		tags: [],
		category: "",
		lang: "vi",
		author: "Hướng Nguyễn",
		pinned: false,
		draft: false,
	};
	const lines = header.split("\n");
	for (let i = 0; i < lines.length; i += 1) {
		const line = lines[i];
		if (!line.trim() || line.trimStart().startsWith("#")) continue;
		const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
		if (!match) continue;
		const key = match[1];
		const rawValue = match[2];
		if (rawValue.trim() === "" && i + 1 < lines.length && /^\s*-\s+/.test(lines[i + 1])) {
			const items: unknown[] = [];
			while (i + 1 < lines.length && /^\s*-\s+/.test(lines[i + 1])) {
				i += 1;
				items.push(parseYamlValue(lines[i].replace(/^\s*-\s+/, "")));
			}
			data[key] = items;
			continue;
		}
		data[key] = parseYamlValue(rawValue);
	}
	const normalizedData: PostFrontmatter = {
		...data,
		title: String(data.title ?? ""),
		published: data.published instanceof Date ? data.published.toISOString().slice(0, 10) : String(data.published ?? ""),
		description: String(data.description ?? ""),
		image: String(data.image ?? ""),
		tags: Array.isArray(data.tags) ? data.tags.map((tag) => String(tag)) : String(data.tags ?? "").split(",").map((tag) => tag.trim()).filter(Boolean),
		category: String(data.category ?? ""),
		lang: String(data.lang ?? "vi"),
		author: String(data.author ?? "Hướng Nguyễn"),
		pinned: data.pinned === true || data.pinned === "true",
		draft: data.draft === true || data.draft === "true",
	};
	if (data.updated !== undefined && data.updated !== null && String(data.updated) !== "") normalizedData.updated = String(data.updated);
	if (data.seoTitle !== undefined && data.seoTitle !== null && String(data.seoTitle) !== "") normalizedData.seoTitle = String(data.seoTitle);
	if (data.imageAlt !== undefined && data.imageAlt !== null && String(data.imageAlt) !== "") normalizedData.imageAlt = String(data.imageAlt);
	return { data: normalizedData, body };
}

function serializeFrontmatter(data: PostFrontmatter): string {
	const lines: string[] = [];
	const emit = (key: string, value: unknown) => {
		if (value === undefined || value === null) return;
		if (Array.isArray(value)) {
			lines.push(`${key}: ${JSON.stringify(value)}`);
		} else if (typeof value === "boolean") {
			lines.push(`${key}: ${value ? "true" : "false"}`);
		} else if (typeof value === "number") {
			lines.push(`${key}: ${value}`);
		} else {
			const text = String(value);
			if (text === "" && (key === "seoTitle" || key === "imageAlt" || key === "updated")) return;
			if (key === "published" && /^\d{4}-\d{2}-\d{2}$/.test(text)) lines.push(`${key}: ${text}`);
			else lines.push(`${key}: ${JSON.stringify(text)}`);
		}
	};
	emit("title", data.title);
	emit("published", data.published);
	emit("updated", data.updated);
	emit("description", data.description);
	emit("image", data.image);
	emit("tags", data.tags);
	emit("category", data.category);
	emit("lang", data.lang);
	emit("author", data.author);
	emit("pinned", data.pinned);
	emit("draft", data.draft);
	emit("seoTitle", data.seoTitle);
	emit("imageAlt", data.imageAlt);
	return `---\n${lines.join("\n")}\n---\n\n${data.body ?? ""}`.replace(/\n+$/, "\n");
}

function slugify(value: string): string {
	return value
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/đ/g, "d")
		.replace(/Đ/g, "D")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 90)
		.replace(/-+$/g, "");
}

function assertSlug(slug: string): string {
	const clean = (slug || "").trim().replace(/\.md$/i, "");
	if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(clean) || clean.length > 90) {
		throw new HttpError(422, "Slug không hợp lệ: chỉ dùng chữ thường không dấu, số và dấu gạch ngang.");
	}
	return clean;
}

function todayInVietnam(): string {
	const formatter = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" });
	return formatter.format(new Date());
}

function postSummary(slug: string, data: PostFrontmatter): Record<string, unknown> {
	return {
		slug,
		path: `${POSTS_DIR}/${slug}.md`,
		url: `/posts/${slug}/`,
		title: data.title,
		description: data.description,
		published: data.published,
		updated: data.updated || null,
		category: data.category,
		tags: data.tags,
		image: data.image || null,
		draft: data.draft,
		pinned: data.pinned,
		author: data.author,
		lang: data.lang,
		seoTitle: data.seoTitle || null,
		imageAlt: data.imageAlt || null,
		githubUrl: `https://github.com/${OWNER}/${REPO}/blob/${BRANCH}/${POSTS_DIR}/${slug}.md`,
	};
}

function normalizeBodyField(body: Record<string, unknown>): string | undefined {
	for (const key of ["content", "body", "markdown"]) {
		if (typeof body[key] === "string") return body[key] as string;
	}
	return undefined;
}

function applyPostFields(
	target: PostFrontmatter,
	body: Record<string, unknown>,
	existing: PostFrontmatter | null,
): PostFrontmatter {
	const out: PostFrontmatter = { ...target };
	const str = (value: unknown): string | undefined => (typeof value === "string" ? value.trim() : undefined);
	const bool = (value: unknown): boolean | undefined => {
		if (typeof value === "boolean") return value;
		if (value === "true") return true;
		if (value === "false") return false;
		return undefined;
	};
	const title = str(body.title);
	if (title !== undefined) {
		if (!title) throw new HttpError(422, "Trường title không được rỗng.");
		out.title = title;
	}
	const description = str(body.description);
	if (description !== undefined) out.description = description;
	const published = str(body.published);
	if (published !== undefined) {
		if (published && !/^\d{4}-\d{2}-\d{2}$/.test(published)) throw new HttpError(422, "published phải có dạng YYYY-MM-DD.");
		out.published = published || todayInVietnam();
	}
	const updated = str(body.updated);
	if (updated !== undefined) {
		if (updated && !/^\d{4}-\d{2}-\d{2}$/.test(updated)) throw new HttpError(422, "updated phải có dạng YYYY-MM-DD.");
		out.updated = updated || undefined;
	}
	const category = str(body.category);
	if (category !== undefined) out.category = category;
	const image = str(body.image);
	if (image !== undefined) out.image = image;
	const author = str(body.author);
	if (author !== undefined) out.author = author || "Hướng Nguyễn";
	const lang = str(body.lang);
	if (lang !== undefined) out.lang = lang || "vi";
	const seoTitle = str(body.seoTitle);
	if (seoTitle !== undefined) out.seoTitle = seoTitle;
	const imageAlt = str(body.imageAlt);
	if (imageAlt !== undefined) out.imageAlt = imageAlt;
	const draft = bool(body.draft);
	if (draft !== undefined) out.draft = draft;
	const pinned = bool(body.pinned);
	if (pinned !== undefined) out.pinned = pinned;
	if (body.tags !== undefined) {
		if (Array.isArray(body.tags)) {
			out.tags = body.tags.map((tag) => String(tag).trim()).filter(Boolean);
		} else if (typeof body.tags === "string") {
			out.tags = body.tags.split(",").map((tag) => tag.trim()).filter(Boolean);
		} else {
			throw new HttpError(422, "tags phải là mảng chuỗi hoặc chuỗi phân tách bằng dấu phẩy.");
		}
	}
	const markdown = normalizeBodyField(body);
	if (markdown !== undefined) {
		const cleanBody = markdown.replace(/\r\n/g, "\n").trim();
		if (!cleanBody && body.allowEmptyContent !== true) throw new HttpError(422, "Nội dung bài viết không được rỗng.");
		(out as PostFrontmatter & { body?: string }).body = `${cleanBody}\n`;
	}
	// Nếu chưa có description, tự trích đoạn ngắn từ nội dung (không bịa dữ liệu).
	if (!out.description && (out as PostFrontmatter & { body?: string }).body) {
		const plain = String((out as PostFrontmatter & { body?: string }).body || "")
			.replace(/```[\s\S]*?```/g, " ")
			.replace(/[#>*_`\-[\]()!]/g, " ")
			.replace(/\s+/g, " ")
			.trim();
		out.description = plain.slice(0, 160).trim();
	}
	if (!out.title) throw new HttpError(422, "Thiếu title.");
	if (!out.published) out.published = todayInVietnam();
	if (!existing) {
		if (!out.description) out.description = "";
		if (!out.image) throw new HttpError(422, "Thiếu image (đường dẫn ảnh bìa trong /assets/...).");
		if (!out.category) out.category = "Marketing";
	}
	return out;
}

async function getPostFile(env: Env, slug: string): Promise<{ raw: string; sha: string; parsed: ParsedPost } | null> {
	const path = `${POSTS_DIR}/${slug}.md`;
	const response = await githubRequest(env, "GET", `${REPO_API}/contents/${encodeGhPath(path)}?ref=${BRANCH}`);
	if (response.status === 404) return null;
	const text = await response.text();
	let data: any;
	try {
		data = JSON.parse(text);
	} catch {
		throw new HttpError(response.status || 502, "Phản hồi GitHub không hợp lệ.");
	}
	if (!response.ok) throw new HttpError(response.status, data?.message || `GitHub API HTTP ${response.status}`, data);
	if (typeof data?.content !== "string") throw new HttpError(502, "GitHub không trả về nội dung file.");
	const raw = textDecoder.decode(fromBase64(data.content));
	return { raw, sha: String(data.sha || ""), parsed: parseFrontmatter(raw) };
}

async function listPostSlugs(env: Env): Promise<string[]> {
	const { data } = await githubJson<any>(env, "GET", `${REPO_API}/git/trees/${BRANCH}?recursive=1`);
	const tree = Array.isArray(data?.tree) ? (data.tree as Array<{ path?: string; type?: string }>) : [];
	const prefix = `${POSTS_DIR}/`;
	return tree
		.filter((item) => item.type === "blob" && typeof item.path === "string" && item.path.startsWith(prefix) && !item.path.slice(prefix.length).includes("/") && /\.(md|mdx)$/i.test(item.path))
		.map((item) => (item.path as string).slice(prefix.length).replace(/\.(md|mdx)$/i, ""))
		.sort();
}

async function listPosts(env: Env): Promise<Array<Record<string, unknown>>> {
	const slugs = await listPostSlugs(env);
	const posts: Array<Record<string, unknown>> = [];
	// Đọc tuần tự theo lô nhỏ để tránh bùng nổ subrequest khi repo có nhiều bài; không giới hạn tổng số bài.
	const batchSize = 5;
	for (let i = 0; i < slugs.length; i += batchSize) {
		const batch = slugs.slice(i, i + batchSize);
		const results = await Promise.all(
			batch.map(async (slug) => {
				try {
					const file = await getPostFile(env, slug);
					return file ? postSummary(slug, { ...file.parsed.data, body: file.parsed.body } as PostFrontmatter) : null;
				} catch {
					return null;
				}
			}),
		);
		for (const result of results) if (result) posts.push(result);
	}
	posts.sort((a, b) => String(b.published || "").localeCompare(String(a.published || "")) || String(a.slug).localeCompare(String(b.slug)));
	return posts;
}

async function putPostFile(env: Env, slug: string, markdown: string, message: string, sha?: string): Promise<{ sha: string; commit: string }> {
	const path = `${POSTS_DIR}/${slug}.md`;
	const body: Record<string, unknown> = {
		message,
		content: toBase64(textEncoder.encode(markdown)),
		branch: BRANCH,
	};
	if (sha) body.sha = sha;
	const { data } = await githubJson<any>(env, "PUT", `${REPO_API}/contents/${encodeGhPath(path)}`, body);
	return { sha: String(data?.content?.sha || ""), commit: String(data?.commit?.sha || "") };
}

type PostInputResult =
	| { ok: true; data: PostFrontmatter; body: string }
	| { ok: false; response: Response };

async function parseJsonBody(request: Request): Promise<Record<string, unknown>> {
	const text = await request.text();
	if (!text) throw new HttpError(400, "Body JSON rỗng.");
	if (text.length > 2_000_000) throw new HttpError(413, "Body quá lớn (giới hạn 2MB).");
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch {
		throw new HttpError(400, "Body không phải JSON hợp lệ.");
	}
	if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new HttpError(400, "Body phải là JSON object.");
	return parsed as Record<string, unknown>;
}

async function createPost(env: Env, input: Record<string, unknown>): Promise<Record<string, unknown>> {
	const title = typeof input.title === "string" ? input.title.trim() : "";
	if (!title) throw new HttpError(422, "Thiếu title.");
	const slug = assertSlug(typeof input.slug === "string" && input.slug.trim() ? input.slug : slugify(title));
	const existing = await getPostFile(env, slug);
	if (existing && input.overwrite !== true) {
		throw new HttpError(409, `Bài "${slug}" đã tồn tại. Dùng PUT /api/posts/${slug} để cập nhật hoặc thêm overwrite: true.`);
	}
	const base: PostFrontmatter = {
		title,
		published: todayInVietnam(),
		description: "",
		image: "",
		tags: [],
		category: "Marketing",
		lang: "vi",
		author: "Hướng Nguyễn",
		pinned: false,
		draft: false,
	};
	const next = applyPostFields(base, input, existing?.parsed.data ?? null);
	const body = normalizeBodyField(input)?.replace(/\r\n/g, "\n").trim() || "";
	if (!body) throw new HttpError(422, "Thiếu nội dung bài viết (content/body/markdown).");
	const markdown = serializeFrontmatter({ ...next, body: `${body}\n` } as PostFrontmatter);
	const commit = await putPostFile(env, slug, markdown, `feat(blog): thêm bài "${next.title}"`, existing?.sha);
	return { ok: true, slug, path: `${POSTS_DIR}/${slug}.md`, commit: commit.commit, sha: commit.sha, post: postSummary(slug, next), overwritten: Boolean(existing) };
}

async function updatePost(env: Env, slugInput: string, input: Record<string, unknown>): Promise<Record<string, unknown>> {
	const slug = assertSlug(slugInput);
	const existing = await getPostFile(env, slug);
	if (!existing) throw new HttpError(404, `Không tìm thấy bài "${slug}".`);
	const currentBody = existing.parsed.body;
	const normalizedCurrent = { ...existing.parsed.data } as PostFrontmatter & { body?: string };
	normalizedCurrent.body = currentBody;
	const next = applyPostFields(normalizedCurrent, input, existing.parsed.data);
	const nextBody = normalizeBodyField(input) !== undefined ? (normalizeBodyField(input) as string).replace(/\r\n/g, "\n").trim() : currentBody.trim();
	const markdown = serializeFrontmatter({ ...next, body: `${nextBody}\n` } as PostFrontmatter);
	const commit = await putPostFile(env, slug, markdown, `feat(blog): cập nhật bài "${next.title}"`, existing.sha);
	return { ok: true, slug, path: `${POSTS_DIR}/${slug}.md`, commit: commit.commit, sha: commit.sha, post: postSummary(slug, next) };
}

async function deletePost(env: Env, slugInput: string): Promise<Record<string, unknown>> {
	const slug = assertSlug(slugInput);
	const existing = await getPostFile(env, slug);
	if (!existing) throw new HttpError(404, `Không tìm thấy bài "${slug}".`);
	const path = `${POSTS_DIR}/${slug}.md`;
	const { data } = await githubJson<any>(env, "DELETE", `${REPO_API}/contents/${encodeGhPath(path)}`, {
		message: `chore(blog): xoá bài "${existing.parsed.data.title || slug}"`,
		sha: existing.sha,
		branch: BRANCH,
	});
	return { ok: true, slug, deleted: true, commit: String(data?.commit?.sha || "") };
}

// ── MCP (JSON-RPC 2.0 over HTTP) ─────────────────────────────────────────────
const MCP_TOOLS = [
	{
		name: "list_posts",
		description: "Liệt kê toàn bộ bài viết blog (không giới hạn số lượng). Có thể lọc theo trạng thái draft/published.",
		inputSchema: {
			type: "object",
			properties: {
				status: { type: "string", enum: ["draft", "published"], description: "Lọc theo trạng thái" },
				limit: { type: "integer", minimum: 1, description: "Số bài tối đa trả về (bỏ trống = tất cả)" },
				offset: { type: "integer", minimum: 0, description: "Bỏ qua N bài đầu" },
			},
			additionalProperties: false,
		},
	},
	{
		name: "get_post",
		description: "Đọc chi tiết một bài viết theo slug, gồm frontmatter và nội dung Markdown.",
		inputSchema: {
			type: "object",
			properties: { slug: { type: "string", description: "Slug bài viết (vd: huong-dan-ai-marketing)" } },
			required: ["slug"],
			additionalProperties: false,
		},
	},
	{
		name: "create_post",
		description: "Tạo bài viết mới và commit lên GitHub. Không giới hạn số bài. Slug tự sinh từ title nếu bỏ trống.",
		inputSchema: {
			type: "object",
			properties: {
				title: { type: "string", description: "Tiêu đề bài viết" },
				content: { type: "string", description: "Nội dung Markdown của bài viết" },
				slug: { type: "string", description: "Slug tùy chọn (chữ thường, số, gạch ngang)" },
				description: { type: "string", description: "Mô tả ngắn (meta description)" },
				published: { type: "string", description: "Ngày đăng YYYY-MM-DD" },
				category: { type: "string", description: "Chuyên mục" },
				tags: { type: "array", items: { type: "string" }, description: "Danh sách thẻ" },
				image: { type: "string", description: "Đường dẫn ảnh bìa trong repo (vd: /assets/images/huong/cover-ai-marketing.webp)" },
				draft: { type: "boolean", description: "Lưu nháp nếu true" },
				pinned: { type: "boolean", description: "Ghim bài nếu true" },
				seoTitle: { type: "string", description: "Tiêu đề SEO tùy chọn" },
				imageAlt: { type: "string", description: "Alt text ảnh bìa" },
				overwrite: { type: "boolean", description: "Ghi đè nếu slug đã tồn tại" },
			},
			required: ["title", "content"],
			additionalProperties: false,
		},
	},
	{
		name: "update_post",
		description: "Cập nhật bài viết đã có theo slug (chỉ truyền các trường cần đổi).",
		inputSchema: {
			type: "object",
			properties: {
				slug: { type: "string", description: "Slug bài viết cần sửa" },
				title: { type: "string" },
				content: { type: "string", description: "Nội dung Markdown mới (bỏ trống để giữ nguyên)" },
				description: { type: "string" },
				published: { type: "string" },
				category: { type: "string" },
				tags: { type: "array", items: { type: "string" } },
				image: { type: "string" },
				draft: { type: "boolean" },
				pinned: { type: "boolean" },
				seoTitle: { type: "string" },
				imageAlt: { type: "string" },
			},
			required: ["slug"],
			additionalProperties: false,
		},
	},
	{
		name: "delete_post",
		description: "Xoá một bài viết theo slug (commit xoá file khỏi GitHub).",
		inputSchema: {
			type: "object",
			properties: { slug: { type: "string", description: "Slug bài viết cần xoá" } },
			required: ["slug"],
			additionalProperties: false,
		},
	},
	{
		name: "get_site_info",
		description: "Thông tin site, repo, danh sách công cụ MCP và tổng số bài viết hiện có.",
		inputSchema: { type: "object", properties: {}, additionalProperties: false },
	},
];

function mcpToolResult(payload: unknown, isError = false): Record<string, unknown> {
	const text = JSON.stringify(payload, null, 2);
	return {
		content: [{ type: "text", text }],
		structuredContent: payload,
		isError,
	};
}

async function callMcpTool(env: Env, name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
	try {
		switch (name) {
			case "list_posts": {
				let posts = await listPosts(env);
				const status = typeof args.status === "string" ? args.status : "";
				if (status === "draft" || status === "published") {
					posts = posts.filter((post) => (status === "draft" ? post.draft === true : post.draft === false));
				}
				const total = posts.length;
				const offset = typeof args.offset === "number" && args.offset > 0 ? Math.floor(args.offset) : 0;
				const limit = typeof args.limit === "number" && args.limit > 0 ? Math.floor(args.limit) : null;
				const page = limit ? posts.slice(offset, offset + limit) : posts.slice(offset);
				return mcpToolResult({ total, offset, limit, count: page.length, posts: page });
			}
			case "get_post": {
				const slug = assertSlug(String(args.slug || ""));
				const existing = await getPostFile(env, slug);
				if (!existing) return mcpToolResult({ error: `Không tìm thấy bài "${slug}".` }, true);
				return mcpToolResult({ ...postSummary(slug, existing.parsed.data), body: existing.parsed.body, raw: existing.raw });
			}
			case "create_post":
				return mcpToolResult(await createPost(env, args));
			case "update_post": {
				const slug = String(args.slug || "");
				const input = { ...args };
				delete input.slug;
				if (Object.keys(input).length === 0) throw new HttpError(422, "Cần ít nhất một trường để cập nhật.");
				return mcpToolResult(await updatePost(env, slug, input));
			}
			case "delete_post":
				return mcpToolResult(await deletePost(env, String(args.slug || "")));
			case "get_site_info": {
				const posts = await listPosts(env);
				return mcpToolResult({
					site: { name: "Hướng Nguyễn", role: "Digital Marketer", url: SITE_URL },
					repo: { owner: OWNER, name: REPO, branch: BRANCH },
					posts: { total: posts.length, drafts: posts.filter((post) => post.draft === true).length, postLimit: null },
					endpoints: { rest: `${SITE_URL}/api/posts`, mcp: `${SITE_URL}/api/mcp` },
					tools: MCP_TOOLS.map((tool) => tool.name),
				});
			}
			default:
				return mcpToolResult({ error: `Tool không tồn tại: ${name}` }, true);
		}
	} catch (error) {
		if (error instanceof HttpError) return mcpToolResult({ error: error.message, status: error.status }, true);
		return mcpToolResult({ error: error instanceof Error ? error.message : String(error) }, true);
	}
}

async function handleMcpRpc(env: Env, message: Record<string, unknown>): Promise<Record<string, unknown> | null> {
	const id = message.id;
	const isNotification = id === undefined || id === null;
	const method = typeof message.method === "string" ? message.method : "";
	const params = message.params && typeof message.params === "object" ? (message.params as Record<string, unknown>) : {};
	const reply = (result: unknown) => ({ jsonrpc: "2.0", id, result });
	const fail = (code: number, msg: string, data?: unknown) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message: msg, ...(data !== undefined ? { data } : {}) } });
	if (!method) return isNotification ? null : fail(-32600, "Invalid Request: thiếu method.");
	if (method === "notifications/initialized" || method === "notifications/cancelled" || method.startsWith("notifications/")) return null;
	switch (method) {
		case "initialize": {
			const requested = typeof params.protocolVersion === "string" && params.protocolVersion ? params.protocolVersion : "2025-03-26";
			return reply({
				protocolVersion: requested,
				capabilities: { tools: { listChanged: false } },
				serverInfo: { name: "huong-digi-mcp", version: "1.0.0" },
				instructions: "Công cụ quản trị blog huong-digi.io.vn. Dùng list_posts/get_post để đọc và create_post/update_post/delete_post để ghi. Không có giới hạn số bài viết.",
			});
		}
		case "ping":
			return reply({});
		case "tools/list":
			return reply({ tools: MCP_TOOLS });
		case "tools/call": {
			const name = typeof params.name === "string" ? params.name : "";
			const args = params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments) ? (params.arguments as Record<string, unknown>) : {};
			if (!name) return fail(-32602, "Invalid params: thiếu name.");
			return reply(await callMcpTool(env, name, args));
		}
		case "resources/list":
			return reply({ resources: [] });
		case "prompts/list":
			return reply({ prompts: [] });
		default:
			return isNotification ? null : fail(-32601, `Method not found: ${method}`);
	}
}

async function handleMcp(request: Request, env: Env): Promise<Response> {
	const configured = apiKeyFor(env);
	if (!configured) return errorJson(503, "Worker chưa cấu hình API_KEY cho MCP.", "mcp_not_configured");
	if (!(await requireBearer(request, env))) {
		return errorJson(401, "Thiếu hoặc sai Bearer API key.", "unauthorized", {}, );
	}
	if (request.method === "GET") {
		return json({
			ok: true,
			transport: "streamable-http",
			endpoint: "/api/mcp",
			method: "POST",
			protocol: "JSON-RPC 2.0",
			tools: MCP_TOOLS.map((tool) => tool.name),
		});
	}
	if (request.method !== "POST") return errorJson(405, "Chỉ hỗ trợ POST JSON-RPC.", "method_not_allowed");
	const text = await request.text();
	if (!text) return errorJson(400, "Body JSON-RPC rỗng.", "invalid_request");
	if (text.length > 2_000_000) return errorJson(413, "Body quá lớn.", "payload_too_large");
	let payload: unknown;
	try {
		payload = JSON.parse(text);
	} catch {
		return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
	}
	const handleOne = async (item: unknown): Promise<Record<string, unknown> | null> => {
		if (!item || typeof item !== "object" || Array.isArray(item)) {
			return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request" } };
		}
		const message = item as Record<string, unknown>;
		if (message.jsonrpc !== "2.0") return { jsonrpc: "2.0", id: message.id ?? null, error: { code: -32600, message: "Invalid Request: jsonrpc phải là 2.0" } };
		return handleMcpRpc(env, message);
	};
	if (Array.isArray(payload)) {
		if (payload.length === 0) return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request" } }, 400);
		const replies: Array<Record<string, unknown>> = [];
		for (const item of payload) {
			const result = await handleOne(item);
			if (result) replies.push(result);
		}
		if (!replies.length) return empty(202);
		return json(replies, 200, { "MCP-Protocol-Version": protocolFromBody(payload) });
	}
	const result = await handleOne(payload);
	if (!result) return empty(202);
	return json(result, 200, { "MCP-Protocol-Version": protocolFromBody(payload) });
}

function protocolFromBody(payload: unknown): string {
	const target = Array.isArray(payload) ? payload[0] : payload;
	const params = target && typeof target === "object" ? (target as Record<string, unknown>).params : null;
	if (params && typeof params === "object" && typeof (params as Record<string, unknown>).protocolVersion === "string") {
		return (params as Record<string, string>).protocolVersion;
	}
	return "2025-03-26";
}

// ── GA4 Data API (báo cáo lượt truy cập trong /admin/) ───────────────────────
interface Ga4ServiceAccount {
	clientEmail: string;
	privateKey: string;
}

interface Ga4Config {
	propertyId: string;
	auth:
		| { type: "service_account"; serviceAccount: Ga4ServiceAccount }
		| { type: "refresh_token"; clientId: string; clientSecret: string; refreshToken: string };
}

type Ga4RangeKey = "7d" | "28d" | "90d";

const GA4_RANGES: Record<Ga4RangeKey, { label: string; currentStart: string; currentEnd: string; previousStart: string; previousEnd: string }> = {
	"7d": { label: "7 ngày qua", currentStart: "6daysAgo", currentEnd: "today", previousStart: "13daysAgo", previousEnd: "7daysAgo" },
	"28d": { label: "28 ngày qua", currentStart: "27daysAgo", currentEnd: "today", previousStart: "55daysAgo", previousEnd: "28daysAgo" },
	"90d": { label: "90 ngày qua", currentStart: "89daysAgo", currentEnd: "today", previousStart: "179daysAgo", previousEnd: "90daysAgo" },
};
const GA4_TOKEN_SCOPE = "https://www.googleapis.com/auth/analytics.readonly";
const GA4_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const GA4_REPORT_CACHE_MS = 5 * 60 * 1000;
const GA4_TOKEN_SKEW_MS = 60 * 1000;
const GA4_MAX_TOKEN_CACHE = 20;
const GA4_MAX_REPORT_CACHE = 60;
const GA4_OVERVIEW_METRICS = [
	{ name: "activeUsers" },
	{ name: "newUsers" },
	{ name: "sessions" },
	{ name: "screenPageViews" },
	{ name: "engagementRate" },
	{ name: "averageSessionDuration" },
];

const ga4TokenCache = new Map<string, { accessToken: string; expiresAt: number }>();
const ga4TokenInFlight = new Map<string, Promise<string>>();
const ga4DashboardCache = new Map<string, { expiresAt: number; data: Record<string, unknown> }>();

function ga4PropertyId(env: Env): string {
	const raw = (env.GA4_PROPERTY_ID || "").trim().replace(/^properties\//i, "");
	return /^\d+$/.test(raw) ? raw : "";
}

function parseGa4ServiceAccount(env: Env): Ga4ServiceAccount | null {
	const raw = (env.GA4_SERVICE_ACCOUNT_JSON || "").trim();
	if (raw) {
		try {
			const parsed = JSON.parse(raw) as { client_email?: unknown; private_key?: unknown };
			if (typeof parsed.client_email === "string" && typeof parsed.private_key === "string") {
				const clientEmail = parsed.client_email.trim();
				const privateKey = parsed.private_key.replace(/\\n/g, "\n").trim();
				if (clientEmail && privateKey.includes("PRIVATE KEY")) return { clientEmail, privateKey };
			}
		} catch {
			return null;
		}
	}
	const clientEmail = (env.GA4_CLIENT_EMAIL || "").trim();
	const privateKey = (env.GA4_PRIVATE_KEY || "").replace(/\\n/g, "\n").trim();
	if (clientEmail && privateKey.includes("PRIVATE KEY")) return { clientEmail, privateKey };
	return null;
}

function resolveGa4Config(env: Env): Ga4Config | null {
	const propertyId = ga4PropertyId(env);
	if (!propertyId) return null;
	const serviceAccount = parseGa4ServiceAccount(env);
	if (serviceAccount) return { propertyId, auth: { type: "service_account", serviceAccount } };
	const refreshToken = (env.GA4_REFRESH_TOKEN || "").trim();
	const clientId = (env.GA4_CLIENT_ID || "").trim();
	const clientSecret = (env.GA4_CLIENT_SECRET || "").trim();
	if (refreshToken && clientId && clientSecret) {
		return { propertyId, auth: { type: "refresh_token", clientId, clientSecret, refreshToken } };
	}
	return null;
}

function ga4AuthCacheKey(config: Ga4Config): string {
	return config.auth.type === "service_account"
		? `service-account:${config.auth.serviceAccount.clientEmail}`
		: `refresh-token:${config.auth.clientId}`;
}

function normalizeGa4Range(value: string | null): Ga4RangeKey {
	return value === "7d" || value === "90d" ? value : "28d";
}

function pemToDer(pem: string): ArrayBuffer {
	const body = pem
		.replace(/-----BEGIN [^-]+-----/g, "")
		.replace(/-----END [^-]+-----/g, "")
		.replace(/\s+/g, "");
	const decoded = fromBase64(body);
	const copy = new Uint8Array(decoded.byteLength);
	copy.set(decoded);
	return copy.buffer;
}

async function createGa4ServiceAccountAssertion(account: Ga4ServiceAccount): Promise<string> {
	const now = Math.floor(Date.now() / 1000);
	const header = toBase64Url(textEncoder.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
	const payload = toBase64Url(
		textEncoder.encode(
			JSON.stringify({
				iss: account.clientEmail,
				scope: GA4_TOKEN_SCOPE,
				aud: GA4_TOKEN_ENDPOINT,
				iat: now,
				exp: now + 3600,
			}),
		),
	);
	const unsigned = `${header}.${payload}`;
	let key: CryptoKey;
	try {
		key = await crypto.subtle.importKey(
			"pkcs8",
			pemToDer(account.privateKey),
			{ name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
			false,
			["sign"],
		);
	} catch {
		throw new HttpError(503, "GA4_SERVICE_ACCOUNT_JSON không hợp lệ: không đọc được private_key PKCS#8.", "ga4_config_error");
	}
	const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, textEncoder.encode(unsigned));
	return `${unsigned}.${toBase64Url(new Uint8Array(signature))}`;
}

async function exchangeGoogleToken(params: URLSearchParams): Promise<{ accessToken: string; expiresIn: number }> {
	let response: Response;
	try {
		response = await fetch(GA4_TOKEN_ENDPOINT, {
			method: "POST",
			headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
			body: params.toString(),
		});
	} catch (error) {
		throw new HttpError(
			502,
			`Không kết nối được Google OAuth: ${error instanceof Error ? error.message : String(error)}`,
			"ga4_auth_error",
		);
	}
	const text = await response.text();
	let data: any = null;
	try {
		data = text ? JSON.parse(text) : null;
	} catch {
		data = null;
	}
	if (!response.ok || typeof data?.access_token !== "string") {
		const detail = data?.error_description || data?.error?.message || data?.error || `HTTP ${response.status}`;
		const hint =
			response.status === 400 || response.status === 401
				? " Kiểm tra GA4_SERVICE_ACCOUNT_JSON còn hiệu lực và đã bật Google Analytics Data API."
				: "";
		throw new HttpError(502, `Không lấy được access token GA4: ${String(detail).slice(0, 300)}.${hint}`, "ga4_auth_error");
	}
	const expiresIn = Number(data.expires_in);
	return { accessToken: data.access_token, expiresIn: Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 3600 };
}

async function getGa4AccessToken(config: Ga4Config): Promise<string> {
	const key = ga4AuthCacheKey(config);
	const cached = ga4TokenCache.get(key);
	if (cached && cached.expiresAt > Date.now() + GA4_TOKEN_SKEW_MS) return cached.accessToken;

	// Gộp các yêu cầu đồng thời (9 báo cáo chạy song song) thành một lần đổi token.
	const pending = ga4TokenInFlight.get(key);
	if (pending) return pending;

	const task = (async (): Promise<string> => {
		let params: URLSearchParams;
		if (config.auth.type === "service_account") {
			const assertion = await createGa4ServiceAccountAssertion(config.auth.serviceAccount);
			params = new URLSearchParams({
				grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
				assertion,
			});
		} else {
			params = new URLSearchParams({
				grant_type: "refresh_token",
				client_id: config.auth.clientId,
				client_secret: config.auth.clientSecret,
				refresh_token: config.auth.refreshToken,
			});
		}
		const { accessToken, expiresIn } = await exchangeGoogleToken(params);
		ga4TokenCache.set(key, { accessToken, expiresAt: Date.now() + expiresIn * 1000 });
		if (ga4TokenCache.size > GA4_MAX_TOKEN_CACHE) {
			const now = Date.now();
			for (const [cacheKey, entry] of ga4TokenCache) {
				if (entry.expiresAt <= now) ga4TokenCache.delete(cacheKey);
			}
		}
		return accessToken;
	})();
	ga4TokenInFlight.set(key, task);
	try {
		return await task;
	} finally {
		ga4TokenInFlight.delete(key);
	}
}

async function ga4Request(env: Env, propertyId: string, method: "runReport" | "runRealtimeReport", body: unknown): Promise<any> {
	const config = resolveGa4Config(env);
	if (!config) {
		throw new HttpError(
			503,
			"Worker chưa cấu hình GA4 Data API. Cần GA4_PROPERTY_ID và GA4_SERVICE_ACCOUNT_JSON (hoặc GA4_REFRESH_TOKEN + GA4_CLIENT_ID + GA4_CLIENT_SECRET).",
			"ga4_not_configured",
		);
	}
	const accessToken = await getGa4AccessToken(config);
	let response: Response;
	try {
		response = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:${method}`, {
			method: "POST",
			headers: {
				Accept: "application/json",
				Authorization: `Bearer ${accessToken}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify(body),
		});
	} catch (error) {
		throw new HttpError(
			502,
			`Không kết nối được GA4 Data API: ${error instanceof Error ? error.message : String(error)}`,
			"ga4_api_error",
		);
	}
	const text = await response.text();
	let data: any = null;
	try {
		data = text ? JSON.parse(text) : null;
	} catch {
		data = null;
	}
	if (!response.ok) {
		const raw = data?.error?.message || text || `HTTP ${response.status}`;
		let message = `GA4 Data API lỗi ${response.status}: ${String(raw).slice(0, 300)}`;
		if (response.status === 403) {
			message +=
				" — kiểm tra đã thêm email service account vào property GA4 với quyền Viewer và bật Google Analytics Data API.";
		} else if (response.status === 401) {
			message += " — kiểm tra GA4_SERVICE_ACCOUNT_JSON / private key.";
		} else if (response.status === 404) {
			message += " — kiểm tra GA4_PROPERTY_ID có đúng mã số property không.";
		} else if (response.status === 429) {
			message += " — GA4 đang giới hạn tần suất, thử lại sau ít phút.";
		}
		throw new HttpError(502, message, "ga4_api_error");
	}
	return data ?? {};
}

function ga4Number(value: unknown): number {
	const parsed = typeof value === "number" ? value : Number.parseFloat(String(value ?? "0"));
	return Number.isFinite(parsed) ? parsed : 0;
}

function ga4Rows(report: any): any[] {
	return Array.isArray(report?.rows) ? report.rows : [];
}

function ga4DimensionValue(row: any, index: number): string {
	return String(row?.dimensionValues?.[index]?.value ?? "");
}

function ga4MetricIndex(report: any, name: string): number {
	const headers = Array.isArray(report?.metricHeaders) ? report.metricHeaders : [];
	return headers.findIndex((header: any) => header?.name === name);
}

function ga4RowNumber(row: any, metricIndex: number): number {
	if (metricIndex < 0) return 0;
	return ga4Number(row?.metricValues?.[metricIndex]?.value);
}

function ga4OverviewMetrics(report: any): Record<string, number> {
	const headers = Array.isArray(report?.metricHeaders) ? report.metricHeaders : [];
	const values = report?.rows?.[0]?.metricValues || report?.totals?.[0]?.metricValues || [];
	const metrics: Record<string, number> = {};
	headers.forEach((header: any, index: number) => {
		if (typeof header?.name === "string") metrics[header.name] = ga4Number(values[index]?.value);
	});
	return {
		activeUsers: Math.round(metrics.activeUsers || 0),
		newUsers: Math.round(metrics.newUsers || 0),
		sessions: Math.round(metrics.sessions || 0),
		screenPageViews: Math.round(metrics.screenPageViews || 0),
		engagementRate: metrics.engagementRate || 0,
		averageSessionDuration: metrics.averageSessionDuration || 0,
	};
}

function pruneGa4Caches(): void {
	if (ga4DashboardCache.size > GA4_MAX_REPORT_CACHE) {
		const now = Date.now();
		for (const [cacheKey, entry] of ga4DashboardCache) {
			if (entry.expiresAt <= now) ga4DashboardCache.delete(cacheKey);
		}
	}
}

async function loadGa4Dashboard(
	env: Env,
	config: Ga4Config,
	rangeKey: Ga4RangeKey,
	refresh: boolean,
): Promise<Record<string, unknown>> {
	const cacheKey = `${config.propertyId}:${ga4AuthCacheKey(config)}:${rangeKey}`;
	const cached = ga4DashboardCache.get(cacheKey);
	if (!refresh && cached && cached.expiresAt > Date.now()) {
		return { ...cached.data, cached: true };
	}

	const range = GA4_RANGES[rangeKey];
	const currentDateRange = [{ startDate: range.currentStart, endDate: range.currentEnd }];
	const previousDateRange = [{ startDate: range.previousStart, endDate: range.previousEnd }];
	const propertyId = config.propertyId;

	const [
		currentReport,
		previousReport,
		dailyReport,
		topPagesReport,
		channelsReport,
		devicesReport,
		countriesReport,
		realtimeTotalReport,
		realtimePagesReport,
	] = await Promise.all([
		ga4Request(env, propertyId, "runReport", { dateRanges: currentDateRange, metrics: GA4_OVERVIEW_METRICS }),
		ga4Request(env, propertyId, "runReport", { dateRanges: previousDateRange, metrics: GA4_OVERVIEW_METRICS }),
		ga4Request(env, propertyId, "runReport", {
			dateRanges: currentDateRange,
			dimensions: [{ name: "date" }],
			metrics: [{ name: "activeUsers" }, { name: "sessions" }, { name: "screenPageViews" }],
			orderBys: [{ dimension: { dimensionName: "date" } }],
		}),
		ga4Request(env, propertyId, "runReport", {
			dateRanges: currentDateRange,
			dimensions: [{ name: "pagePath" }, { name: "pageTitle" }],
			metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }],
			orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
			limit: 10,
		}),
		ga4Request(env, propertyId, "runReport", {
			dateRanges: currentDateRange,
			dimensions: [{ name: "sessionDefaultChannelGroup" }],
			metrics: [{ name: "sessions" }, { name: "activeUsers" }],
			orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
			limit: 8,
		}),
		ga4Request(env, propertyId, "runReport", {
			dateRanges: currentDateRange,
			dimensions: [{ name: "deviceCategory" }],
			metrics: [{ name: "activeUsers" }, { name: "sessions" }],
			orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
			limit: 4,
		}),
		ga4Request(env, propertyId, "runReport", {
			dateRanges: currentDateRange,
			dimensions: [{ name: "country" }],
			metrics: [{ name: "activeUsers" }, { name: "sessions" }],
			orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
			limit: 8,
		}),
		ga4Request(env, propertyId, "runRealtimeReport", { metrics: [{ name: "activeUsers" }] }),
		ga4Request(env, propertyId, "runRealtimeReport", {
			dimensions: [{ name: "unifiedScreenName" }],
			metrics: [{ name: "activeUsers" }],
			orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
			limit: 5,
		}),
	]);

	const dailyActiveIdx = ga4MetricIndex(dailyReport, "activeUsers");
	const dailySessionsIdx = ga4MetricIndex(dailyReport, "sessions");
	const dailyViewsIdx = ga4MetricIndex(dailyReport, "screenPageViews");
	const daily = ga4Rows(dailyReport).map((row: any) => ({
		date: ga4DimensionValue(row, 0),
		activeUsers: Math.round(ga4RowNumber(row, dailyActiveIdx)),
		sessions: Math.round(ga4RowNumber(row, dailySessionsIdx)),
		screenPageViews: Math.round(ga4RowNumber(row, dailyViewsIdx)),
	}));

	const topPagesViewsIdx = ga4MetricIndex(topPagesReport, "screenPageViews");
	const topPagesUsersIdx = ga4MetricIndex(topPagesReport, "activeUsers");
	const topPages = ga4Rows(topPagesReport).map((row: any) => ({
		path: ga4DimensionValue(row, 0) || "(không rõ)",
		title: ga4DimensionValue(row, 1),
		views: Math.round(ga4RowNumber(row, topPagesViewsIdx)),
		users: Math.round(ga4RowNumber(row, topPagesUsersIdx)),
	}));

	const channelsSessionsIdx = ga4MetricIndex(channelsReport, "sessions");
	const channelsUsersIdx = ga4MetricIndex(channelsReport, "activeUsers");
	const channels = ga4Rows(channelsReport).map((row: any) => ({
		channel: ga4DimensionValue(row, 0) || "(không xác định)",
		sessions: Math.round(ga4RowNumber(row, channelsSessionsIdx)),
		users: Math.round(ga4RowNumber(row, channelsUsersIdx)),
	}));

	const devicesUsersIdx = ga4MetricIndex(devicesReport, "activeUsers");
	const devicesSessionsIdx = ga4MetricIndex(devicesReport, "sessions");
	const devices = ga4Rows(devicesReport).map((row: any) => ({
		device: ga4DimensionValue(row, 0) || "(không xác định)",
		users: Math.round(ga4RowNumber(row, devicesUsersIdx)),
		sessions: Math.round(ga4RowNumber(row, devicesSessionsIdx)),
	}));

	const countriesUsersIdx = ga4MetricIndex(countriesReport, "activeUsers");
	const countriesSessionsIdx = ga4MetricIndex(countriesReport, "sessions");
	const countries = ga4Rows(countriesReport).map((row: any) => ({
		country: ga4DimensionValue(row, 0) || "(không xác định)",
		users: Math.round(ga4RowNumber(row, countriesUsersIdx)),
		sessions: Math.round(ga4RowNumber(row, countriesSessionsIdx)),
	}));

	const realtimeTotalIdx = ga4MetricIndex(realtimeTotalReport, "activeUsers");
	const realtimeActive = Math.round(ga4RowNumber(ga4Rows(realtimeTotalReport)[0], realtimeTotalIdx));
	const realtimePagesUsersIdx = ga4MetricIndex(realtimePagesReport, "activeUsers");
	const realtimePages = ga4Rows(realtimePagesReport).map((row: any) => ({
		page: ga4DimensionValue(row, 0) || "(không rõ)",
		users: Math.round(ga4RowNumber(row, realtimePagesUsersIdx)),
	}));

	const data: Record<string, unknown> = {
		ok: true,
		cached: false,
		range: rangeKey,
		rangeLabel: range.label,
		generatedAt: new Date().toISOString(),
		propertyId,
		current: ga4OverviewMetrics(currentReport),
		previous: ga4OverviewMetrics(previousReport),
		daily,
		topPages,
		channels,
		devices,
		countries,
		realtime: { activeUsers: realtimeActive, topPages: realtimePages },
	};
	ga4DashboardCache.set(cacheKey, { expiresAt: Date.now() + GA4_REPORT_CACHE_MS, data });
	pruneGa4Caches();
	return data;
}

async function handleGa4Analytics(request: Request, env: Env, url: URL): Promise<Response> {
	if (request.method !== "GET") return errorJson(405, "Chỉ hỗ trợ GET.", "method_not_allowed", { allow: ["GET"] });
	if (!(await requireAdmin(request, env))) return errorJson(401, "Chưa đăng nhập phiên quản trị.", "unauthorized");
	const config = resolveGa4Config(env);
	if (!config) {
		return errorJson(
			503,
			"Worker chưa cấu hình GA4 Data API. Cần GA4_PROPERTY_ID và GA4_SERVICE_ACCOUNT_JSON (hoặc GA4_REFRESH_TOKEN + GA4_CLIENT_ID + GA4_CLIENT_SECRET).",
			"ga4_not_configured",
			{ required: ["GA4_PROPERTY_ID", "GA4_SERVICE_ACCOUNT_JSON"] },
		);
	}
	const rangeKey = normalizeGa4Range(url.searchParams.get("range"));
	const refresh = url.searchParams.get("refresh") === "1";
	try {
		const data = await loadGa4Dashboard(env, config, rangeKey, refresh);
		return json(data);
	} catch (error) {
		if (error instanceof HttpError) {
			const code = typeof error.details === "string" ? error.details : "ga4_api_error";
			return errorJson(error.status, error.message, code);
		}
		return errorJson(502, `Lỗi GA4: ${error instanceof Error ? error.message : String(error)}`, "ga4_api_error");
	}
}

// ── Auth routes ──────────────────────────────────────────────────────────────
async function handleLogin(request: Request, env: Env): Promise<Response> {
	const config = adminConfigured(env);
	if (!config.password || !config.session) {
		return errorJson(503, "Worker chưa cấu hình ADMIN_PASSWORD và SESSION_SECRET.", "auth_not_configured");
	}
	const contentType = request.headers.get("Content-Type") || "";
	if (!contentType.toLowerCase().includes("application/json")) {
		return errorJson(415, "Content-Type phải là application/json.", "unsupported_media_type");
	}
	const rate = checkLoginRateLimit(request);
	if (rate.limited) {
		return errorJson(429, "Đã thử sai quá nhiều lần. Vui lòng đợi rồi thử lại.", "too_many_attempts", {}, );
	}
	let body: Record<string, unknown>;
	try {
		body = await parseJsonBody(request);
	} catch (error) {
		if (error instanceof HttpError) return errorJson(error.status, error.message, "invalid_request");
		throw error;
	}
	const password = typeof body.password === "string" ? body.password : "";
	if (!password || !(await secureEqual(password, env.ADMIN_PASSWORD || ""))) {
		recordLoginFailure(request);
		return json({ ok: false, error: { code: "invalid_credentials", message: "Mật khẩu không đúng." } }, 401, {
			"X-RateLimit-Limit": String(LOGIN_MAX_ATTEMPTS),
		});
	}
	clearLoginFailures(request);
	const { token, expiresAt } = await createSessionToken(env);
	const maxAge = ttlSeconds(env);
	return json(
		{ ok: true, authenticated: true, expiresAt },
		200,
		{ "Set-Cookie": sessionCookie(token, maxAge, request) },
	);
}

async function handleGithubProxy(request: Request, env: Env, url: URL): Promise<Response> {
	if (!(await verifySession(request, env))) return errorJson(401, "Chưa đăng nhập phiên quản trị.", "unauthorized");
	if (!env.GITHUB_TOKEN) return errorJson(503, "Worker chưa cấu hình GITHUB_TOKEN.", "github_not_configured");
	if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(request.method)) return errorJson(405, "Method không được hỗ trợ.", "method_not_allowed");
	if (request.method !== "GET" && !isSameOriginRequest(request)) return errorJson(403, "Yêu cầu khác origin bị từ chối.", "csrf_blocked");
	const path = `${url.pathname.replace(/^\/api\/github/, "")}${url.search}`;
	if (!path || path === "/") return errorJson(400, "Thiếu đường dẫn GitHub API.", "bad_request");
	const rawBody = request.method === "GET" || request.method === "HEAD" ? undefined : await request.text();
	const response = await githubRequest(env, request.method, path, undefined, rawBody);
	const headers = new Headers(SECURITY_HEADERS);
	const contentType = response.headers.get("Content-Type");
	if (contentType) headers.set("Content-Type", contentType);
	const accepted = response.headers.get("x-accepted-github-permissions");
	if (accepted) headers.set("x-accepted-github-permissions", accepted);
	const remaining = response.headers.get("x-ratelimit-remaining");
	if (remaining) headers.set("x-ratelimit-remaining", remaining);
	return new Response(await response.arrayBuffer(), { status: response.status, headers });
}

async function handlePostsApi(request: Request, env: Env, url: URL, slugParam: string | null): Promise<Response> {
	const isBearer = await requireBearer(request, env);
	const session = isBearer ? null : await verifySession(request, env);
	if (!isBearer && !session) return errorJson(401, "Thiếu hoặc sai Bearer API key (hoặc chưa đăng nhập).", "unauthorized");
	if (!env.GITHUB_TOKEN) return errorJson(503, "Worker chưa cấu hình GITHUB_TOKEN.", "github_not_configured");
	if (!isBearer && request.method !== "GET" && !isSameOriginRequest(request)) {
		return errorJson(403, "Yêu cầu khác origin bị từ chối.", "csrf_blocked");
	}
	try {
		if (request.method === "GET" && !slugParam) {
			let posts = await listPosts(env);
			const total = posts.length;
			const status = url.searchParams.get("status") || "";
			if (status === "draft" || status === "published") {
				posts = posts.filter((post) => (status === "draft" ? post.draft === true : post.draft === false));
			}
			const category = (url.searchParams.get("category") || "").trim().toLowerCase();
			if (category) posts = posts.filter((post) => String(post.category || "").toLowerCase() === category);
			const tag = (url.searchParams.get("tag") || "").trim().toLowerCase();
			if (tag) posts = posts.filter((post) => Array.isArray(post.tags) && post.tags.some((item) => String(item).toLowerCase() === tag));
			const offsetRaw = Number.parseInt(url.searchParams.get("offset") || "0", 10);
			const offset = Number.isFinite(offsetRaw) && offsetRaw > 0 ? offsetRaw : 0;
			const limitRaw = Number.parseInt(url.searchParams.get("limit") || "", 10);
			const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : null;
			const page = limit ? posts.slice(offset, offset + limit) : posts.slice(offset);
			return json({ ok: true, total, matched: posts.length, offset, limit, count: page.length, posts: page });
		}
		if (request.method === "GET" && slugParam) {
			const slug = assertSlug(slugParam);
			const existing = await getPostFile(env, slug);
			if (!existing) return errorJson(404, `Không tìm thấy bài "${slug}".`, "not_found");
			return json({ ok: true, ...postSummary(slug, existing.parsed.data), body: existing.parsed.body, raw: existing.raw });
		}
		if (request.method === "POST" && !slugParam) {
			const input = await parseJsonBody(request);
			const result = await createPost(env, input);
			return json(result, 201);
		}
		if ((request.method === "PUT" || request.method === "PATCH") && slugParam) {
			const input = await parseJsonBody(request);
			const result = await updatePost(env, slugParam, input);
			return json(result);
		}
		if (request.method === "DELETE" && slugParam) {
			const result = await deletePost(env, slugParam);
			return json(result);
		}
		return errorJson(405, "Method không được hỗ trợ cho endpoint này.", "method_not_allowed", { allow: ["GET", "POST", "PUT", "PATCH", "DELETE"] });
	} catch (error) {
		if (error instanceof HttpError) {
			return json({ ok: false, error: { code: error.status === 404 ? "not_found" : error.status === 409 ? "conflict" : "request_failed", message: error.message } }, error.status);
		}
		return errorJson(502, `Lỗi GitHub API: ${error instanceof Error ? error.message : String(error)}`, "github_error");
	}
}

async function handleRequest(request: Request, env: Env): Promise<Response> {
	const url = new URL(request.url);
	const pathname = url.pathname;
	if (!pathname.startsWith("/api/")) {
		if (env.ASSETS) return env.ASSETS.fetch(request);
		return errorJson(404, "Not found", "not_found");
	}
	if (pathname === "/api/health") {
		const config = adminConfigured(env);
		return json({
			ok: true,
			service: "huong-digi-admin-api",
			version: "1.1.0",
			auth: config.password && config.session ? "password-session" : "unconfigured",
			github: config.github,
			apiKey: config.apiKey,
			mcp: config.apiKey && config.github,
			ga4: config.ga4,
			methods: {
				login: "/api/auth/login",
				session: "/api/auth/session",
				logout: "/api/auth/logout",
				github: "/api/github/*",
				posts: "/api/posts",
				mcp: "/api/mcp",
				analytics: "/api/analytics/ga4",
			},
		});
	}
	if (pathname === "/api/auth/login") {
		if (request.method !== "POST") return errorJson(405, "Chỉ hỗ trợ POST.", "method_not_allowed", { allow: ["POST"] });
		return handleLogin(request, env);
	}
	if (pathname === "/api/auth/session") {
		if (request.method !== "GET") return errorJson(405, "Chỉ hỗ trợ GET.", "method_not_allowed", { allow: ["GET"] });
		const session = await verifySession(request, env);
		const config = adminConfigured(env);
		return json({
			ok: true,
			configured: config.password && config.session,
			authenticated: Boolean(session),
			expiresAt: session?.exp ?? null,
		});
	}
	if (pathname === "/api/auth/logout") {
		if (request.method !== "POST") return errorJson(405, "Chỉ hỗ trợ POST.", "method_not_allowed", { allow: ["POST"] });
		if (!isSameOriginRequest(request)) return errorJson(403, "Yêu cầu khác origin bị từ chối.", "csrf_blocked");
		return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie(request) });
	}
	if (pathname.startsWith("/api/github/") || pathname === "/api/github") {
		return handleGithubProxy(request, env, url);
	}
	if (pathname === "/api/posts" || pathname.startsWith("/api/posts/")) {
		const slugParam = pathname === "/api/posts" ? null : decodeURIComponent(pathname.slice("/api/posts/".length).replace(/\/+$/, ""));
		return handlePostsApi(request, env, url, slugParam);
	}
	if (pathname === "/api/analytics/ga4" || pathname === "/api/analytics/ga4/") return handleGa4Analytics(request, env, url);
	if (pathname === "/api/mcp") return handleMcp(request, env);
	if (pathname.startsWith("/api/")) {
		// Các endpoint tĩnh khác của site (vd /api/allPostMeta.json) vẫn phục vụ từ ASSETS.
		if (env.ASSETS) return env.ASSETS.fetch(request);
		return errorJson(404, "API endpoint không tồn tại.", "not_found");
	}
	return json({ ok: true });
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		try {
			return await handleRequest(request, env);
		} catch (error) {
			if (error instanceof HttpError) return errorJson(error.status, error.message, "request_failed");
			return errorJson(500, `Lỗi máy chủ: ${error instanceof Error ? error.message : String(error)}`, "internal_error");
		}
	},
};
