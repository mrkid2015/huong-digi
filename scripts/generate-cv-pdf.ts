// Sinh lại public/cv-huong-nguyen.pdf từ nguồn HTML src/data/cv-huong-nguyen.html.
// Cách chạy: pnpm cv   (hoặc: pnpm exec tsx scripts/generate-cv-pdf.ts)
// Yêu cầu: Chrome/Chromium đã cài (đặt CHROME_PATH nếu không nằm ở đường dẫn mặc định).

import { existsSync, readFileSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = resolve(root, "src/data/cv-huong-nguyen.html");
const outputPath = resolve(root, "public/cv-huong-nguyen.pdf");

const chromeCandidates = [
	process.env.CHROME_PATH,
	"C:/Program Files/Google/Chrome/Application/chrome.exe",
	"C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
	"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
	"/usr/bin/google-chrome",
	"/usr/bin/chromium",
	"/usr/bin/chromium-browser",
].filter((candidate): candidate is string => Boolean(candidate));

const chromePath = chromeCandidates.find((candidate) => existsSync(candidate));
if (!chromePath) {
	console.error("Không tìm thấy Chrome/Chromium. Đặt biến môi trường CHROME_PATH rồi chạy lại.");
	process.exit(1);
}

if (!existsSync(sourcePath)) {
	console.error(`Không tìm thấy nguồn CV: ${sourcePath}`);
	process.exit(1);
}

const sourceUrl = pathToFileURL(sourcePath).toString();
console.log(`Đang in CV từ ${sourceUrl}`);
try {
	execFileSync(
		chromePath,
		[
			"--headless=new",
			"--disable-gpu",
			"--no-pdf-header-footer",
			"--print-to-pdf-no-header",
			`--print-to-pdf=${outputPath}`,
			sourceUrl,
		],
		{ stdio: ["ignore", "pipe", "pipe"], timeout: 60_000 },
	);
} catch (error) {
	const stderr = (error as { stderr?: Buffer }).stderr?.toString() ?? "";
	console.error(`Chrome in PDF thất bại: ${stderr.slice(-800)}`);
	process.exit(1);
}

if (!existsSync(outputPath)) {
	console.error("Chrome không tạo được file PDF.");
	process.exit(1);
}

// Đếm số trang ở mức thô và kiểm tra liên kết clickable (URI annotation) trong PDF.
const pdfBuffer = readFileSync(outputPath);
const pdfText = pdfBuffer.toString("latin1");
const pageMatches = pdfText.match(/\/Type\s*\/Page\b/g) ?? [];
const pageCount = pageMatches.length;
const uriCount = (pdfText.match(/\/URI\s*\(/g) ?? []).length;
const sizeKb = Math.round(statSync(outputPath).size / 1024);
const sizeHint = `PDF ${sizeKb} KB · ${pageCount} trang · ${uriCount} liên kết URI`;

if (pageCount === 0) {
	console.error(`Không đọc được số trang PDF. ${sizeHint}`);
	process.exit(1);
}
if (pageCount > 2) {
	console.error(`CV vượt quá 2 trang A4 (${pageCount} trang). Hãy rút gọn nội dung/CSS.`);
	process.exit(1);
}
if (uriCount === 0) {
	console.warn("Cảnh báo: không thấy annotation liên kết trong PDF. Hãy kiểm tra lại link trong bản in.");
}
console.log(`Đã tạo ${outputPath} — ${sizeHint}`);
