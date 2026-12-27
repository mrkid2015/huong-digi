import { getSortedPosts } from "@utils/content-utils";
import { url } from "@utils/url-utils";
import type { APIRoute } from "astro";
import { siteConfig } from "@/config";

export const prerender = true;

const RECENT_POSTS_COUNT = 20;

const KEY_PAGES = [
	{ label: "Trang chủ", path: "/", desc: "Hồ sơ nghề nghiệp của Hướng Nguyễn — Digital Marketer tại ECO AGRO VN." },
	{ label: "Dự án", path: "/projects/", desc: "Case study và dự án tiêu biểu: ECO Sầu Riêng, hệ thống AI/tự động hoá nội bộ, Hay Ho Marketing." },
	{ label: "Blog", path: "/blog/", desc: "Ghi chép thực tế về marketing, xây kênh, AI và dữ liệu." },
	{ label: "Giới thiệu", path: "/about/", desc: "Định vị, kinh nghiệm, kỹ năng, nghiên cứu và học vấn của Hướng Nguyễn." },
	{ label: "Liên hệ", path: "/lien-he/", desc: "Email, điện thoại, Zalo, Facebook, LinkedIn và YouTube." },
	{ label: "Công cụ", path: "/tools/", desc: "Công cụ online miễn phí chạy ngay trên trình duyệt." },
	{ label: "CV", path: "/cv-huong-nguyen.pdf", desc: "CV PDF của Hướng Nguyễn — Digital Marketer." },
];

export const GET: APIRoute = async ({ site }) => {
	const base = site ?? new URL(siteConfig.site_url);
	const abs = (path: string) => new URL(url(path), base).href;

	const posts = await getSortedPosts();
	const recentPosts = posts.slice(0, RECENT_POSTS_COUNT);

	const lines: string[] = [
		`# ${siteConfig.title} — Digital Marketer`,
		`> ${siteConfig.description || siteConfig.subtitle || ""}`,
		"",
		"## Trang chính",
	];
	for (const page of KEY_PAGES) {
		lines.push(
			page.desc
				? `- [${page.label}](${abs(page.path)}): ${page.desc}`
				: `- [${page.label}](${abs(page.path)})`,
		);
	}
	lines.push("", "## Bài viết mới");
	for (const post of recentPosts) {
		const link = abs(`/posts/${post.id}/`);
		const desc = post.data.description || "";
		lines.push(
			desc
				? `- [${post.data.title}](${link}): ${desc}`
				: `- [${post.data.title}](${link})`,
		);
	}

	const body = `${lines.join("\n")}\n`;
	// BOM để trình soạn thảo/trình duyệt nhận đúng UTF-8 tiếng Việt.
	return new Response(`\uFEFF${body}`, {
		headers: { "Content-Type": "text/plain; charset=utf-8" },
	});
};
