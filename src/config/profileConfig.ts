import siteContent from "@/data/siteContent.json";
import type { ProfileConfig } from "../types/profileConfig";
import { contactProfileLinks } from "./contactConfig";

export const profileConfig: ProfileConfig = {
	// Ảnh đại diện cho trang cá nhân (đổi trong src/data/siteContent.json hoặc /admin/).
	avatar: siteContent.profile.avatar,
	name: siteContent.profile.name,
	bio: siteContent.profile.bioLines.join(" · "),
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
