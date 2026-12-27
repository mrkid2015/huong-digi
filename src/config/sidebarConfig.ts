import type { SidebarLayoutConfig } from "../types/sidebarConfig";

/**
 * Cấu hình bố cục sidebar.
 *
 * - Desktop (≥768px, cột trái; ≥1280px hiện cả hai cột nếu position = "both"):
 *   - Cột trái: hồ sơ, thông báo, thống kê, lịch + heatmap.
 *   - Cột phải: danh mục, thẻ, mục lục bài viết (chỉ ở trang chi tiết bài).
 * - Mobile (<768px): toàn bộ sidebar bị ẩn bởi grid (layout-base.css).
 *   Hồ sơ gọn (MobileProfileCard) hiển thị ngay sau banner ở trang chủ;
 *   không lặp lại thống kê/lịch/heatmap hay hồ sơ dài ở cuối trang.
 */
export const sidebarLayoutConfig: SidebarLayoutConfig = {
	enable: true,

	position: "both",

	tabletSidebar: "left",

	hideSidebarOnPostPage: false,

	noSidebarContentWidth: 0.6,

	leftComponents: [
		{
			type: "profile",
			enable: true,
			position: "top",
			showOnPostPage: true,
		},
		{
			type: "announcement",
			enable: true,
			position: "top",
			showOnPostPage: true,
		},
		{
			type: "stats",
			enable: true,
			position: "top",
			showOnPostPage: false,
		},
		{
			type: "calendar",
			enable: true,
			showTitle: false,
			position: "sticky",
			showOnPostPage: false,
			specificConfig: {
				calendar: {
					showHeatmap: true,
				},
			},
		},
	],

	rightComponents: [
		{
			type: "categories",
			enable: true,
			position: "sticky",
			showOnPostPage: true,
			specificConfig: {
				collapseThreshold: 5,
			},
		},
		{
			type: "tags",
			enable: true,
			position: "sticky",
			showOnPostPage: true,
			specificConfig: {
				collapseThreshold: 10,
			},
		},
		{
			type: "sidebarToc",
			enable: true,
			position: "sticky",
			showOnPostPage: true,
			hideOnNonPostPage: true,
		},
	],

	// Mobile: hồ sơ gọn đã render ngay sau banner; không lặp widget ở cuối trang.
	mobileBottomComponents: [],
};
