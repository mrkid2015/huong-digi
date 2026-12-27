import {
	type NavBarConfig,
	type NavBarLink,
	type NavBarSearchConfig,
	NavBarSearchMethod,
} from "../types/navBarConfig";

// Menu chính gọn: Trang chủ, Dự án, Blog, Giới thiệu, Liên hệ, Tải CV.
// Archive / chuyên mục / thẻ / công cụ nằm trong menu phụ "Khám phá".
const getDynamicNavBarConfig = (): NavBarConfig => {
	const links: NavBarLink[] = [
		{ name: "Trang chủ", url: "/", icon: "material-symbols:home" },
		{ name: "Dự án", url: "/projects/", icon: "material-symbols:rocket-launch" },
		{ name: "Blog", url: "/blog/", icon: "material-symbols:article" },
		{ name: "Giới thiệu", url: "/about/", icon: "material-symbols:person" },
		{ name: "Liên hệ", url: "/lien-he/", icon: "material-symbols:mail" },
		{ name: "Tải CV", url: "/cv-huong-nguyen.pdf", icon: "fa7-solid:file-arrow-down" },
		{
			name: "Khám phá",
			url: "#",
			icon: "material-symbols:explore",
			children: [
				{ name: "Lưu trữ", url: "/archive/", icon: "material-symbols:archive" },
				{ name: "Chuyên mục", url: "/categories/", icon: "material-symbols:folder-open-rounded" },
				{ name: "Thẻ", url: "/tags/", icon: "material-symbols:tag-rounded" },
				{ name: "Công cụ", url: "/tools/", icon: "material-symbols:build-rounded" },
			],
		},
	];
	return { links } as NavBarConfig;
};

export const navBarSearchConfig: NavBarSearchConfig = {
	method: NavBarSearchMethod.PageFind,
};

export const LinkPresets: Record<string, NavBarLink> = {
	Home: { name: "Trang chủ", url: "/", icon: "material-symbols:home" },
	Archive: { name: "Lưu trữ", url: "/archive/", icon: "material-symbols:archive" },
	Categories: { name: "Chuyên mục", url: "/categories/", icon: "material-symbols:folder-open" },
	Tags: { name: "Thẻ", url: "/tags/", icon: "material-symbols:tag-rounded" },
	Projects: { name: "Dự án", url: "/projects/", icon: "material-symbols:rocket-launch", pageKey: "projects" },
	Tools: { name: "Công cụ", url: "/tools/", icon: "material-symbols:build-rounded" },
	Blog: { name: "Blog", url: "/blog/", icon: "material-symbols:article" },
	About: { name: "Giới thiệu", url: "/about/", icon: "material-symbols:person" },
	Contact: { name: "Liên hệ", url: "/lien-he/", icon: "material-symbols:mail" },
	CV: { name: "Tải CV", url: "/cv-huong-nguyen.pdf", icon: "fa7-solid:file-arrow-down" },
};

export const navBarConfig: NavBarConfig = getDynamicNavBarConfig();
