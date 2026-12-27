import siteContent from "@/data/siteContent.json";
import type { ProfileConfig } from "../types/profileConfig";
import { contactProfileLinks } from "./contactConfig";

export const profileConfig: ProfileConfig = {
	avatar: siteContent.profile.avatar,
	name: siteContent.profile.name,
	bio: `${siteContent.profile.titleFull} · ${siteContent.profile.location}`,
	links: [
		...contactProfileLinks,
		{
			name: "Tải CV",
			icon: "fa7-solid:file-arrow-down",
			url: "/cv-huong-nguyen.pdf",
			showName: false,
		},
	],
};
