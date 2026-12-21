# STP Social — pages and access

This repository contains two separate web pages. The landing page and the QR generator are independent: each has its own purpose and can be opened directly.

## STP landing page

The root `index.html` is the public STP link page. It contains the company website, social links, phone, map, and email.

- GitHub Pages: <https://ahmedmili.github.io/STP_Social/>
- Local path: `index.html`
- Its logo is in `resources/`; its page icons are in the root `svg/` folder.

## QR Code Studio

`qrcode_generator/generator.html` is the standalone QR generator. It supports QR styling, frames, scan-safety settings, transparent exports, PNG/SVG downloads, and printing.

- GitHub Pages: <https://ahmedmili.github.io/STP_Social/qrcode_generator/generator.html>
- Local path: `qrcode_generator/generator.html`
- Its JavaScript and styles are `qrcode_generator/app.js` and `qrcode_generator/style.css`.
- Its frame and picker artwork is in `qrcode_generator/svg/`.

## Open locally

The landing page can be opened directly in a browser. For the QR generator, use a local web server because it loads SVG frame artwork with `fetch()`.

From the repository folder, run:

```powershell
py -m http.server 8000
```

Then open either page:

- Landing page: <http://localhost:8000/>
- QR generator: <http://localhost:8000/qrcode_generator/generator.html>

Stop the local server with `Ctrl+C` in the terminal.
