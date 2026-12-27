/**
 * Thông tin liên hệ lấy từ src/data/siteContent.json.
 * Không hiển thị kênh rỗng/placeholder; nút nào không hợp lệ sẽ bị ẩn.
 */
import siteContent from "@/data/siteContent.json";

type ContactConfig = {
	email: string;
	phone: string;
	zalo: string;
	facebook: string;
	youtube: string;
	linkedin: string;
};

export const contactConfig: ContactConfig = {
	email: siteContent.contact.email,
	phone: siteContent.contact.phone,
	zalo: siteContent.contact.zalo,
	facebook: siteContent.contact.facebook,
	youtube: siteContent.contact.youtube,
	linkedin: siteContent.contact.linkedin,
};

/** Fanpage công ty (không phải Facebook cá nhân). */
export const companyFacebookUrl: string = siteContent.contact.facebookFanpage;
/** TikTok của Hay Ho Marketing — chỉ dùng trong case study Hay Ho. */
export const hayHoTiktokUrl: string = siteContent.contact.hayHoTiktok;
export const doiUrl: string = siteContent.contact.doi;

export type ContactKey = keyof typeof contactConfig;

function isValidEmail(value: string): boolean {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function isValidPhone(value: string): boolean {
	return /^0\d{9}$/.test(value.replace(/[\s.-]/g, ""));
}

function isValidHttpsUrl(value: string): boolean {
	try {
		return new URL(value.trim()).protocol === "https:";
	} catch {
		return false;
	}
}

function isValidZalo(value: string): boolean {
	return /^https:\/\/zalo\.me\/84\d{9}$/.test(value.trim());
}

function formatDisplayValue(key: ContactKey, value: string): string {
	const v = value.trim();
	if (key === "phone") {
		const digits = v.replace(/[\s.-]/g, "");
		return digits.replace(/^(\d{4})(\d{3})(\d{3})$/, "$1 $2 $3");
	}
	if (key === "email") return v;
	if (key === "zalo") return "Kết nối qua Zalo";
	if (key === "facebook") return "facebook.com/huongnguyenk2";
	if (key === "linkedin") return "linkedin.com/in/nguyenhuong-k2";
	if (key === "youtube") return "youtube.com/@topboltbaron";
	return v.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
}

export interface ContactEntry {
	key: ContactKey;
	label: string;
	icon: string;
	rawValue: string;
	displayValue: string;
	isReady: boolean;
	url: string | null;
}

const CONTACT_META: Record<ContactKey, { label: string; icon: string }> = {
	email: { label: "Email", icon: "fa7-solid:envelope" },
	phone: { label: "Điện thoại", icon: "fa7-solid:phone" },
	zalo: { label: "Zalo", icon: "fa7-solid:comment-dots" },
	facebook: { label: "Facebook cá nhân", icon: "fa7-brands:facebook" },
	youtube: { label: "YouTube", icon: "fa7-brands:youtube" },
	linkedin: { label: "LinkedIn", icon: "fa7-brands:linkedin-in" },
};

function resolveContact(key: ContactKey): ContactEntry {
	const rawValue = contactConfig[key] ?? "";
	const value = rawValue.trim();
	let url: string | null = null;
	if (key === "email" && isValidEmail(value)) url = `mailto:${value}`;
	if (key === "phone" && isValidPhone(value)) {
		url = `tel:${value.replace(/[\s.-]/g, "")}`;
	}
	if (key === "zalo" && isValidZalo(value)) url = value;
	if (
		(key === "facebook" ||
			key === "youtube" ||
			key === "linkedin") &&
		isValidHttpsUrl(value)
	) {
		url = value;
	}
	return {
		key,
		label: CONTACT_META[key].label,
		icon: CONTACT_META[key].icon,
		rawValue,
		displayValue: url ? formatDisplayValue(key, value) : "",
		isReady: url !== null,
		url,
	};
}

const CONTACT_ORDER: ContactKey[] = [
	"zalo",
	"email",
	"phone",
	"facebook",
	"youtube",
	"linkedin",
];

export const contactEntries: ContactEntry[] = CONTACT_ORDER.map(resolveContact);
export const readyContactEntries: ContactEntry[] = contactEntries.filter(
	(entry) => entry.isReady && entry.url,
);

export interface ContactLink {
	name: string;
	icon: string;
	url: string;
	showName: boolean;
}

export const contactProfileLinks: ContactLink[] = readyContactEntries.map(
	(entry) => ({
		name: entry.label,
		icon: entry.icon,
		url: entry.url as string,
		showName: false,
	}),
);

export const contactBannerLinks: ContactLink[] = readyContactEntries.map(
	(entry) => ({
		name: entry.label,
		icon: entry.icon,
		url: entry.url as string,
		showName: false,
	}),
);

/**
 * sameAs chỉ gồm profile cá nhân đã xác nhận (không gồm Zalo, email, fanpage công ty).
 */
export const contactSameAs: string[] = readyContactEntries
	.filter(
		(entry) =>
			entry.key === "facebook" ||
			entry.key === "youtube" ||
			entry.key === "linkedin",
	)
	.map((entry) => entry.url as string);
