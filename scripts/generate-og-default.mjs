import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const outDir = "public/assets/images/huong";
const logoPath = path.join(outDir, "logo.png");
const outPath = path.join(outDir, "og-huong-nguyen.png");
const logo = fs.readFileSync(logoPath).toString("base64");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#123b2a"/>
      <stop offset="55%" stop-color="#1d5d3f"/>
      <stop offset="100%" stop-color="#2c7a52"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.86" cy="0.22" r="0.55">
      <stop offset="0%" stop-color="#8fd6a8" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#8fd6a8" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <g opacity="0.10" stroke="#ffffff" stroke-width="3" fill="none">
    <polygon points="1010,80 1120,144 1120,272 1010,336 900,272 900,144"/>
    <polygon points="1010,360 1120,424 1120,552 1010,616 900,552 900,424"/>
    <polygon points="120,510 230,574 230,702 120,766 10,702 10,574"/>
  </g>
  <rect x="70" y="66" width="64" height="8" rx="4" fill="#9be3b5"/>
  <text x="70" y="128" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="26" font-weight="700" letter-spacing="4" fill="#b8e8c8">HỒ SƠ NGHỀ NGHIỆP</text>
  <text x="68" y="246" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="100" font-weight="800" fill="#ffffff">Hướng Nguyễn</text>
  <text x="70" y="314" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="40" font-weight="700" fill="#c9f4d8">Digital Marketer tại ECO AGRO VN</text>
  <text x="70" y="388" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="29" fill="#e8f6ed">Một mình phụ trách kênh, quảng cáo, website và Zalo.</text>
  <text x="70" y="430" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="29" fill="#e8f6ed">Ứng dụng AI và tự động hoá vào công việc marketing.</text>
  <rect x="70" y="514" width="560" height="2" fill="#ffffff" opacity="0.22"/>
  <text x="70" y="558" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="25" font-weight="600" fill="#d8f3e1">huong-digi.io.vn</text>
  <text x="70" y="594" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="22" fill="#b6dcc4">Cần Thơ · Làm việc từ xa toàn quốc</text>
  <image href="data:image/png;base64,${logo}" x="872" y="206" width="258" height="258" preserveAspectRatio="xMidYMid meet"/>
</svg>`;

fs.mkdirSync(outDir, { recursive: true });
await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(outPath);
const meta = await sharp(outPath).metadata();
const stat = fs.statSync(outPath);
console.log(`Generated ${outPath}: ${meta.width}x${meta.height}, ${(stat.size / 1024).toFixed(1)} KiB`);
