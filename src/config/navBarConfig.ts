import {
	type NavBarConfig,
	type NavBarLink,
	type NavBarSearchConfig,
	NavBarSearchMethod,
} from "../types/navBarConfig";

// ============================================================================
// 导航栏配置 - 根据顺序动态生成导航栏链接
// NavBar Configuration - Dynamically generate navigation bar links based on order
// ============================================================================
const getDynamicNavBarConfig = (): NavBarConfig => {
	const links: NavBarLink[] = [
		{ name: "Trang chủ", url: "/", icon: "material-symbols:home" },
		{ name: "Blog", url: "/blog/", icon: "material-symbols:article" },
		{
			name: "Dự án",
			url: "#",
			icon: "material-symbols:rocket-launch",
			children: [
				{
					name: "Tổng hợp",
					url: "/projects/",
					icon: "material-symbols:dashboard-rounded",
					pageKey: "projects",
				},
				{
					name: "Tool",
					url: "/projects/tool/",
					icon: "material-symbols:build-rounded",
					pageKey: "projects",
				},
			],
		},
		{
			name: "Khám phá",
			url: "#",
			icon: "material-symbols:explore",
			children: [
				{ name: "Lưu trữ", url: "/archive/", icon: "material-symbols:archive" },
				{ name: "Chuyên mục", url: "/categories/", icon: "material-symbols:folder-open-rounded" },
				{ name: "Thẻ", url: "/tags/", icon: "material-symbols:tag-rounded" },
			],
		},
		{ name: "Giới thiệu", url: "/about/", icon: "material-symbols:person" },
		{ name: "Liên hệ", url: "/lien-he/", icon: "material-symbols:mail" },
		{ name: "Tải CV", url: "/cv-huong-nguyen.pdf", icon: "fa7-solid:file-arrow-down" },
	];
	return { links } as NavBarConfig;
};

// 导航搜索配置
export const navBarSearchConfig: NavBarSearchConfig = {
	method: NavBarSearchMethod.PageFind,
};

// ============================================================================
// 链接预设 - 可自由自定义导航栏链接的名称、图标和URL
// Link Presets - Allows free customization of the name, icon, and URL of navigation bar links
// ============================================================================
export const LinkPresets: Record<string, NavBarLink> = {
	Home: {
		name: "Trang chủ",
		url: "/",
		icon: "material-symbols:home",
	},
	Archive: {
		name: "Lưu trữ",
		url: "/archive/",
		icon: "material-symbols:archive",
	},
	Categories: {
		name: "Chuyên mục",
		url: "/categories/",
		icon: "material-symbols:folder-open-rounded",
	},
	Tags: {
		name: "Thẻ",
		url: "/tags/",
		icon: "material-symbols:tag-rounded",
	},
	Series: {
		name: "系列",
		url: "/series/",
		icon: "material-symbols:layers",
	},
	Friends: {
		name: "友链",
		url: "/friends/",
		icon: "material-symbols:link-2-rounded",
		pageKey: "friends",
	},
	Guestbook: {
		name: "留言",
		url: "/guestbook/",
		icon: "material-symbols:chat",
		pageKey: "guestbook",
	},
	Dynamic: {
		name: "动态",
		url: "/dynamic/",
		icon: "material-symbols:forum-rounded",
		pageKey: "dynamic",
	},
	Projects: {
		name: "Dự án",
		url: "/projects/",
		icon: "material-symbols:rocket-launch",
		pageKey: "projects",
	},
	Gallery: {
		name: "相册",
		url: "/gallery/",
		icon: "material-symbols:photo-library",
		pageKey: "gallery",
	},
	Booknav: {
		name: "书签导航",
		url: "/booknav/",
		icon: "material-symbols:bookmarks",
		pageKey: "booknav",
	},
	Bilibili: {
		name: "哔哩哔哩",
		url: "/bilibili/",
		icon: "fa7-brands:bilibili",
		pageKey: "bilibili",
	},
	Bangumi: {
		name: "番组计划",
		url: "/bangumi/",
		icon: "material-symbols:movie",
		pageKey: "bangumi",
	},
	VNDB: {
		name: "VNDB",
		url: "/vndb/",
		icon: "material-symbols:chrome-reader-mode-rounded",
		pageKey: "vndb",
	},
	MAL: {
		name: "AnimeList",
		url: "/myanimelist/",
		icon: "material-symbols:menu-book",
		pageKey: "mal",
	},
	Sponsor: {
		name: "打赏",
		url: "/sponsor/",
		icon: "material-symbols:favorite",
		pageKey: "sponsor",
	},
	About: {
		name: "Giới thiệu",
		url: "/about/",
		icon: "material-symbols:person",
	},
};

export const navBarConfig: NavBarConfig = getDynamicNavBarConfig();
