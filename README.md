# Huong Nguyen — Personal Website & Blog

[![Website](https://img.shields.io/badge/Website-huong--digi.io.vn-16a34a?style=flat-square)](https://huong-digi.io.vn/)
[![Astro](https://img.shields.io/badge/Astro-7-ff5d01?style=flat-square&logo=astro&logoColor=white)](https://astro.build/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers-f38020?style=flat-square&logo=cloudflare&logoColor=white)](https://www.cloudflare.com/)

The source code for **[huong-digi.io.vn](https://huong-digi.io.vn/)**, the personal website and blog of **Huong Nguyen** — a Digital Marketer based in Can Tho, Vietnam, focused on channel growth, AI-powered marketing tools, automation, and data-driven decision-making.

The website presents my professional profile, work experience, selected projects, content channels, academic research, skills, downloadable CV, and articles about marketing, AI, automation, and agricultural marketing.

## Highlights

- **Professional profile homepage** with experience, projects, research, skills, and contact information
- **Personal blog** written in Vietnamese
- **Project and channel showcase** for marketing, AI tools, automation, and content projects
- **Downloadable CV** in PDF format
- **Responsive design** for desktop, tablet, and mobile
- **Light and dark modes**
- **Full-text search** powered by Pagefind
- **SEO-ready structure** with canonical URLs, sitemap, RSS/Atom feeds, Open Graph metadata, and structured content
- **Green visual identity** with separate desktop and mobile banner artwork
- **Fast static delivery** through Cloudflare

## Tech Stack

| Area | Technology |
| --- | --- |
| Framework | [Astro](https://astro.build/) |
| UI components | Astro, Svelte, Tailwind CSS |
| Language | TypeScript |
| Content | Markdown and MDX |
| Search | Pagefind |
| Package manager | pnpm |
| Hosting and deployment | Cloudflare Workers Builds |
| Version control | Git and GitHub |

## Getting Started

### Requirements

- Node.js 22 or newer
- pnpm

### Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/mrkid2015/huong-digi.git
cd huong-digi
pnpm install
```

Start the local development server:

```bash
pnpm dev
```

The website will be available at:

```text
http://localhost:4321
```

## Available Commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the local development server |
| `pnpm check` | Run Astro diagnostics and checks |
| `pnpm type-check` | Run TypeScript type checking |
| `pnpm build` | Build the production website into `dist/` |
| `pnpm preview` | Preview the production build locally |
| `pnpm new-post` | Create a new blog post |
| `pnpm format` | Format source files with Biome |
| `pnpm lint` | Check and fix source files with Biome |

Before pushing important changes, run:

```bash
pnpm check
pnpm type-check
pnpm build
```

## Project Structure

```text
.
├── public/                  # Static files served as-is
│   ├── assets/images/huong/ # Avatar, banners, covers, and personal images
│   ├── favicon/             # Website icons
│   └── cv-huong-nguyen.pdf  # Downloadable CV
├── src/
│   ├── components/          # Astro and Svelte UI components
│   ├── config/              # Website, profile, contact, navigation, and theme settings
│   ├── content/
│   │   ├── posts/           # Blog articles
│   │   ├── projects/        # Project and channel entries
│   │   └── spec/            # Special content pages such as About
│   ├── layouts/             # Page layouts
│   ├── pages/               # Routes and generated endpoints
│   └── styles/              # Global styles
├── scripts/                 # Build and content-generation scripts
├── astro.config.mjs         # Astro configuration
├── package.json             # Dependencies and project commands
├── pnpm-lock.yaml           # Locked dependency versions
└── wrangler.jsonc           # Cloudflare Worker configuration
```

## Updating Content

### Blog posts

Blog articles are stored in:

```text
src/content/posts/
```

Create a new article with:

```bash
pnpm new-post
```

Each article uses frontmatter similar to:

```yaml
---
title: Article title
published: 2026-12-25
description: A short description for search engines and article cards.
image: /assets/images/huong/cover-example.webp
tags: [Marketing, AI, Automation]
category: Marketing
draft: false
---
```

### Projects and channels

Project entries are stored in:

```text
src/content/projects/
```

These entries power the project showcase and individual project pages.

### Profile and contact information

The most important personal settings are located in:

```text
src/config/siteConfig.ts
src/config/profileConfig.ts
src/config/contactConfig.ts
src/config/navBarConfig.ts
src/config/backgroundWallpaper.ts
```

Use these files to update the website title, biography, avatar, social links, navigation, banner text, and banner images.

### Banner images

The homepage uses separate artwork for desktop and mobile:

```text
public/assets/images/huong/banner-desktop.webp
public/assets/images/huong/banner-mobile.webp
```

To replace the banners without changing code, upload new WebP images using exactly the same file names.

## Deployment

The production website is deployed automatically through **Cloudflare Workers Builds** whenever changes are pushed to the `master` branch.

Current deployment settings:

| Setting | Value |
| --- | --- |
| Production branch | `master` |
| Build command | `pnpm run build` |
| Deploy command | `npx wrangler deploy` |
| Output directory | `dist` |
| Production domain | `huong-digi.io.vn` |

The Cloudflare Worker name in `wrangler.jsonc` must remain:

```json
{
  "name": "huong-digi"
}
```

## SEO and Feeds

The website includes:

- Canonical URLs based on `https://huong-digi.io.vn`
- XML sitemap
- RSS and Atom feeds
- Open Graph and social-sharing metadata
- Robots rules
- Search indexing through Pagefind
- Semantic page structure and descriptive article metadata

## Security Notes

- Never commit passwords, GitHub tokens, API keys, or other secrets to this repository.
- Keep private contact details and internal company data out of public content.
- Review screenshots and project images before publishing to ensure that sensitive information is not visible.
- Administrative routes and content-management tools should be protected separately from the public website.

## About the Author

**Huong Nguyen** is a Digital Marketer based in Can Tho, Vietnam. His work focuses on:

- Building and growing TikTok, YouTube, and Facebook channels
- Applying AI and automation to marketing operations
- Developing practical web tools and internal workflow systems
- Using data and research to improve marketing decisions
- Agricultural marketing, especially Vietnam's durian industry

Website: **[huong-digi.io.vn](https://huong-digi.io.vn/)**

LinkedIn: **[linkedin.com/in/nguyenhuong-k2](https://www.linkedin.com/in/nguyenhuong-k2/)**

## Acknowledgements

This website was initially developed from the open-source [Firefly](https://github.com/CuteLeaf/Firefly) Astro theme and has since been extensively customized for Huong Nguyen's personal profile, content, visual identity, and deployment workflow.

## License

The underlying theme code is distributed under the MIT License. See the [LICENSE](LICENSE) file for details.

Personal content, branding, photographs, articles, project descriptions, and other original materials on huong-digi.io.vn belong to Huong Nguyen unless otherwise stated.
