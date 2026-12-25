/**
 * ============================================================
 * THÔNG TIN LIÊN HỆ — ĐỌC TỪ src/data/siteContent.json
 * ============================================================
 * Có thể sửa trực tiếp trong src/data/siteContent.json hoặc
 * vào trang /admin/ để cập nhật qua GitHub (không cần đụng code).
 *
 * ĐỊNH DẠNG BẮT BUỘC:
 * - email:    email thuần, ví dụ "ten@example.com" (không ghi mailto:)
 * - phone:    số 10 chữ số bắt đầu bằng 0, ví dụ "0812618267"
 * - zalo:     link đầy đủ dạng "https://zalo.me/84901234567"
 *             (84 + số điện thoại bỏ số 0 đầu, không khoảng trắng)
 * - facebook: link đầy đủ, ví dụ "https://www.facebook.com/ten.cua.anh"
 * - tiktok:   link đầy đủ, ví dụ "https://www.tiktok.com/@ten.cua.anh"
 * - youtube:  link đầy đủ, ví dụ "https://www.youtube.com/@tenkenh"
 *
 * Khi còn placeholder [CẦN ANH CHỐT...], website tự ẩn nút bấm
 * và chỉ hiện nhãn chờ ở trang liên hệ. Không tạo link hỏng.
 */
import siteContent from "@/data/siteContent.json";

type ContactConfig = {
	email: string;
	phone: string;
	zalo: string;
	facebook: string;
	tiktok: string;
	youtube: string;
};

export const contactConfig: ContactConfig = {
	email: siteContent.contact.email,
	phone: siteContent.contact.phone,
	zalo: siteContent.contact.zalo,
	facebook: siteContent.contact.facebook,
	tiktok: siteContent.contact.tiktok,
	youtube: siteContent.contact.youtube,
};

export type ContactKey = keyof typeof contactConfig;

const PLACEHOLDER_PREFIX = "[CẦN ANH CHỐT";

function isPlaceholder(value: string): boolean {
	return value.trim().startsWith(PLACEHOLDER_PREFIX);
}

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
	// Zalo không hiển thị số điện thoại; chỉ hiện lời mời kết nối.
	if (key === "zalo") return "Kết nối với tôi";
	return v
		.replace(/^https?:\/\//, "")
		.replace(/^www\./, "")
		.replace(/\/$/, "");
}

export interface ContactEntry {
	key: ContactKey;
	label: string;
	icon: string;
	/** Giá trị đã nhập trong siteContent.json (có thể là placeholder). */
	rawValue: string;
	/** Giá trị hiển thị thân thiện trên giao diện. */
	displayValue: string;
	/** true khi đã nhập đúng định dạng và dùng được làm link. */
	isReady: boolean;
	/** URL bấm được; null khi còn placeholder hoặc sai định dạng. */
	url: string | null;
	/** Nhãn hiển thị khi chưa nhập. */
	placeholderLabel: string;
}

const CONTACT_META: Record<ContactKey, { label: string; icon: string }> = {
	email: { label: "Email", icon: "fa7-solid:envelope" },
	phone: { label: "Điện thoại", icon: "fa7-solid:phone" },
	zalo: { label: "Zalo", icon: "fa7-solid:comment-dots" },
	facebook: { label: "Facebook", icon: "fa7-brands:facebook" },
	tiktok: { label: "TikTok", icon: "fa7-brands:tiktok" },
	youtube: { label: "YouTube", icon: "fa7-brands:youtube" },
};

function resolveContact(key: ContactKey): ContactEntry {
	const rawValue = contactConfig[key];
	const value = rawValue.trim();
	let url: string | null = null;

	if (!isPlaceholder(value)) {
		if (key === "email" && isValidEmail(value)) url = `mailto:${value}`;
		if (key === "phone" && isValidPhone(value)) {
			url = `tel:${value.replace(/[\s.-]/g, "")}`;
		}
		if (key === "zalo" && isValidZalo(value)) url = value;
		if (
			(key === "facebook" || key === "tiktok" || key === "youtube") &&
			isValidHttpsUrl(value)
		) {
			url = value;
		}
	}

	return {
		key,
		label: CONTACT_META[key].label,
		icon: CONTACT_META[key].icon,
		rawValue,
		displayValue: isPlaceholder(value)
			? "Đang cập nhật"
			: formatDisplayValue(key, value),
		isReady: url !== null,
		url,
		placeholderLabel: "Đang cập nhật",
	};
}

/** Toàn bộ kênh liên hệ, gồm cả placeholder để trang liên hệ hiện nhãn chờ. */
const CONTACT_ORDER: ContactKey[] = [
	"zalo",
	"email",
	"phone",
	"facebook",
	"youtube",
	"tiktok",
];
export const contactEntries: ContactEntry[] = CONTACT_ORDER.map(resolveContact);

/** Chỉ các kênh đã nhập đúng định dạng — dùng cho nút bấm. */
export const readyContactEntries: ContactEntry[] = contactEntries.filter(
	(entry) => entry.isReady && entry.url,
);

export interface ContactLink {
	name: string;
	icon: string;
	url: string;
	showName: boolean;
}

/** Link cho cột profile; placeholder bị loại nên không có link hỏng. */
export const contactProfileLinks: ContactLink[] = readyContactEntries.map(
	(entry) => ({
		name: entry.label,
		icon: entry.icon,
		url: entry.url as string,
		showName: false,
	}),
);

/** Link cho hàng nút kính mờ dưới banner; placeholder bị loại. */
export const contactBannerLinks: ContactLink[] = readyContactEntries.map(
	(entry) => ({
		name: entry.label,
		icon: entry.icon,
		url: entry.url as string,
		showName: false,
	}),
);

/**
 * URL dùng cho JSON-LD Person.sameAs.
 * Chỉ lấy link https công khai; email/phone/Zalo không đưa vào sameAs.
 */
export const contactSameAs: string[] = contactEntries
	.filter(
		(entry) =>
			entry.isReady &&
			entry.url?.startsWith("https://") &&
			(entry.key === "facebook" ||
				entry.key === "tiktok" ||
				entry.key === "youtube"),
	)
	.map((entry) => entry.url as string);
