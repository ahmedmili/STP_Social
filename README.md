# STP Social

A small static site for Société Tunisienne de Polystyrène (STP), with a separate QR Code Studio.

## Live pages

- **STP link page:** <https://ahmedmili.github.io/STP_Social/>
- **QR Code Studio:** <https://ahmedmili.github.io/STP_Social/qrcode_generator/generator.html>

The landing page and QR generator are independent pages. Open either link directly.

## Features

### STP link page

- Links to STP’s website, social profiles, phone, map, and email
- Responsive layout for mobile and desktop

### QR Code Studio

- Generate QR codes for links and other text payloads
- Customize module shapes, colors, frames, captions, and center badges
- Scan-safety checks and QR diagnostics
- Export PNG or SVG, with an optional transparent background
- Print a QR card

## Run locally

The landing page can be opened directly as `index.html`. Run a local server to use the QR generator, which loads frame artwork from SVG files.

From the repository root:

```bash
python -m http.server 8000
```

Open:

- <http://localhost:8000/>
- <http://localhost:8000/qrcode_generator/generator.html>

Stop the server with `Ctrl+C`.

## Project structure

```text
index.html                         STP landing page
svg/                               Landing page icons
resources/                         STP logo and images
qrcode_generator/generator.html    Standalone QR Code Studio
qrcode_generator/app.js            QR generation and interactions
qrcode_generator/style.css         Generator styles
qrcode_generator/svg/              QR picker and frame artwork
```

## GitHub Pages

The site is published from the repository root. The landing page is served at the project URL, and the QR generator is served from `qrcode_generator/generator.html`.
