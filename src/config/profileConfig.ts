import type { ProfileConfig } from "../types/profileConfig";
import { contactProfileLinks } from "./contactConfig";

export const profileConfig: ProfileConfig = {
	// [CẦN ANH CHỐT: ẢNH CHÂN DUNG] Thay file này bằng ảnh thật khi anh sẵn sàng.
	avatar: "/assets/images/huong/avatar-huong-nguyen.webp",
	name: "Hướng Nguyễn",
	bio: "Marketing Manager tại ECO AGRO VN · Cần Thơ · Xây kênh. Xây công cụ. Đo bằng kết quả.",
	links: [
		...contactProfileLinks,
		{
			name: "Tải CV",
			icon: "fa7-solid:file-arrow-down",
			url: "/cv-huong-nguyen.pdf",
			showName: false,
		},
		{
			name: "RSS",
			icon: "fa7-solid:rss",
			url: "/rss/",
			showName: false,
		},
	],
};
