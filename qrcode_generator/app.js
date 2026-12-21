
    (async function () {
      'use strict';

      const DEFAULT_URL = 'https://stp.com.tn';
      const STORE = 'qr-studio.v1';
      const QUIET_ZONE = 4; // ISO/IEC 18004 4-module quiet zone
      const FRAME_ARTWORK_DEFS = await fetch('./svg/frame-artwork.svg')
        .then((response) => {
          if (!response.ok) throw new Error('Frame artwork could not be loaded.');
          return response.text();
        })
        .then((svg) => (svg.match(/<symbol\b[\s\S]*?<\/symbol>/g) || []).join(''))
        .catch(() => '');

      const els = {
        urlInput: document.getElementById('urlInput'),
        labelInput: document.getElementById('labelInput'),
        titleInput: document.getElementById('titleInput'),
        cardLabel: document.getElementById('cardLabel'),
        cardTitle: document.getElementById('cardTitle'),
        badgeMode: document.getElementById('badgeMode'),
        badgeText: document.getElementById('badgeText'),
        badgeColor: document.getElementById('badgeColor'),
        logoFile: document.getElementById('logoFile'),
        btnResetUrl: document.getElementById('btnResetUrl'),
        scanSafeToggle: document.getElementById('scanSafeToggle'),
        eccSelect: document.getElementById('eccSelect'),
        fgInput: document.getElementById('fgInput'),
        bgInput: document.getElementById('bgInput'),
        transparentToggle: document.getElementById('transparentToggle'),
        fgHex: document.getElementById('fgHex'),
        bgHex: document.getElementById('bgHex'),
        badgeToggle: document.getElementById('badgeToggle'),
        badgeSizeRange: document.getElementById('badgeSizeRange'),
        badgePctLabel: document.getElementById('badgePctLabel'),
        contrastReadout: document.getElementById('contrastReadout'),
        safetyWarning: document.getElementById('safetyWarning'),
        errorBanner: document.getElementById('errorBanner'),
        statusBadge: document.getElementById('statusBadge'),
        qrMount: document.getElementById('qrMount'),
        captionUrl: document.getElementById('captionUrl'),
        diagDot: document.getElementById('diagDot'),
        diagTitle: document.getElementById('diagTitle'),
        diagEngine: document.getElementById('diagEngine'),
        diagPayload: document.getElementById('diagPayload'),
        diagVerEcc: document.getElementById('diagVerEcc'),
        diagMatrix: document.getElementById('diagMatrix'),
        diagQzCr: document.getElementById('diagQzCr'),
        btnDownloadSvg: document.getElementById('btnDownloadSvg'),
        btnDownloadPng: document.getElementById('btnDownloadPng'),
        btnPrint: document.getElementById('btnPrint'),
      };

      const DEFAULTS = {
        url: DEFAULT_URL, label: 'STP', title: 'Société Tunisienne de Polystyrène',
        scanSafe: true, ecc: 'H', fg: '#0f172a', bg: '#ffffff', transparent: false,
        badgeEnabled: true, badgePct: 14,
        moduleShape: 'square', eyeShape: 'square', gradient: false, fg2: '#1d4ed8',
        frame: 'none', frameText: 'Scan me', frameColor: '#0f172a',
        badgeMode: 'text', badgeText: 'STP', badgeColor: '#0284c7', logoData: '', logoAspect: 0.56,
      };
      const state = Object.assign({}, DEFAULTS);
      try { Object.assign(state, JSON.parse(localStorage.getItem(STORE) || '{}')); } catch (_) {}

      let lastRenderData = null;

      function hexToRgb(hex) {
        const clean = (hex || '#000000').replace('#', '');
        const full = clean.length === 3
          ? clean.split('').map((c) => c + c).join('')
          : clean.padEnd(6, '0').slice(0, 6);
        const num = parseInt(full, 16);
        return {
          r: (num >> 16) & 255,
          g: (num >> 8) & 255,
          b: num & 255,
        };
      }

      function relativeLuminance({ r, g, b }) {
        const srgb = [r, g, b].map((v) => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
      }

      function contrastRatio(fgHex, bgHex) {
        const l1 = relativeLuminance(hexToRgb(fgHex));
        const l2 = relativeLuminance(hexToRgb(bgHex));
        const lighter = Math.max(l1, l2);
        const darker = Math.min(l1, l2);
        return (lighter + 0.05) / (darker + 0.05);
      }

      function polyStar(cx, cy, R, r, pts) {
        const out = [];
        for (let i = 0; i < pts * 2; i++) {
          const a = -Math.PI / 2 + (i * Math.PI) / pts, d = i % 2 ? r : R;
          out.push((cx + d * Math.cos(a)).toFixed(2) + ',' + (cy + d * Math.sin(a)).toFixed(2));
        }
        return out.join(' ');
      }

      function shapeSvg(shape, x, y, s, fill) {
        const cx = x + s / 2, cy = y + s / 2;
        const plus = `M${x + s * 0.36} ${y + s * 0.04}h${s * 0.28}v${s * 0.32}h${s * 0.32}v${s * 0.28}h-${s * 0.32}v${s * 0.32}h-${s * 0.28}v-${s * 0.32}h-${s * 0.32}v-${s * 0.28}h${s * 0.32}z`;
        switch (shape) {
          case 'rounded': return `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.32}" fill="${fill}" />`;
          case 'dots': return `<circle cx="${cx}" cy="${cy}" r="${s * 0.46}" fill="${fill}" />`;
          case 'small': return `<rect x="${x + s * 0.12}" y="${y + s * 0.12}" width="${s * 0.76}" height="${s * 0.76}" rx="${s * 0.08}" fill="${fill}" />`;
          case 'diamond': return `<polygon points="${cx},${y} ${x + s},${cy} ${cx},${y + s} ${x},${cy}" fill="${fill}" />`;
          case 'star': return `<polygon points="${polyStar(cx, cy + s * 0.03, s * 0.58, s * 0.25, 5)}" fill="${fill}" />`;
          case 'sparkle': return `<polygon points="${polyStar(cx, cy, s * 0.56, s * 0.17, 4)}" fill="${fill}" />`;
          case 'plus': return `<path d="${plus}" fill="${fill}" />`;
          case 'cross': return `<path transform="rotate(45 ${cx} ${cy})" d="${plus}" fill="${fill}" />`;
          case 'heart': return `<path transform="translate(${x - s * 0.08} ${y - s * 0.05}) scale(${s / 21})" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="${fill}" />`;
          default: return `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${fill}" />`;
        }
      }

      function drawModules(m, n, Q, cell, fill, shape, skip) {
        const out = [];
        const dark = (r, c) => r >= 0 && c >= 0 && r < n && c < n && m[r][c] && !skip(r, c);
        if (shape === 'vbars' || shape === 'hbars') {
          const v = shape === 'vbars';
          for (let a = 0; a < n; a++) {
            let b = 0;
            while (b < n) {
              if (!(v ? dark(b, a) : dark(a, b))) { b++; continue; }
              let e = b;
              while (e + 1 < n && (v ? dark(e + 1, a) : dark(a, e + 1))) e++;
              const len = (e - b + 1) * cell, w = cell * 0.8, off = (cell - w) / 2;
              const x = v ? (a + Q) * cell + off : (b + Q) * cell;
              const y = v ? (b + Q) * cell : (a + Q) * cell + off;
              out.push(`<rect x="${x}" y="${y}" width="${v ? w : len}" height="${v ? len : w}" rx="${w / 2}" fill="${fill}" />`);
              b = e + 1;
            }
          }
          return out.join('');
        }
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < n; c++) {
            if (dark(r, c)) out.push(shapeSvg(shape, (c + Q) * cell, (r + Q) * cell, cell, fill));
          }
        }
        return out.join('');
      }

      function svgAssetFrame(symbol, qx, qy, qs, captionY, captionSize, captionWidth, captionOnDarkSurface = false) {
        return (text, color, textColor) => ({
          W: 720,
          H: 860,
          asset: symbol,
          qx,
          qy,
          qs,
          pre: `<use href="#frame-${symbol}" width="720" height="860" />`,
          post: frameText(
            360,
            captionY,
            text,
            captionOnDarkSurface ? textColor : colorOnWhite(color),
            captionSize,
            captionWidth
          ),
        });
      }

      const FRAMES = {
        simple: (t, c, tc) => ({ W: 680, H: 780, qx: 40, qy: 40, qs: 600, pre: `<rect width="680" height="780" rx="40" fill="${c}" />`, post: frameText(340, 722, t, tc, 54) }),
        top: (t, c, tc) => ({ W: 680, H: 780, qx: 40, qy: 140, qs: 600, pre: `<rect width="680" height="780" rx="40" fill="${c}" />`, post: frameText(340, 96, t, tc, 54) }),
        bubble: (t, c, tc) => ({ W: 680, H: 820, qx: 40, qy: 190, qs: 600,
          pre: `<rect x="20" y="170" width="640" height="640" rx="36" fill="${c}" /><rect x="100" y="10" width="480" height="104" rx="34" fill="${c}" /><polygon points="300,110 340,156 380,110" fill="${c}" />`,
          post: frameText(340, 76, t, tc, 52) }),
        pill: (t, c) => ({ W: 680, H: 760, qx: 60, qy: 40, qs: 560, pre: `<rect width="680" height="690" rx="40" fill="${c}" />`,
          post: `<rect x="140" y="620" width="400" height="120" rx="60" fill="#ffffff" stroke="${c}" stroke-width="12" />${frameText(340, 696, t, colorOnWhite(c), 52, 340)}` }),
        ribbon: (t, c, tc) => ({ W: 680, H: 780, qx: 40, qy: 40, qs: 600,
          pre: `<rect x="8" y="8" width="664" height="690" rx="36" fill="none" stroke="${c}" stroke-width="16" />`,
          post: `<polygon points="0,655 680,655 640,715 680,775 0,775 40,715" fill="${c}" />${frameText(340, 730, t, tc, 48)}` }),
        phone: (t, c) => ({ W: 680, H: 900, qx: 40, qy: 120, qs: 600,
          pre: `<rect width="680" height="900" rx="80" fill="${c}" /><rect x="24" y="24" width="632" height="852" rx="60" fill="#ffffff" /><rect x="250" y="44" width="180" height="26" rx="13" fill="${c}" /><rect x="240" y="846" width="200" height="10" rx="5" fill="${c}" />`,
          post: frameText(340, 792, t, colorOnWhite(c), 54) }),
        cup: (t, c, tc) => ({ W: 800, H: 800, qx: 60, qy: 60, qs: 540,
          pre: `<path d="M640 220h30a100 100 0 010 200h-30" fill="none" stroke="${c}" stroke-width="44" /><rect x="20" y="20" width="620" height="700" rx="70" fill="${c}" /><rect x="0" y="735" width="660" height="50" rx="25" fill="${c}" />`,
          post: frameText(330, 668, t, tc, 46, 500) }),
        envelope: (t, c, tc) => ({ W: 720, H: 800, qx: 80, qy: 10, qs: 560,
          pre: `<path d="M10 590H710V770a30 30 0 01-30 30H40a30 30 0 01-30-30Z" fill="${c}" /><polyline points="10,590 360,720 710,590" fill="none" stroke="#ffffff" stroke-opacity=".4" stroke-width="8" />`,
          post: frameText(360, 772, t, tc, 40) }),
        card: (t, c, tc) => ({ W: 720, H: 860, qx: 60, qy: 60, qs: 600,
          pre: `<rect x="8" y="8" width="704" height="844" rx="48" fill="#ffffff" stroke="${c}" stroke-width="16" /><rect x="32" y="32" width="656" height="656" rx="32" fill="${c}" />`,
          post: frameText(360, 790, t, '#0f172a', 48) }),
        ticket: (t, c, tc) => ({ W: 720, H: 820, qx: 60, qy: 60, qs: 600,
          pre: `<path d="M30 20H690V190a55 55 0 000 110v470H30V300a55 55 0 000-110Z" fill="${c}" /><path d="M55 320H665" stroke="#ffffff" stroke-opacity=".55" stroke-width="5" stroke-dasharray="12 12" />`,
          post: frameText(360, 760, t, tc, 46) }),
        corner: (t, c) => ({ W: 700, H: 800, qx: 50, qy: 50, qs: 600,
          pre: `<path d="M50 170V50h120M530 50h120v120M650 630v120H530M170 750H50V630" fill="none" stroke="${c}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" />`,
          post: frameText(350, 785, t, colorOnWhite(c), 42) }),
        header: (t, c, tc) => ({ W: 720, H: 840, qx: 60, qy: 180, qs: 600,
          pre: `<rect width="720" height="840" rx="44" fill="#ffffff" stroke="${c}" stroke-width="12" /><path d="M44 12h632a32 32 0 0132 32v100H12V44a32 32 0 0132-32Z" fill="${c}" />`,
          post: frameText(360, 112, t, tc, 48) }),
        circle: (t, c, tc) => ({ W: 760, H: 900, qx: 160, qy: 120, qs: 440,
          pre: `<circle cx="380" cy="340" r="330" fill="#ffffff" stroke="${c}" stroke-width="18" /><circle cx="380" cy="340" r="300" fill="none" stroke="${c}" stroke-opacity=".22" stroke-width="4" />`,
          post: `<rect x="75" y="700" width="610" height="120" rx="60" fill="${c}" />${frameText(380, 778, t, tc, 46, 520)}` }),
        bracket: (t, c) => ({ W: 720, H: 820, qx: 60, qy: 60, qs: 600,
          pre: `<rect x="12" y="12" width="696" height="696" rx="32" fill="none" stroke="${c}" stroke-width="10" /><path d="M0 760h720" stroke="${c}" stroke-width="12" />`,
          post: frameText(360, 810, t, colorOnWhite(c), 42) }),
        badge: (t, c, tc) => ({ W: 720, H: 820, qx: 60, qy: 60, qs: 600,
          pre: `<rect width="720" height="820" rx="52" fill="${c}" /><rect x="24" y="24" width="672" height="672" rx="36" fill="#ffffff" />`,
          post: `<rect x="100" y="724" width="520" height="72" rx="36" fill="#ffffff" />${frameText(360, 773, t, colorOnWhite(c), 40, 450)}` }),
        monitor: svgAssetFrame('monitor', 60, 55, 600, 838, 36, 520),
        handheld: svgAssetFrame('handheld', 76, 70, 568, 682, 32, 500),
        doodle: svgAssetFrame('doodle', 60, 72, 600, 820, 42, 500),
        cloud: svgAssetFrame('cloud', 110, 230, 500, 820, 40, 460),
        scooter: svgAssetFrame('scooter', 80, 50, 560, 650, 34, 470),
        coffee: svgAssetFrame('coffee', 90, 190, 490, 820, 40, 460),
        gift: svgAssetFrame('gift', 150, 270, 420, 820, 40, 460),
        receipt: svgAssetFrame('receipt', 80, 46, 560, 830, 34, 480),
        clipboard: svgAssetFrame('clipboard', 100, 140, 520, 730, 32, 440),
        notebook: svgAssetFrame('notebook', 160, 130, 470, 815, 38, 440),
        sketch: svgAssetFrame('sketch', 75, 85, 570, 820, 40, 480),
        printer: svgAssetFrame('printer', 150, 95, 420, 570, 32, 420, true),
        camera: svgAssetFrame('camera', 220, 285, 280, 780, 36, 440),
        box: svgAssetFrame('box', 125, 235, 470, 800, 38, 440),
        pot: svgAssetFrame('pot', 120, 190, 480, 835, 36, 440),
        seal: svgAssetFrame('seal', 150, 150, 420, 750, 34, 420, true),
      };
      const FRAME_NAMES = { simple: 'Label bottom', top: 'Label top', bubble: 'Speech bubble', pill: 'Pill label', ribbon: 'Ribbon', phone: 'Phone', cup: 'Cup', envelope: 'Envelope', card: 'Business card', ticket: 'Ticket', corner: 'Corner brackets', header: 'Header banner', circle: 'Circle seal', bracket: 'Open frame', badge: 'Badge label', monitor: 'Monitor', handheld: 'Handheld device', doodle: 'Doodle accents', cloud: 'Cloud', scooter: 'Scooter', coffee: 'Coffee cup', gift: 'Gift box', receipt: 'Receipt', clipboard: 'Clipboard', notebook: 'Notebook', sketch: 'Sketch frame', printer: 'Printer', camera: 'Camera', box: 'Parcel box', pot: 'Cooking pot', seal: 'Award seal' };

      function frameText(x, y, t, fill, max, width) {
        const str = escapeXml(t || '');
        if (!str) return '';
        const fs = Math.min(max, (width || 520) / (str.length * 0.62));
        return `<text x="${x}" y="${y}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="800" font-size="${fs.toFixed(1)}" fill="${fill}">${str}</text>`;
      }

      function colorOnWhite(color) {
        return contrastRatio(color, '#ffffff') >= 4.5 ? color : '#1f2937';
      }

      // Wraps a QR <svg> string (width/height 100%) inside the chosen frame.
      function applyFrame(inner, id, uid, text, color) {
        const vb = inner.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
        const fn = FRAMES[id];
        if (!fn) {
          return inner.replace(' width="100%" height="100%"', ` width="100%" style="display:block;height:auto;aspect-ratio:${vb[1]} / ${vb[2]}"`);
        }
        const tc = contrastRatio(color, '#ffffff') >= 4.5 ? '#ffffff' : '#0f172a';
        const f = fn(text, color, tc);
        if (f.asset && !FRAME_ARTWORK_DEFS) {
          throw new Error('Frame artwork failed to load. Open the generator through a local web server and try again.');
        }
        const nested = inner.replace(' width="100%" height="100%"', ` x="${f.qx}" y="${f.qy}" width="${f.qs}" height="${f.qs}"`);
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f.W} ${f.H}" width="100%" style="display:block;height:auto;aspect-ratio:${f.W} / ${f.H}" color="${escapeXml(color)}" role="img" aria-label="QR code with frame"><defs>${FRAME_ARTWORK_DEFS}</defs>${f.pre}<clipPath id="qc${uid}"><rect x="${f.qx}" y="${f.qy}" width="${f.qs}" height="${f.qs}" rx="24" /></clipPath><g clip-path="url(#qc${uid})">${nested}</g>${f.post}</svg>`;
      }

      function sizedSvg(str, px) {
        const vb = str.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
        const hgt = Math.round(px * (vb ? vb[2] / vb[1] : 1));
        return str.replace(/ width="100%"( height="100%")?( style="[^"]*")?/, ` width="${px}" height="${hgt}"`);
      }

      function slug() {
        return ((state.title || 'qr').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'qr');
      }

      function escapeXml(str) {
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      // Structural verification of QR matrix (finder patterns, timing lines, dark module)
      function verifyQrStructure(matrix, count) {
        if (!Array.isArray(matrix) || count < 21 || matrix.length !== count) {
          return { ok: false, reason: 'Invalid matrix dimensions' };
        }
        for (let r = 0; r < count; r++) {
          if (!matrix[r] || matrix[r].length !== count) {
            return { ok: false, reason: 'Non-square matrix row' };
          }
        }
        // Check 3 finder outer corners are dark
        const finders = [[0, 0], [0, count - 7], [count - 7, 0]];
        for (const [fr, fc] of finders) {
          if (!matrix[fr][fc] || !matrix[fr + 6][fc] || !matrix[fr][fc + 6] || !matrix[fr + 6][fc + 6]) {
            return { ok: false, reason: 'Finder corner mismatch' };
          }
          // Check 5x5 light ring inside finder
          for (let i = 1; i <= 5; i++) {
            if (matrix[fr + 1][fc + i] || matrix[fr + 5][fc + i] || matrix[fr + i][fc + 1] || matrix[fr + i][fc + 5]) {
              return { ok: false, reason: 'Finder separator/ring mismatch' };
            }
          }
          // Check 3x3 dark center
          for (let r = 2; r <= 4; r++) {
            for (let c = 2; c <= 4; c++) {
              if (!matrix[fr + r][fc + c]) {
                return { ok: false, reason: 'Finder center mismatch' };
              }
            }
          }
        }
        // Check timing patterns along row 6 and col 6
        for (let i = 8; i < count - 8; i++) {
          const expected = i % 2 === 0;
          if (matrix[6][i] !== expected || matrix[i][6] !== expected) {
            return { ok: false, reason: 'Timing pattern mismatch' };
          }
        }
        // Check fixed dark module at (count - 8, 8)
        if (!matrix[count - 8][8]) {
          return { ok: false, reason: 'Fixed dark module missing' };
        }
        return { ok: true, reason: 'OK' };
      }

      function buildQrMatrix(payload, preferredEcc) {
        if (!window.qrcode) {
          throw new Error('qrcode-generator library failed to load.');
        }
        const byteLen = new TextEncoder().encode(payload).length;
        const eccOrder = [preferredEcc, ...['H', 'Q', 'M', 'L'].filter((e) => e !== preferredEcc)];

        for (const ecc of eccOrder) {
          for (let typeNumber = 0; typeNumber <= 40; typeNumber++) {
            try {
              const qr = window.qrcode(typeNumber, ecc);
              qr.addData(payload, 'Byte');
              qr.make();
              const count = qr.getModuleCount();
              const matrix = [];
              for (let r = 0; r < count; r++) {
                const row = [];
                for (let c = 0; c < count; c++) {
                  row.push(qr.isDark(r, c));
                }
                matrix.push(row);
              }
              const check = verifyQrStructure(matrix, count);
              if (!check.ok) {
                throw new Error(check.reason);
              }
              // Infer version from count = 17 + 4 * version
              const version = Math.round((count - 17) / 4);
              return {
                matrix,
                count,
                version,
                ecc,
                fallbackEcc: ecc !== preferredEcc,
                byteLen,
                engine: 'qrcode-generator v1.4.4',
                verified: true,
              };
            } catch (_) {
              // Try next version/ECC
            }
          }
        }
        throw new Error('Unable to encode payload within QR Version 1-40 limits.');
      }

      // Render ALL modules in a SINGLE coordinate space (NO separate/floating finder overlays)
      function buildQrSvgString(qrData, fg, bg, badgeEnabled, badgePct) {
        const totalModules = qrData.count + QUIET_ZONE * 2;
        const viewBoxSize = totalModules * 10; // 10 units per module for crisp integer-like SVG
        const cell = 10;

        const rects = [];
        // Background + 4-module quiet zone
        if (bg && bg !== 'none') {
          rects.push(`<rect x="0" y="0" width="${viewBoxSize}" height="${viewBoxSize}" fill="${escapeXml(bg)}" />`);
        }

        const n = qrData.count, Q = QUIET_ZONE;
        const fill = state.gradient ? 'url(#qg)' : escapeXml(fg);
        if (state.gradient) {
          rects.push(`<defs><linearGradient id="qg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${viewBoxSize}" y2="${viewBoxSize}"><stop offset="0" stop-color="${escapeXml(fg)}"/><stop offset="1" stop-color="${escapeXml(state.fg2)}"/></linearGradient></defs>`);
        }
        const inEye = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
        rects.push(drawModules(qrData.matrix, n, Q, cell, fill, state.moduleShape, inEye));
        [[0, 0], [0, n - 7], [n - 7, 0]].forEach(([r, c]) => {
          const ox = (c + Q) * cell, oy = (r + Q) * cell;
          if (state.eyeShape === 'circle') {
            rects.push(`<circle cx="${ox + 3.5 * cell}" cy="${oy + 3.5 * cell}" r="${3 * cell}" fill="none" stroke="${fill}" stroke-width="${cell}" /><circle cx="${ox + 3.5 * cell}" cy="${oy + 3.5 * cell}" r="${1.5 * cell}" fill="${fill}" />`);
          } else {
            const rx = state.eyeShape === 'rounded' ? cell * 1.8 : 0;
            rects.push(`<rect x="${ox + cell / 2}" y="${oy + cell / 2}" width="${6 * cell}" height="${6 * cell}" rx="${rx}" fill="none" stroke="${fill}" stroke-width="${cell}" /><rect x="${ox + 2 * cell}" y="${oy + 2 * cell}" width="${3 * cell}" height="${3 * cell}" rx="${rx ? cell : 0}" fill="${fill}" />`);
          }
        });

        let badgeSvg = '';
        if (badgeEnabled) {
          const matrixPx = qrData.count * cell;
          const matrixOrigin = QUIET_ZONE * cell;
          const badgeW = (matrixPx * badgePct) / 100;
          const useLogo = state.badgeMode === 'logo' && state.logoData;
          const badgeH = badgeW * (useLogo ? Math.min(state.logoAspect || 1, 1) : 0.56);
          const bx = matrixOrigin + (matrixPx - badgeW) / 2;
          const by = matrixOrigin + (matrixPx - badgeH) / 2;
          const haloPad = cell * 0.6;
          const rx = cell * 0.6;

          const txtColor = contrastRatio(state.badgeColor, '#ffffff') >= 3 ? '#ffffff' : '#0f172a';
          const label = (state.badgeText || '').trim();
          const fs = Math.min(badgeH * 0.44, (badgeW * 0.85) / (Math.max(label.length, 1) * 0.62));
          const inner = useLogo
            ? `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${badgeW.toFixed(1)}" height="${badgeH.toFixed(1)}" rx="${rx.toFixed(1)}" fill="#ffffff" /><image href="${state.logoData}" x="${(bx + cell * 0.3).toFixed(1)}" y="${(by + cell * 0.3).toFixed(1)}" width="${(badgeW - cell * 0.6).toFixed(1)}" height="${(badgeH - cell * 0.6).toFixed(1)}" preserveAspectRatio="xMidYMid meet" />`
            : `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${badgeW.toFixed(1)}" height="${badgeH.toFixed(1)}" rx="${rx.toFixed(1)}" fill="${escapeXml(state.badgeColor)}" stroke="#ffffff" stroke-width="${(cell * 0.25).toFixed(1)}" /><text x="${(bx + badgeW / 2).toFixed(1)}" y="${(by + badgeH / 2 + fs * 0.34).toFixed(1)}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="800" font-size="${fs.toFixed(1)}" fill="${txtColor}">${escapeXml(label)}</text>`;
          badgeSvg = `<g aria-label="center badge"><rect x="${(bx - haloPad).toFixed(1)}" y="${(by - haloPad).toFixed(1)}" width="${(badgeW + haloPad * 2).toFixed(1)}" height="${(badgeH + haloPad * 2).toFixed(1)}" rx="${(rx + haloPad * 0.5).toFixed(1)}" fill="#ffffff" />${inner}</g>`;
        }

        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewBoxSize} ${viewBoxSize}" width="100%" height="100%" shape-rendering="${state.moduleShape === 'square' && state.eyeShape === 'square' ? 'crispEdges' : 'geometricPrecision'}" role="img" aria-label="${escapeXml(state.title || 'QR')} QR Code">${rects.join('')}${badgeSvg}</svg>`;
      }

      function render() {
        els.errorBanner.classList.add('hidden');
        els.errorBanner.textContent = '';

        const payload = (state.url || '').trim() || DEFAULT_URL;
        els.captionUrl.textContent = payload;
        els.cardLabel.textContent = (state.label || '').trim() || 'QR CODE';
        els.cardTitle.textContent = (state.title || '').trim() || 'QR Code';
        els.cardLogo.src = state.logoData || '';
        els.cardLogo.classList.toggle('hidden', !state.logoData);
        document.title = `${els.cardTitle.textContent} · QR Studio`;
        try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (_) {}

        // Enforce Scan-Safe Lock rules if enabled
        let effectiveFg = state.fg;
        let effectiveBg = state.bg;
        let effectiveBadgePct = state.badgePct;
        const warnings = [];
        if (['star', 'heart', 'plus', 'cross', 'sparkle', 'vbars', 'hbars'].includes(state.moduleShape)) {
          warnings.push('Decorative style: scan a printed test with 2-3 phones before publishing.');
        }
        if (state.transparent) {
          warnings.push('Transparent output depends on the surface behind it. Keep strong contrast and test the final placement.');
        }

        if (state.scanSafe) {
          if (state.ecc !== 'H') {
            state.ecc = 'H';
            els.eccSelect.value = 'H';
            warnings.push('Scan-Safe Lock enforced ECC H (30% recovery) for badge resilience.');
          }
          if (state.badgeEnabled && state.badgePct > 16) {
            effectiveBadgePct = 16;
            state.badgePct = 16;
            els.badgeSizeRange.value = '16';
            warnings.push('Scan-Safe Lock capped center badge to 16% of matrix width.');
          }
          const cr = contrastRatio(effectiveFg, effectiveBg);
          if (cr < 4.5) {
            effectiveFg = '#0f172a';
            effectiveBg = '#ffffff';
            state.fg = effectiveFg;
            state.bg = effectiveBg;
            els.fgInput.value = effectiveFg;
            els.bgInput.value = effectiveBg;
            warnings.push('Scan-Safe Lock restored high-contrast #0F172A on #FFFFFF.');
          }
        } else {
          if (state.badgeEnabled && state.badgePct > 16) {
            warnings.push(`Badge width (${state.badgePct}%) exceeds the 16% scan-safe limit; camera scanning may fail.`);
          }
          if (state.badgeEnabled && state.ecc === 'L') {
            warnings.push('ECC L (7%) with a center badge is not scan-safe. Switch to ECC H.');
          }
        }

        const ratio = contrastRatio(effectiveFg, effectiveBg);
        els.fgHex.textContent = effectiveFg.toUpperCase();
        els.bgHex.textContent = state.transparent ? 'Transparent' : effectiveBg.toUpperCase();
        els.bgInput.disabled = state.transparent;
        els.badgePctLabel.textContent = `${effectiveBadgePct}% width`;
        els.contrastReadout.textContent = `CR: ${ratio.toFixed(2)}:1`;
        els.badgeSizeRange.disabled = !state.badgeEnabled;

        if (ratio < 4.5) {
          warnings.push(`Low contrast (${ratio.toFixed(2)}:1). Aim for at least 4.5:1.`);
        }

        if (warnings.length > 0) {
          els.safetyWarning.classList.remove('hidden');
          els.safetyWarning.innerHTML = warnings.map((w) => `&bull; ${escapeXml(w)}`).join('<br />');
        } else {
          els.safetyWarning.classList.add('hidden');
          els.safetyWarning.textContent = '';
        }

        try {
          const qrData = buildQrMatrix(payload, state.ecc);
          if (qrData.fallbackEcc) {
            warnings.push(`ECC downgraded from ${state.ecc} to ${qrData.ecc} to fit payload.`);
          }

          const rawSvg = buildQrSvgString(
            qrData,
            effectiveFg,
            state.transparent ? 'none' : effectiveBg,
            state.badgeEnabled,
            effectiveBadgePct
          )
          const svgString = applyFrame(rawSvg, state.frame, 'm', state.frameText, state.frameColor);

          els.qrMount.innerHTML = svgString;
          lastRenderData = { svgString, qrData, payload };

          // Update Diagnostic Strip
          els.diagDot.className = 'w-2 h-2 rounded-full bg-emerald-400';
          els.diagTitle.className = 'font-semibold text-emerald-300';
          els.diagTitle.textContent = 'Verified Matrix';
          els.diagEngine.textContent = `Engine: ${qrData.engine}`;
          els.diagPayload.textContent = `Payload: ${qrData.byteLen}B`;
          els.diagVerEcc.textContent = `Ver: V${qrData.version} · ECC: ${qrData.ecc}${qrData.fallbackEcc ? ' (fb)' : ''}`;
          els.diagMatrix.textContent = `Matrix: ${qrData.count}×${qrData.count}`;
          els.diagQzCr.textContent = `QZ: ${QUIET_ZONE}m · CR: ${ratio.toFixed(2)}:1`;

          const isScanSafeNow = qrData.verified && ratio >= 4.5 && (!state.badgeEnabled || effectiveBadgePct <= 16);
          els.statusBadge.textContent = isScanSafeNow ? 'SCAN-SAFE' : 'CAUTION';
          els.statusBadge.className = isScanSafeNow
            ? 'px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
            : 'px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30';
        } catch (err) {
          els.diagDot.className = 'w-2 h-2 rounded-full bg-rose-400';
          els.diagTitle.className = 'font-semibold text-rose-300';
          els.diagTitle.textContent = 'Render Error';
          els.errorBanner.classList.remove('hidden');
          els.errorBanner.textContent = err && err.message ? err.message : 'Failed to generate QR code.';
          els.statusBadge.textContent = 'ERROR';
          els.statusBadge.className = 'px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase bg-rose-500/15 text-rose-300 border border-rose-500/30';
        }
      }

      function downloadSvg() {
        if (!lastRenderData) return;
        const blob = new Blob([sizedSvg(lastRenderData.svgString, 1200)], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = slug() + '-qr.svg';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }

      function downloadPng() {
        if (!lastRenderData) return;
        const blob = new Blob([sizedSvg(lastRenderData.svgString, 1200)], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 1200;
          canvas.height = Math.round(1200 * (img.naturalHeight / img.naturalWidth || 1));
          const ctx = canvas.getContext('2d');
          if (!state.transparent) {
            ctx.fillStyle = state.bg;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);
          const a = document.createElement('a');
          a.href = canvas.toDataURL('image/png');
          a.download = slug() + '-qr.png';
          a.click();
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          els.errorBanner.classList.remove('hidden');
          els.errorBanner.textContent = 'PNG export failed in this browser context.';
        };
        img.src = url;
      }

      // Bind controls
      els.urlInput.addEventListener('input', (e) => {
        state.url = e.target.value;
        render();
      });
      els.btnResetUrl.addEventListener('click', () => {
        Object.assign(state, DEFAULTS);
        try { localStorage.removeItem(STORE); } catch (_) {}
        els.logoFile.value = '';
        syncControls();
        render();
      });
      els.scanSafeToggle.addEventListener('change', (e) => {
        state.scanSafe = e.target.checked;
        render();
      });
      els.eccSelect.addEventListener('change', (e) => {
        state.ecc = e.target.value;
        render();
      });
      els.fgInput.addEventListener('input', (e) => {
        state.fg = e.target.value;
        render();
      });
      els.bgInput.addEventListener('input', (e) => {
        state.bg = e.target.value;
        render();
      });
      els.transparentToggle.addEventListener('change', (e) => {
        state.transparent = e.target.checked;
        render();
      });
      els.badgeToggle.addEventListener('change', (e) => {
        state.badgeEnabled = e.target.checked;
        render();
      });
      els.badgeSizeRange.addEventListener('input', (e) => {
        state.badgePct = Number(e.target.value);
        render();
      });
      els.btnDownloadSvg.addEventListener('click', downloadSvg);
      els.btnDownloadPng.addEventListener('click', downloadPng);
      els.btnPrint.addEventListener('click', () => window.print());

      function syncControls() {
        els.urlInput.value = state.url;
        els.labelInput.value = state.label;
        els.titleInput.value = state.title;
        els.scanSafeToggle.checked = state.scanSafe;
        els.eccSelect.value = state.ecc;
        els.fgInput.value = state.fg;
        els.bgInput.value = state.bg;
        els.transparentToggle.checked = Boolean(state.transparent);
        els.bgInput.disabled = Boolean(state.transparent);
        els.badgeToggle.checked = state.badgeEnabled;
        els.badgeSizeRange.value = state.badgePct;
        els.badgeMode.value = state.badgeMode;
        els.badgeText.value = state.badgeText;
        els.badgeColor.value = state.badgeColor;
        markShapes();
        markFrames();
        els.frameText.value = state.frameText;
        els.frameColor.value = state.frameColor;
        els.eyeShape.value = state.eyeShape;
        els.gradToggle.checked = state.gradient;
        els.fg2Input.value = state.fg2;
      }
      Object.assign(els, {
        cardLogo: document.getElementById('cardLogo'), logoRemove: document.getElementById('logoRemove'),
        shapes: document.getElementById('shapes'), frames: document.getElementById('frames'),
        frameText: document.getElementById('frameText'), frameColor: document.getElementById('frameColor'), eyeShape: document.getElementById('eyeShape'),
        gradToggle: document.getElementById('gradToggle'), fg2Input: document.getElementById('fg2Input'),
        templates: document.getElementById('templates'),
      });
      const TEMPLATES = [
        { name: 'Classic', s: { fg: '#0f172a', fg2: '#0f172a', gradient: false, moduleShape: 'square', eyeShape: 'square', badgeColor: '#0284c7' } },
        { name: 'Ocean', s: { fg: '#0369a1', fg2: '#1e3a8a', gradient: true, moduleShape: 'dots', eyeShape: 'rounded', badgeColor: '#0369a1' } },
        { name: 'Sunset', s: { fg: '#c2410c', fg2: '#9f1239', gradient: true, moduleShape: 'rounded', eyeShape: 'rounded', badgeColor: '#c2410c' } },
        { name: 'Forest', s: { fg: '#166534', fg2: '#064e3b', gradient: true, moduleShape: 'dots', eyeShape: 'circle', badgeColor: '#166534' } },
        { name: 'Violet', s: { fg: '#6d28d9', fg2: '#9d174d', gradient: true, moduleShape: 'rounded', eyeShape: 'circle', badgeColor: '#6d28d9' } },
        { name: 'Industrial', s: { fg: '#2b2b2b', fg2: '#b45309', gradient: true, moduleShape: 'square', eyeShape: 'rounded', badgeColor: '#b45309' } },
      ];
      TEMPLATES.forEach((t) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'rounded-lg border border-slate-700 hover:border-sky-500 p-1.5 text-[11px] font-semibold text-white cursor-pointer transition';
        b.innerHTML = `<div class="h-6 rounded mb-1" style="background:linear-gradient(135deg,${t.s.fg},${t.s.gradient ? t.s.fg2 : t.s.fg})"></div>${t.name}`;
        b.addEventListener('click', () => { Object.assign(state, t.s, { bg: '#ffffff', frameColor: t.s.fg }); syncControls(); render(); });
        els.templates.appendChild(b);
      });
const SHAPES = [['square', 'Square'], ['rounded', 'Rounded'], ['dots', 'Dots'], ['small', 'Small squares'], ['diamond', 'Diamonds'], ['vbars', 'Vertical bars'], ['hbars', 'Horizontal bars'], ['star', 'Stars'], ['heart', 'Hearts'], ['plus', 'Plus'], ['cross', 'Crosses'], ['sparkle', 'Sparkles']];
      const SAMPLE = [[1, 1, 0, 1, 1], [1, 0, 1, 1, 0], [0, 1, 1, 0, 1], [1, 1, 0, 1, 1], [1, 0, 1, 0, 1]];
      SHAPES.forEach(([id, name]) => {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.shape = id; b.title = name; b.setAttribute('aria-label', name);
        b.className = 'rounded-lg border border-slate-700 hover:border-sky-500 bg-slate-950 p-1.5 cursor-pointer transition';
        const icon = document.createElement('img');
        icon.src = `svg/shape-${id}.svg`;
        icon.alt = '';
        icon.className = 'w-full h-auto';
        b.appendChild(icon);
        b.addEventListener('click', () => { state.moduleShape = id; markShapes(); render(); });
        els.shapes.appendChild(b);
      });
      function markShapes() {
        els.shapes.querySelectorAll('button').forEach((b) => {
          const on = b.dataset.shape === state.moduleShape;
          b.classList.toggle('border-sky-500', on);
          b.classList.toggle('ring-2', on);
          b.classList.toggle('ring-sky-500/40', on);
        });
      }
const FRAME_IDS = ['none', ...Object.keys(FRAMES)];
      FRAME_IDS.forEach((id) => {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.frame = id;
        b.title = FRAME_NAMES[id] || 'No frame'; b.setAttribute('aria-label', b.title);
        b.className = 'rounded-lg border border-slate-700 hover:border-sky-500 bg-slate-950 p-1.5 cursor-pointer transition flex items-center justify-center aspect-square';
        if (id === 'none') {
          const icon = document.createElement('img');
          icon.src = 'svg/no-frame.svg';
          icon.alt = '';
          icon.className = 'w-6 h-6';
          b.appendChild(icon);
        } else {
          const mini = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 70 70" width="100%" height="100%"><rect width="70" height="70" fill="#ffffff" />${drawModules(SAMPLE, 5, 1, 10, '#475569', 'square', () => false)}</svg>`;
          b.innerHTML = applyFrame(mini, id, 't' + id, 'Scan', '#64748b').replace(/ style="[^"]*"/, ' style="width:100%;height:100%"');
        }
        b.addEventListener('click', () => { state.frame = id; markFrames(); render(); });
        els.frames.appendChild(b);
      });
      function markFrames() {
        els.frames.querySelectorAll('button').forEach((b) => {
          const on = b.dataset.frame === state.frame;
          b.classList.toggle('border-sky-500', on);
          b.classList.toggle('ring-2', on);
          b.classList.toggle('ring-sky-500/40', on);
        });
      }
      els.frameText.addEventListener('input', (e) => { state.frameText = e.target.value; render(); });
      els.frameColor.addEventListener('input', (e) => { state.frameColor = e.target.value; render(); });
      els.eyeShape.addEventListener('change', (e) => { state.eyeShape = e.target.value; render(); });
      els.gradToggle.addEventListener('change', (e) => { state.gradient = e.target.checked; render(); });
      els.fg2Input.addEventListener('input', (e) => { state.fg2 = e.target.value; state.gradient = true; els.gradToggle.checked = true; render(); });
      els.logoRemove.addEventListener('click', () => {
        state.logoData = ''; state.badgeMode = 'text'; els.badgeMode.value = 'text'; els.logoFile.value = ''; render();
      });
      [['labelInput', 'label'], ['titleInput', 'title'], ['badgeText', 'badgeText']].forEach(([id, key]) => {
        els[id].addEventListener('input', (e) => { state[key] = e.target.value; render(); });
      });
      els.badgeColor.addEventListener('input', (e) => { state.badgeColor = e.target.value; render(); });
      els.badgeMode.addEventListener('change', (e) => { state.badgeMode = e.target.value; render(); });
      els.logoFile.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            state.logoData = reader.result;
            state.logoAspect = img.naturalHeight / img.naturalWidth || 1;
            state.badgeMode = 'logo';
            els.badgeMode.value = 'logo';
            render();
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(f);
      });

      // Initial render
      syncControls();
      render();
    })();
  
