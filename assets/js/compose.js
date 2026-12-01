/* ===========================================================
   排版渲染：.docx / .xlsx → PDF
   中文字体按需加载（仅第一次用到 Word / Excel 转换时）
   =========================================================== */
(function () {
  const C = {};
  const L = () => window.PDFLib;

  const PAGE_SIZES = {
    A4: [595.28, 841.89],
    A3: [841.89, 1190.55],
    Letter: [612, 792]
  };

  const CJK = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u303f]/;
  const rgb = (hex) => {
    const m = String(hex || '#000000').replace('#', '');
    const n = parseInt(m.length === 3 ? m.replace(/(.)/g, '$1$1') : m, 16);
    return L().rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  };

  /* ---------------- 字体 ---------------- */
  let fontCache = null;
  async function loadFontBytes(onProgress) {
    if (fontCache) return fontCache;
    if (onProgress) onProgress(3, '正在加载中文字体（第一次会稍慢）');
    if (!window.FONT_NOTO_400) await U.loadScript('assets/fonts/noto-sans-sc-400.js');
    if (!window.FONT_NOTO_700) await U.loadScript('assets/fonts/noto-sans-sc-700.js');
    if (!window.fontkit) await U.loadScript('assets/vendor/fontkit.min.js');
    fontCache = {
      regular: U.b64ToBytes(window.FONT_NOTO_400),
      bold: U.b64ToBytes(window.FONT_NOTO_700)
    };
    return fontCache;
  }
  C.loadFontBytes = loadFontBytes;

  async function embedFonts(doc, onProgress) {
    const fb = await loadFontBytes(onProgress);
    if (!window.fontkit) throw new Error('字体引擎未加载，请刷新页面重试');
    doc.registerFontkit(window.fontkit);
    const regular = await doc.embedFont(fb.regular, { subset: true });
    const bold = await doc.embedFont(fb.bold, { subset: true });
    return { regular, bold };
  }

  /* ---------------- 文本分行 ---------------- */
  function tokensOf(runs, baseSize) {
    const toks = [];
    runs.forEach((r) => {
      if (r.type === 'br') { toks.push({ br: true }); return; }
      if (r.type === 'pagebreak') { toks.push({ pb: true }); return; }
      if (r.type === 'img') { toks.push({ img: r }); return; }
      const fmt = {
        bold: !!(r.fmt && r.fmt.bold),
        size: (r.fmt && r.fmt.size) || baseSize,
        color: (r.fmt && r.fmt.color) || null,
        italic: !!(r.fmt && r.fmt.italic)
      };
      const s = String(r.text || '');
      let buf = '';
      for (const ch of s) {
        if (CJK.test(ch)) {
          if (buf) { toks.push({ t: buf, fmt }); buf = ''; }
          toks.push({ t: ch, fmt });
        } else if (/\s/.test(ch)) {
          if (buf) { toks.push({ t: buf, fmt }); buf = ''; }
          toks.push({ t: ' ', fmt, space: true });
        } else {
          buf += ch;
          if (/[，。；：、！？,.;:!?)\]】》]$/.test(ch)) { toks.push({ t: buf, fmt }); buf = ''; }
        }
      }
      if (buf) toks.push({ t: buf, fmt });
    });
    return toks;
  }

  function makeLineBreaker(fonts, scale) {
    const measure = (t, fmt) => {
      const f = fmt.bold ? fonts.bold : fonts.regular;
      try { return f.widthOfTextAtSize(t, fmt.size * scale); } catch (e) { return t.length * fmt.size * scale * 0.55; }
    };

    return function breakLines(toks, maxW) {
      const lines = [];
      let cur = [];
      let w = 0;

      const push = () => {
        while (cur.length && cur[cur.length - 1].space) cur.pop();
        lines.push(cur);
        cur = [];
        w = 0;
      };

      toks.forEach((tk) => {
        if (tk.br) { push(); return; }
        if (tk.img || tk.pb) { tk.block = true; push(); lines.push([tk]); return; }
        let width = measure(tk.t, tk.fmt);
        if (tk.space && cur.length === 0) return; // 行首空格丢掉

        if (w + width > maxW && cur.length) {
          push();
          if (tk.space) return;
        }
        if (width > maxW && !CJK.test(tk.t) && tk.t.length > 1) {
          /* 超长英文单词按字符切 */
          let piece = '';
          for (const ch of tk.t) {
            const nw = measure(piece + ch, tk.fmt);
            if (w + nw > maxW && (piece || cur.length)) {
              if (piece) cur.push({ t: piece, fmt: tk.fmt, w: measure(piece, tk.fmt) });
              push();
              piece = ch;
            } else {
              piece += ch;
            }
          }
          if (piece) {
            cur.push({ t: piece, fmt: tk.fmt, w: measure(piece, tk.fmt) });
            w += measure(piece, tk.fmt);
          }
          return;
        }
        cur.push({ t: tk.t, fmt: tk.fmt, w: width, space: !!tk.space });
        w += width;
      });
      if (cur.length) push();
      return lines;
    };
  }

  /* ===========================================================
     DOCX → PDF
     =========================================================== */
  C.docxToPdf = async function (docxBytes, opt, onProgress) {
    const parsed = window.OFFICE.parseDocx(docxBytes);
    const doc = await L().PDFDocument.create();
    const fonts = await embedFonts(doc, onProgress);

    const sizeKey = opt.page || 'A4';
    const base = PAGE_SIZES[sizeKey] || PAGE_SIZES.A4;
    const landscape = opt.orientation === 'landscape';
    const pageW = landscape ? base[1] : base[0];
    const pageH = landscape ? base[0] : base[1];

    let m = parsed.margin;
    if (opt.margin === 'normal') m = { top: 72, right: 72, bottom: 72, left: 72 };
    if (opt.margin === 'narrow') m = { top: 36, right: 36, bottom: 36, left: 36 };

    const scale = opt.fontScale || 1;
    const breakLines = makeLineBreaker(fonts, scale);

    const left = m.left;
    const contentW = pageW - m.left - m.right;
    const bottom = m.bottom;

    let page = doc.addPage([pageW, pageH]);
    let y = pageH - m.top;

    const newPage = () => {
      page = doc.addPage([pageW, pageH]);
      y = pageH - m.top;
    };
    const ensure = (h) => {
      if (y - h < bottom) newPage();
    };

    const fontOf = (bold) => (bold ? fonts.bold : fonts.regular);
    const colorOf = (c) => (c ? rgb(c) : L().rgb(0.09, 0.11, 0.16));

    const total = parsed.blocks.length;
    let done = 0;

    /* 绘制一行 */
    function drawLine(line, align, x0, maxW, lineSize) {
      const used = line.reduce((a, s) => a + (s.w || 0), 0);
      const gaps = line.filter((s) => s.space).length;
      let extra = 0;
      if (align === 'both' && gaps > 0 && maxW - used > 0 && maxW - used < maxW * 0.4) {
        extra = (maxW - used) / gaps;
      }
      let x = x0;
      if (align === 'center') x = x0 + (maxW - used) / 2;
      else if (align === 'right') x = x0 + (maxW - used);
      else if (align === 'both' && extra === 0) x = x0;

      line.forEach((s) => {
        page.drawText(s.t, {
          x: x,
          y: y - lineSize * 0.82,
          size: s.fmt.size * scale,
          font: fontOf(s.fmt.bold),
          color: colorOf(s.fmt.color)
        });
        x += (s.w || 0) + (s.space ? extra : 0);
      });
    }

    /* 图片 */
    function drawImage(imgRun) {
      const data = parsed.media[imgRun.rid];
      if (!data) return;
      let w = imgRun.w || 0;
      let h = imgRun.h || 0;
      if (!w || !h) { w = contentW * 0.6; h = w * 0.6; }
      if (w > contentW) { h = h * (contentW / w); w = contentW; }
      const maxH = pageH - m.top - bottom;
      if (h > maxH) { w = w * (maxH / h); h = maxH; }
      ensure(h + 6);
      let embedded;
      const file = data.path.toLowerCase();
      try {
        if (/\.png$/.test(file)) embedded = doc.embedPng(data.bytes);
        else if (/\.(jpe?g)$/.test(file)) embedded = doc.embedJpg(data.bytes);
        else return;
      } catch (e) { return; }
      Promise.resolve(embedded).then((img) => {
        page.drawImage(img, { x: left + (contentW - w) / 2, y: y - h, width: w, height: h });
      });
      y -= h + 8;
    }

    /* 段落 */
    function drawParagraph(p) {
      const baseSize = (p.styleSize || parsed.defaultSize || 10.5);
      const headingSize = [0, 20, 16, 14, 12.5, 11.5, 11][p.heading] || baseSize;
      const size = p.heading ? Math.max(baseSize, headingSize) : baseSize;

      const runs = p.runs.length ? p.runs : [{ type: 'text', text: '', fmt: {} }];
      const toks = tokensOf(runs, size);
      if (p.list) {
        toks.unshift({ t: '•  ', fmt: { size, bold: false, color: '#374151' } });
      }

      const indentL = Math.min(p.indentL || 0, 120) + (p.list ? (p.listLevel || 0) * 18 : 0);
      const firstExtra = p.firstLine || 0;
      const hang = p.hanging || 0;
      const maxW = Math.max(40, contentW - indentL - (p.indentR || 0));

      const lines = breakLines(toks, maxW);
      const lineH = size * scale * (p.lineRule ? 1.62 : 1.72);
      const before = p.before != null && p.before > 0 ? p.before : (p.heading ? 14 : 0);
      const after = p.after != null && p.after > 0 ? p.after : (p.heading ? 8 : 4);

      if (!lines.length) {
        y -= (size * 0.9) * scale;
        return;
      }

      y -= before;
      if (p.heading) {
        const need = lineH * Math.min(lines.length, 2) + after;
        if (y - need < bottom) newPage();
      }

      lines.forEach((line, li) => {
        if (line.length === 1 && line[0].block) {
          if (line[0].img) { drawImage(line[0].img); return; }
          if (line[0].pb) { newPage(); return; }
        }
        ensure(lineH);
        const x0 = left + indentL + (li === 0 ? firstExtra - hang : -hang);
        const align = p.align === 'both' && li === lines.length - 1 ? 'left' : p.align;
        drawLine(line, align, x0, maxW, size * scale);
        y -= lineH;
      });
      y -= after;
    }

    /* 表格 */
    function drawTable(tbl) {
      const rows = tbl.rows || [];
      if (!rows.length) return;

      const need = Math.max.apply(null, rows.map((r) => r.cells.reduce((a, c) => a + c.span, 0)));
      const target = tbl.widthPct ? contentW * (tbl.widthPct / 100)
        : (tbl.widthDxa || null);

      let widths = (tbl.grid || []).slice();
      let sum = widths.reduce((a, b) => a + b, 0);

      /* 网格宽度不可信（缺失或明显偏小）时平均分配 */
      const usable = target ? sum >= target * 0.5 : sum > 0;
      if (!widths.length || !usable) {
        const base = Math.min(contentW, target || contentW);
        widths = new Array(need).fill(base / need);
      } else {
        while (widths.length < need) widths.push(sum / widths.length || contentW / need);
        const scaleTo = target ? target : sum;
        widths = widths.map((w) => w * (scaleTo / sum));
      }
      let total = widths.reduce((a, b) => a + b, 0);
      if (total > contentW) { widths = widths.map((w) => w * (contentW / total)); total = contentW; }

      const pad = 4;
      const fs = Math.min(10, (parsed.defaultSize || 10.5) * 0.95);
      const lh = fs * 1.5;

      const cellLines = (cell, w) => {
        const toks = [];
        cell.blocks.forEach((b, bi) => {
          if (b.type !== 'p') return;
          if (bi) toks.push({ br: true });
          b.runs.forEach((r) => {
            if (r.type === 'text') toks.push({ t: r.text, fmt: { size: fs, bold: !!(r.fmt && r.fmt.bold) } });
            if (r.type === 'br') toks.push({ br: true });
          });
        });
        const lines = breakLines(toks, Math.max(20, w - pad * 2));
        return lines.length ? lines : [[]];
      };

      const rowHeights = rows.map((row) => {
        let maxLines = 1;
        let ci = 0;
        row.cells.forEach((cell) => {
          const w = widths.slice(ci, ci + cell.span).reduce((a, b) => a + b, 0);
          const l = cellLines(cell, w).length;
          if (l > maxLines) maxLines = l;
          ci += cell.span;
        });
        return Math.max(lh + pad * 1.6, maxLines * lh + pad * 1.6);
      });

      const headerRows = rows.filter((r) => r.header).length;

      rows.forEach((row, ri) => {
        const h = rowHeights[ri];
        if (y - h < bottom) {
          newPage();
          /* 新页重复表头 */
          for (let hr = 0; hr < headerRows; hr++) {
            drawRow(rows[hr], rowHeights[hr]);
          }
        }
        drawRow(row, h);
      });

      function drawRow(row, h) {
        let x = left;
        let ci = 0;
        row.cells.forEach((cell) => {
          const w = widths.slice(ci, ci + cell.span).reduce((a, b) => a + b, 0);
          if (cell.fill && cell.fill !== 'auto') {
            page.drawRectangle({
              x: x, y: y - h, width: w, height: h,
              color: rgb('#' + cell.fill)
            });
          }
          if (!tbl.borderless) {
            page.drawRectangle({
              x: x, y: y - h, width: w, height: h,
              borderColor: L().rgb(0.78, 0.81, 0.85), borderWidth: 0.6
            });
          }
          const lines = cellLines(cell, w);
          lines.forEach((line, li) => {
            if (!line.length) return;
            let lx = x + pad;
            const ly = y - pad - lh * 0.72 - li * lh;
            line.forEach((s) => {
              if (!s.t) return;
              page.drawText(s.t, {
                x: lx, y: ly,
                size: fs * scale,
                font: fontOf(s.fmt.bold),
                color: rgb('#111827')
              });
              lx += s.w || 0;
            });
          });
          x += w;
          ci += cell.span;
        });
        y -= h;
      }
      y -= 10;
    }

    for (let i = 0; i < parsed.blocks.length; i++) {
      const b = parsed.blocks[i];
      if (b.type === 'p') drawParagraph(b);
      else if (b.type === 'tbl') drawTable(b);
      done++;
      if (i % 6 === 5) {
        if (onProgress) onProgress(10 + Math.round((done / total) * 80), '正在排版第 ' + (i + 1) + ' / ' + total + ' 段');
        await U.sleep(0);
      }
    }

    const data = await doc.save();
    return {
      blob: new Blob([data], { type: 'application/pdf' }),
      pages: doc.getPageCount(),
      blocks: parsed.blocks.length
    };
  };

  /* ===========================================================
     XLSX → PDF
     =========================================================== */
  C.xlsxToPdf = async function (xlsxBytes, opt, onProgress) {
    const parsed = window.OFFICE.parseXlsx(xlsxBytes);
    if (!parsed.sheets.length) throw new Error('这个文件里没有工作表');
    const doc = await L().PDFDocument.create();
    const fonts = await embedFonts(doc, onProgress);

    const sizeKey = opt.page || 'A4';
    const base = PAGE_SIZES[sizeKey] || PAGE_SIZES.A4;
    const m = opt.margin === 'narrow' ? 24 : 36;

    const sheets = opt.allSheets ? parsed.sheets : [parsed.sheets[0]];
    const totalRows = sheets.reduce((a, s) => a + s.rows.length, 0) || 1;
    let processed = 0;

    sheets.forEach((sheet, si) => {
      const rows = sheet.rows;
      if (!rows.length) return;

      /* 列宽（字符宽 → pt） */
      const colCount = Math.max(1, sheet.colCount || 1);
      let widths = [];
      for (let c = 0; c < colCount; c++) {
        const w = sheet.colWidths[c];
        widths.push(w ? Math.max(28, Math.min(260, w * 5.6)) : 52);
      }

      const landscape = opt.orientation === 'landscape' ||
        (opt.orientation === 'auto' && widths.reduce((a, b) => a + b, 0) > base[1] - m * 2);
      const pageW = landscape ? base[1] : base[0];
      const pageH = landscape ? base[0] : base[1];
      const contentW = pageW - m * 2;

      let total = widths.reduce((a, b) => a + b, 0);
      let fit = 1;
      if (total > contentW) fit = contentW / total;
      widths = widths.map((w) => w * fit);
      total = widths.reduce((a, b) => a + b, 0);

      /* 合并单元格索引 */
      const cover = {};
      const spans = {};
      (sheet.merges || []).forEach((mg) => {
        spans[mg.r1 + ',' + mg.c1] = { cs: mg.c2 - mg.c1 + 1, rs: mg.r2 - mg.r1 + 1 };
        for (let r = mg.r1; r <= mg.r2; r++) {
          for (let c = mg.c1; c <= mg.c2; c++) {
            if (r !== mg.r1 || c !== mg.c1) cover[r + ',' + c] = 1;
          }
        }
      });

      const FS = 9;
      const LH = 12;
      const rowH = (ri) => {
        const h = sheet.rowHeights ? sheet.rowHeights[ri] : null;
        return Math.max(16, Math.min(160, (h && h > 4 ? h : 16)));
      };

      let page = doc.addPage([pageW, pageH]);
      let y = pageH - m;
      const newPage = () => { page = doc.addPage([pageW, pageH]); y = pageH - m; };
      const fontOf = (bold) => (bold ? fonts.bold : fonts.regular);

      /* 工作表名 */
      if (opt.showName) {
        page.drawText(sheet.name, { x: m, y: y - 12, size: 12, font: fonts.bold, color: rgb('#111827') });
        y -= 24;
      }

      const headerRow = 0;
      let drawingHeader = false;

      const drawRow = (ri) => {
        const row = rows[ri];
        const h = rowH(ri);
        if (y - h < m) {
          newPage();
          if (opt.repeatHeader && ri !== headerRow) drawRow(headerRow);
        }
        const isHeader = drawingHeader || (opt.headerBold && ri === 0);
        let x = m;
        let ci = 0;
        while (ci < colCount) {
          const cell = row[ci];
          const key = ri + ',' + ci;
          if (cover[key]) { ci++; continue; }

          let w = widths[ci] || 0;
          const span = spans[key];
          let hh = h;
          if (span) {
            for (let cc = 1; cc < span.cs; cc++) w += widths[ci + cc] || 0;
            for (let rr = 1; rr < span.rs; rr++) hh += rowH(ri + rr);
          }

          if (isHeader) {
            page.drawRectangle({ x: x, y: y - hh, width: w, height: hh, color: rgb('#f3f4f6') });
          }
          if (opt.grid !== false) {
            page.drawRectangle({
              x: x, y: y - hh, width: w, height: hh,
              borderColor: L().rgb(0.85, 0.87, 0.9), borderWidth: 0.5
            });
          }

          if (cell && cell.v !== '' && cell.v != null) {
            const text = String(cell.v);
            const bold = isHeader;
            const font = fontOf(bold);
            const avail = w - 8;
            let shown = text;
            if (font.widthOfTextAtSize(shown, FS) > avail) {
              while (shown.length > 1 && font.widthOfTextAtSize(shown + '…', FS) > avail) shown = shown.slice(0, -1);
              shown = shown + '…';
            }
            const tw = font.widthOfTextAtSize(shown, FS);
            const alignRight = cell.num || /^[\d.,%\-+]+$/.test(text);
            const tx = alignRight ? x + w - 4 - tw : x + 4;
            page.drawText(shown, {
              x: Math.max(x + 3, tx),
              y: y - LH - 2,
              size: FS,
              font: font,
              color: rgb('#111827')
            });
          }

          ci += span ? span.cs : 1;
          x += w;
        }
        y -= h;
        drawingHeader = false;
        processed++;
      };

      rows.forEach((row, ri) => {
        drawingHeader = false;
        drawRow(ri);
      });

      if (onProgress && sheets.length > 1) {
        onProgress(10 + Math.round((processed / totalRows) * 80), '正在排版工作表「' + sheet.name + '」');
      }
    });

    const data = await doc.save();
    return {
      blob: new Blob([data], { type: 'application/pdf' }),
      pages: doc.getPageCount(),
      sheets: sheets.length
    };
  };

  window.COMPOSE = C;
})();
