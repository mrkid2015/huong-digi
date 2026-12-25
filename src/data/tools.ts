export interface ToolItem {
	/** Đường dẫn trang giới thiệu/SEO của tool: /tools/<slug>/ */
	slug: string;
	/** Tên ngắn hiển thị ở danh sách và tiêu đề trang. */
	name: string;
	/** Tiêu đề SEO (không kèm tên site). */
	seoTitle: string;
	/** Mô tả ngắn 1 dòng cho danh sách. */
	summary: string;
	/** Meta description + schema cho trang tool. */
	description: string;
	icon: string;
	/** Thư mục app tĩnh chứa tool (đặt trong public/tools/apps/...). */
	appPath: string;
	keywords: string[];
	features: string[];
	updated: string;
}

export const tools: ToolItem[] = [
	{
		slug: "gop-anh-thanh-pdf",
		name: "Gộp / Tách PDF & Ảnh",
		seoTitle: "Gộp ảnh thành PDF & tách PDF online miễn phí",
		summary: "Gộp ảnh, PDF thành một file; tách trang, xoay, cắt ngay trên trình duyệt.",
		description:
			"Công cụ gộp ảnh thành PDF và tách PDF online miễn phí: ghép nhiều ảnh JPG, PNG, WebP hoặc file PDF thành một PDF, tách trang, xoay, cắt và đổi thứ tự. Xử lý ngay trên trình duyệt, không tải file lên máy chủ.",
		icon: "material-symbols:picture-as-pdf-rounded",
		appPath: "/tools/apps/gop-anh-thanh-pdf/",
		keywords: [
			"gộp ảnh thành PDF",
			"ghép ảnh thành PDF",
			"gộp PDF online",
			"tách PDF online",
			"chuyển ảnh sang PDF",
			"công cụ PDF miễn phí",
		],
		features: [
			"Gộp nhiều ảnh và PDF thành một file",
			"Tách trang, xoay, cắt, đổi thứ tự",
			"Không upload file lên máy chủ",
		],
		updated: "2026-12-25",
	},
];

export function getTool(slug: string): ToolItem | undefined {
	return tools.find((tool) => tool.slug === slug);
}
