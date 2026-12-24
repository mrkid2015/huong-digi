/**
 * ============================================================
 * THÔNG TIN LIÊN HỆ — ANH TỰ NHẬP TẠI FILE NÀY
 * ============================================================
 * Chỉ cần thay các placeholder bên dưới bằng thông tin thật.
 * Không cần sửa bất kỳ file nào khác: nút ở cột profile, banner,
 * trang Giới thiệu/Liên hệ và SEO sameAs đều đọc từ file này.
 *
 * ĐỊNH DẠNG BẮT BUỘC:
 * - email:    email thuần, ví dụ "ten@example.com" (không ghi mailto:)
 * - zalo:     link đầy đủ dạng "https://zalo.me/84901234567"
 *             (84 + số điện thoại bỏ số 0 đầu, không khoảng trắng)
 * - facebook: link đầy đủ, ví dụ "https://www.facebook.com/ten.cua.anh"
 * - tiktok:   link đầy đủ, ví dụ "https://www.tiktok.com/@ten.cua.anh"
 * - youtube:  link đầy đủ, ví dụ "https://www.youtube.com/@tenkenh"
 *
 * Khi còn placeholder [CẦN ANH CHỐT...], website tự ẩn nút bấm
 * và chỉ hiện nhãn [CẦN ANH CHỐT] không bấm được ở trang liên hệ.
 * Không tạo mailto/link hỏng từ placeholder.
 */
export const contactConfig = {
	email: "[CẦN ANH CHỐT_EMAIL]",
	zalo: "[CẦN ANH CHỐT_ZALO]",
	facebook: "[CẦN ANH CHỐT_FACEBOOK]",
	tiktok: "[CẦN ANH CHỐT_TIKTOK]",
	youtube: "[CẦN ANH CHỐT_YOUTUBE]",
} as const;

export type ContactKey = keyof typeof contactConfig;

const PLACEHOLDER_PREFIX = "[CẦN ANH CHỐT";

function isPlaceholder(value: string): boolean {
	return value.trim().startsWith(PLACEHOLDER_PREFIX);
}

function isValidEmail(value: string): boolean {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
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

export interface ContactEntry {
	key: ContactKey;
	label: string;
	icon: string;
	/** Giá trị anh đã nhập trong contactConfig (có thể là placeholder). */
	rawValue: string;
	/** true khi đã nhập đúng định dạng và dùng được làm link. */
	isReady: boolean;
	/** URL bấm được; null khi còn placeholder hoặc sai định dạng. */
	url: string | null;
	/** Nhãn hiển thị khi chưa nhập. */
	placeholderLabel: string;
}

const CONTACT_META: Record<ContactKey, { label: string; icon: string }> = {
	email: { label: "Email", icon: "fa7-solid:envelope" },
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
		isReady: url !== null,
		url,
		placeholderLabel: "[CẦN ANH CHỐT]",
	};
}

/** Toàn bộ kênh liên hệ, gồm cả placeholder để trang liên hệ hiện nhãn chờ. */
export const contactEntries: ContactEntry[] = (
	Object.keys(contactConfig) as ContactKey[]
).map(resolveContact);

/** Chỉ các kênh đã nhập đúng định dạng — dùng cho nút bấm. */
export const readyContactEntries = contactEntries.filter(
	(entry) => entry.isReady && entry.url,
);

/** Link cho cột profile; placeholder bị loại nên không có link hỏng. */
export const contactProfileLinks = readyContactEntries.map((entry) => ({
	name: entry.label,
	icon: entry.icon,
	url: entry.url as string,
	showName: false,
}));

/** Link cho hàng nút kính mờ dưới banner; placeholder bị loại. */
export const contactBannerLinks = readyContactEntries.map((entry) => ({
	name: entry.label,
	icon: entry.icon,
	url: entry.url as string,
	showName: true,
}));

/**
 * URL dùng cho JSON-LD Person.sameAs.
 * Chỉ lấy link https công khai; email/Zalo không đưa vào sameAs.
 */
export const contactSameAs = contactEntries
	.filter(
		(entry) =>
			entry.isReady &&
			entry.url?.startsWith("https://") &&
			(entry.key === "facebook" ||
				entry.key === "tiktok" ||
				entry.key === "youtube"),
	)
	.map((entry) => entry.url as string);
