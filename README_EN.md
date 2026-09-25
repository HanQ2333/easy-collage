<div align="center">
  <h1>🐹 Easy Collage</h1>
  <p><em>A simple, open-source, privacy-first online collage tool that runs entirely in your browser.</em></p>
</div>

<p align="center">
  <a href="README.md"><img src="https://img.shields.io/badge/中文-gray?style=flat-square" alt="中文"></a>
  <a href="README_EN.md"><img src="https://img.shields.io/badge/English-blue?style=flat-square" alt="English"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-green?style=flat-square" alt="License"></a>
  <img src="https://img.shields.io/badge/Vue%203-42b883?style=flat-square" alt="Vue3">
  <img src="https://img.shields.io/badge/TypeScript-3178c6?style=flat-square" alt="TS">
  <img src="https://img.shields.io/badge/Vite-646cff?style=flat-square" alt="Vite">
</p>

<!-- 📸 Banner -->
<p align="center"><img src="assets/banner_en.jpg" alt="Easy Collage banner"></p>

Easy Collage is a **pure frontend, fully local** photo collage tool. Upload several photos, pick a template, tweak spacing and corner radius, and export a high-resolution result in one click — all inside your browser. Your photos never leave your device and are never uploaded to any server.

<p align="center"><img src="assets/screenshot.jpg" alt="Easy Collage screenshot"></p>

## Why choose it?

- 🔒 **No data collection**: no analytics, no tracking, no third-party reporting. Your photos and actions stay local, always.
- 🧩 **Simple and intuitive**: choose count → pick template → upload photos → export. A few steps, zero learning curve.
- 🎨 **Rich templates**: multiple layout templates for 2–9 photos — horizontal, vertical, columns, grids, and more.
- ⚡ **Fast and efficient**: a Canvas-based rendering engine with real-time preview and 1x–4x high-resolution export.
- 🆓 **Open source and free**: Apache 2.0 licensed, fully open code, free to use and build upon.

## Comparison

| Feature | Easy Collage | Canva | Fotor | PhotoCollage.com |
|---------|:------------:|:-----:|:-----:|:----------------:|
| Free & open source | ✅ | ❌ | ❌ | ❌ |
| Fully local, no upload | ✅ | ❌ | ❌ | ❌ |
| No data collection | ✅ | ❌ | ❌ | ❌ |
| No login required | ✅ | ❌ | ✅ | ✅ |
| Watermark-free export | ✅ | Partial | Partial | ✅ |
| Template collage | ✅ | ✅ | ✅ | ✅ |

## Install / Quick Start

```bash
# Clone the repository
git clone https://github.com/goku-open/easy-collage

# Enter the project directory
cd easy-collage

# Install dependencies
npm install

# Development mode (hot reload)
npm run dev

# Build for production
npm run build
```

## Usage

```bash
# Start the dev server
npm run dev
# → Open http://localhost:5173 in your browser
```

Once started, follow the four guided steps:

1. **Choose a template** — select the photo count (2–9) and a layout template.
2. **Upload photos** — drag and drop or click; supports JPG / PNG / WebP / GIF.
3. **Edit and adjust** — real-time preview; tune spacing, corner radius, background, and watermark.
4. **Export** — pick the format (PNG / JPG) and resolution, then download in one click.

```bash
# Run tests
npm test

# Type check
npm run type-check

# Lint
npm run lint

# Format
npm run format
```

## How it works

Everything runs locally in the browser: uploaded photos are read into browser memory via `FileReader`, the collage grid is rendered on a Canvas with **Konva**, and the exported image is composited directly by the Canvas.

- **No backend**: no server, no database, no requests.
- **No reporting**: all analytics (Umami) has been removed; no data is sent to any server.
- **Privacy by default**: photos are held as local object URLs and released when the session ends.

## Contributing & Development

Issues and pull requests are welcome.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## Support / Donation

I have two cats, Tangyuan and Jiaozi. If Easy Collage brings joy to your life, you can feed them some [canned food 🥩](https://ko-fi.com/gokuscraper).

## Acknowledgements

This project is based on and built upon [DDG0808/image](https://github.com/DDG0808/image), an online collage tool built with Vue 3 + TypeScript. Thanks to the original author for the open-source contribution.

## License

Licensed under the [Apache License 2.0](LICENSE).

---

*Keywords: easy-collage, photo collage, collage maker, online collage, image collage, privacy-first, open source, free collage, no upload, no data collection, vue3, canvas collage, 简单拼图, 在线拼图, 图片拼接, 拼图工具*