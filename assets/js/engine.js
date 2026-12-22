/* ===========================================================
   PDF 处理引擎 —— 全部在浏览器本地执行，文件不会离开本机
   依赖：pdf-lib（读写 / 加密）、pdf.js（渲染与文字提取）
   =========================================================== */
(function () {
  const E = {};
  const L = () => window.PDFLib;

  try {
    if (window.pdfjsLib) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdf.worker.min.js';
    }
  } catch (e) {}

  const readBuf = (file) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(new Uint8Array(r.result));
    r.onerror = () => reject(new Error('读取文件失败：' + file.name));
    r.readAsArrayBuffer(file);
  });
  E.readBuf = readBuf;

  async function loadDoc(bytes, password) {
    const opts = { updateMetadata: false };
    if (password !== undefined && password !== null) opts.password = password;
    try {
      return await L().PDFDocument.load(bytes, opts);
    } catch (e) {
      const msg = String(e && e.message || e);
      if (/encrypt|password/i.test(msg)) {
        const err = new Error('这个 PDF 有密码保护，暂时读不了；请先用「修复 PDF」试试，或者让发送方取消密码后再上传');
        err.encrypted = true;
        throw err;
      }
      throw new Error('无法读取这个 PDF：' + msg);
    }
  }
  E.loadDoc = loadDoc;

  E.pageCount = async function (file) {
    const bytes = await readBuf(file);
    const doc = await loadDoc(bytes);
    return doc.getPageCount();
  };

  E.isEncrypted = async function (file) {
    const bytes = await readBuf(file);
    try {
      const doc = await L().PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
      return !!doc.isEncrypted;
    } catch (e) {
      return true;
    }
  };

  function tick(onProgress, done, total, label) {
    if (typeof onProgress === 'function') onProgress(Math.round((done / total) * 100), label || '');
  }

  function range(a, b) {
    const arr = [];
    for (let i = a; i <= b; i++) arr.push(i);
    return arr;
  }

  /* ---------------- 合并 ---------------- */
  E.merge = async function (files, onProgress) {
    const out = await L().PDFDocument.create();
    let totalPages = 0;
    for (let i = 0; i < files.length; i++) {
      const bytes = await readBuf(files[i]);
      const src = await loadDoc(bytes);
      const copied = await out.copyPages(src, src.getPageIndices());
      copied.forEach((p) => out.addPage(p));
      totalPages += copied.length;
      tick(onProgress, i + 1, files.length, '正在合并 ' + files[i].name);
    }
    if (!totalPages) throw new Error('这些文件里没有可用的页面');
    out.setProducer('轻页工具箱');
    const data = await out.save();
    return { blob: new Blob([data], { type: 'application/pdf' }), pages: totalPages };
  };

  /* ---------------- 拆分（页码范围） ---------------- */
  E.parseRanges = function (text, pageCount) {
    const groups = [];
    String(text || '').split(/[,，;；]/).forEach((seg) => {
      const s = seg.trim();
      if (!s) return;
      const m = s.match(/^(\d+)\s*-\s*(\d+)$/);
      if (m) {
        let a = parseInt(m[1], 10), b = parseInt(m[2], 10);
        if (a > b) { const t = a; a = b; b = t; }
        a = Math.max(1, a); b = Math.min(pageCount, b);
        if (a <= b) groups.push({ label: a + '-' + b, pages: range(a, b) });
        return;
      }
      const n = parseInt(s, 10);
      if (n >= 1 && n <= pageCount) groups.push({ label: String(n), pages: [n] });
    });
    return groups;
  };

  /* mode: 'each' 每页一个；'ranges' 按范围 */
  E.split = async function (file, mode, rangeText, onProgress) {
    const bytes = await readBuf(file);
    const src = await loadDoc(bytes);
    const total = src.getPageCount();
    const base = U.stripExt(file.name);

    let groups;
    if (mode === 'ranges') {
      groups = E.parseRanges(rangeText, total);
      if (!groups.length) throw new Error('没有解析到有效页码，请检查页码范围（例如 1-3,5,8）');
    } else {
      groups = range(1, total).map((n) => ({ label: String(n), pages: [n] }));
    }

    const results = [];
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      const doc = await L().PDFDocument.create();
      const copied = await doc.copyPages(src, g.pages.map((n) => n - 1));
      copied.forEach((p) => doc.addPage(p));
      const data = await doc.save();
      results.push({ name: base + '_第' + g.label + '页.pdf', data });
      tick(onProgress, i + 1, groups.length, '正在拆分第 ' + g.label + ' 页');
    }
    return results;
  };

  /* ---------------- 旋转 ---------------- */
  E.rotate = async function (file, angle, pagesText, onProgress) {
    const bytes = await readBuf(file);
    const doc = await loadDoc(bytes);
    const total = doc.getPageCount();
    let targets;
    if (pagesText && String(pagesText).trim()) {
      const groups = E.parseRanges(pagesText, total);
      targets = new Set();
      groups.forEach((g) => g.pages.forEach((n) => targets.add(n - 1)));
      if (!targets.size) throw new Error('没有解析到有效页码');
    } else {
      targets = new Set(doc.getPageIndices());
    }
    Array.from(targets).forEach((idx, i) => {
      const page = doc.getPage(idx);
      page.setRotation(L().degrees((page.getRotation().angle + angle + 360) % 360));
      tick(onProgress, i + 1, targets.size, '正在旋转第 ' + (idx + 1) + ' 页');
    });
    const data = await doc.save();
    return { blob: new Blob([data], { type: 'application/pdf' }), pages: total };
  };

  /* ---------------- 排列 / 删除 / 单页旋转 ---------------- */
  E.organize = async function (file, ops, onProgress) {
    if (!ops.length) throw new Error('至少要保留一页');
    const bytes = await readBuf(file);
    const src = await loadDoc(bytes);
    const out = await L().PDFDocument.create();
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      const [page] = await out.copyPages(src, [op.index]);
      if (op.rotate) {
        page.setRotation(L().degrees((page.getRotation().angle + op.rotate + 360) % 360));
      }
      out.addPage(page);
      tick(onProgress, i + 1, ops.length, '正在整理第 ' + (i + 1) + ' 页');
    }
    const data = await out.save();
    return { blob: new Blob([data], { type: 'application/pdf' }), pages: ops.length };
  };

  /* ---------------- 水印 ---------------- */
  E.watermark = async function (file, opt, onProgress) {
    const bytes = await readBuf(file);
    const doc = await loadDoc(bytes);
    const pages = doc.getPages();
    const png = U.textToPng(opt.text, {
      fontSize: Math.round(opt.size * 6),
      color: opt.color,
      bold: true
    });
    const img = await doc.embedPng(png.dataUrl);
    const ratio = opt.size / png.height;

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      const pw = page.getWidth(), ph = page.getHeight();

      if (opt.tile) {
        const w = png.width * ratio, h = png.height * ratio;
        const rad = (Math.abs(opt.angle) * Math.PI) / 180;
        const rotW = w * Math.cos(rad) + h * Math.sin(rad);
        const rotH = w * Math.sin(rad) + h * Math.cos(rad);
        const stepX = Math.max(w * 1.25, rotW * 1.04);
        const stepY = Math.max(h * 1.7, rotH * 1.16);
        let row = 0;
        for (let y = -rotH; y < ph + rotH; y += stepY) {
          const offset = row++ % 2 ? stepX / 2 : 0;
          for (let x = -rotW; x < pw + rotW; x += stepX) {
            page.drawImage(img, {
              x: x + offset, y: y, width: w, height: h,
              opacity: opt.opacity,
              rotate: L().degrees(opt.angle)
            });
          }
        }
      } else {
        const w = png.width * ratio, h = png.height * ratio;
        const pos = opt.position;
        let x = (pw - w) / 2, y = (ph - h) / 2;
        if (pos === 'top') y = ph - h - 48;
        if (pos === 'bottom') y = 48;
        if (pos === 'left') { x = 48; y = (ph - h) / 2; }
        if (pos === 'right') { x = pw - w - 48; y = (ph - h) / 2; }
        page.drawImage(img, {
          x: x, y: y, width: w, height: h,
          opacity: opt.opacity,
          rotate: L().degrees(opt.angle)
        });
      }
      tick(onProgress, i + 1, pages.length, '正在给第 ' + (i + 1) + ' 页加水印');
      if (i % 6 === 5) await U.sleep(0);
    }
    const data = await doc.save();
    return { blob: new Blob([data], { type: 'application/pdf' }), pages: pages.length };
  };

  /* ---------------- 页码 ---------------- */
  E.pageNumber = async function (file, opt, onProgress) {
    const bytes = await readBuf(file);
    const doc = await loadDoc(bytes);
    const pages = doc.getPages();
    const cache = {};

    const label = (n) => {
      const total = pages.length + opt.start - 1;
      switch (opt.format) {
        case 'n-of-total': return n + ' / ' + total;
        case 'page-n': return '第 ' + n + ' 页';
        case 'page-n-of-total': return '第 ' + n + ' 页 / 共 ' + total + ' 页';
        case 'dash': return '- ' + n + ' -';
        default: return String(n);
      }
    };

    for (let i = 0; i < pages.length; i++) {
      if (opt.skipFirst && i === 0) continue;
      const page = pages[i];
      const pw = page.getWidth(), ph = page.getHeight();
      const text = label(i + opt.start);

      if (!cache[text]) {
        cache[text] = U.textToPng(text, {
          fontSize: Math.round(opt.size * 6),
          color: opt.color,
          bold: false
        });
      }
      const png = cache[text];
      if (!cache['__img_' + text]) {
        cache['__img_' + text] = await doc.embedPng(png.dataUrl);
      }
      const img = cache['__img_' + text];
      const ratio = opt.size / png.height;
      const w = png.width * ratio, h = png.height * ratio;
      const m = opt.margin;

      let x = (pw - w) / 2;
      let y = m;
      if (opt.position === 'bottom-right') x = pw - w - m;
      if (opt.position === 'bottom-left') x = m;
      if (opt.position === 'top-center') y = ph - h - m;
      if (opt.position === 'top-right') { x = pw - w - m; y = ph - h - m; }
      if (opt.position === 'top-left') { x = m; y = ph - h - m; }

      page.drawImage(img, { x: x, y: y, width: w, height: h, opacity: 1 });
      tick(onProgress, i + 1, pages.length, '正在写入第 ' + (i + 1) + ' 页页码');
      if (i % 8 === 7) await U.sleep(0);
    }
    const data = await doc.save();
    return { blob: new Blob([data], { type: 'application/pdf' }), pages: pages.length };
  };

  /* ---------------- 渲染（pdf.js） ---------------- */
  /* 注意：pdf.js 会把这个 buffer 转移（detach）到 worker，之后原件就空了。
     所以这里一定要送副本，否则同一个字节数组没法再交给 pdf-lib 用。 */
  async function openPdfJs(bytes) {
    if (!window.pdfjsLib) throw new Error('渲染组件未加载，请刷新页面重试');
    const copy = bytes && bytes.byteLength ? new Uint8Array(bytes) : bytes;
    return window.pdfjsLib.getDocument({ data: copy }).promise;
  }
  E.openPdfJs = openPdfJs;

  E.renderPage = async function (pdf, pageNo, scale) {
    const page = await pdf.getPage(pageNo);
    const viewport = page.getViewport({ scale: scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: viewport }).promise;
    page.cleanup();
    return canvas;
  };

  /* ---------------- PDF 转图片 ---------------- */
  E.pdfToImages = async function (file, opt, onProgress, pagesWanted) {
    const bytes = await readBuf(file);
    const pdf = await openPdfJs(bytes);
    const scale = (opt.dpi || 150) / 72;
    const mime = opt.format === 'png' ? 'image/png' : 'image/jpeg';
    const ext = opt.format === 'png' ? 'png' : 'jpg';
    const base = U.stripExt(file.name);
    const out = [];
    const list = pagesWanted && pagesWanted.length ? pagesWanted : range(1, pdf.numPages);
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      const canvas = await E.renderPage(pdf, i, scale);
      const blob = await new Promise((r) => canvas.toBlob(r, mime, opt.quality || 0.92));
      const data = new Uint8Array(await blob.arrayBuffer());
      out.push({ name: base + '_第' + i + '页.' + ext, data: data });
      canvas.width = canvas.height = 0;
      tick(onProgress, k + 1, list.length, '正在渲染第 ' + i + ' / ' + pdf.numPages + ' 页');
    }
    return out;
  };

  /* ---------------- 图片转 PDF ---------------- */
  async function toJpegBytes(file) {
    const bmp = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.94));
    return { data: new Uint8Array(await blob.arrayBuffer()), w: bmp.width, h: bmp.height };
  }

  E.imagesToPdf = async function (files, opt, onProgress) {
    const doc = await L().PDFDocument.create();
    const A4 = [595.28, 841.89];

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const isPng = /\.png$/i.test(f.name) || f.type === 'image/png';
      let embedded, w, h;
      try {
        const buf = await readBuf(f);
        embedded = isPng ? await doc.embedPng(buf) : await doc.embedJpg(buf);
        w = embedded.width;
        h = embedded.height;
      } catch (err) {
        const jpg = await toJpegBytes(f);
        embedded = await doc.embedJpg(jpg.data);
        w = jpg.w;
        h = jpg.h;
      }

      let pw, ph;
      if (opt.pageSize === 'a4') {
        pw = A4[0]; ph = A4[1];
        if (opt.orientation === 'landscape') { pw = A4[1]; ph = A4[0]; }
        if (opt.orientation === 'auto' && w > h) { pw = A4[1]; ph = A4[0]; }
      } else {
        pw = w + opt.margin * 2;
        ph = h + opt.margin * 2;
      }

      const page = doc.addPage([pw, ph]);
      const availW = pw - opt.margin * 2;
      const availH = ph - opt.margin * 2;
      const k = Math.min(availW / w, availH / h);
      const dw = w * k, dh = h * k;
      page.drawImage(embedded, {
        x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh
      });
      tick(onProgress, i + 1, files.length, '正在加入第 ' + (i + 1) + ' 张图片');
      if (i % 5 === 4) await U.sleep(0);
    }
    const data = await doc.save();
    return { blob: new Blob([data], { type: 'application/pdf' }), pages: files.length };
  };

  /* ---------------- 压缩 ---------------- */
  E.compress = async function (file, opt, onProgress) {
    const before = file.size;
    const bytes = await readBuf(file);

    if (opt.mode === 'lossless') {
      const doc = await loadDoc(bytes);
      const data = await doc.save({ useObjectStreams: true, addDefaultPage: false });
      return keepSmaller(file, data, before, doc.getPageCount());
    }

    const pdf = await openPdfJs(bytes);
    const scale = (opt.dpi || 120) / 72;
    const outDoc = await L().PDFDocument.create();

    for (let i = 1; i <= pdf.numPages; i++) {
      const canvas = await E.renderPage(pdf, i, scale);
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', opt.quality || 0.6));
      const jpg = await outDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      const pw = canvas.width / scale, ph = canvas.height / scale;
      const page = outDoc.addPage([pw, ph]);
      page.drawImage(jpg, { x: 0, y: 0, width: pw, height: ph });
      canvas.width = canvas.height = 0;
      tick(onProgress, i, pdf.numPages, '正在压缩第 ' + i + ' / ' + pdf.numPages + ' 页');
    }
    const data = await outDoc.save({ useObjectStreams: true });
    return keepSmaller(file, data, before, pdf.numPages);
  };

  // 压不小就保留原文件，别让用户下载一个更大的
  function keepSmaller(file, data, before, pages) {
    if (data.byteLength >= before * 0.97) {
      return { blob: file, before: before, after: before, pages: pages, kept: true };
    }
    return {
      blob: new Blob([data], { type: 'application/pdf' }),
      before: before,
      after: data.byteLength,
      pages: pages,
      kept: false
    };
  }

  /* ===========================================================
     文字提取：把每页的文字连同坐标一起拿出来
     =========================================================== */
  const isCJK = (ch) => /[\u3000-\u9fff\uff00-\uffef]/.test(ch || '');

  E.pageText = async function (file, onProgress) {
    const bytes = await readBuf(file);
    const pdf = await openPdfJs(bytes);
    const pages = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const vp = page.getViewport({ scale: 1 });
      const tc = await page.getTextContent();
      const items = [];
      tc.items.forEach((it) => {
        /* 有些 PDF 的文本层夹着 NUL 等控制字符（\u0000 等），留着会污染
           转出来的 Word / Excel / 文本，这里直接清掉 */
        const str = String(it.str == null ? '' : it.str)
          .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
        if (!str.length) return;
        const t = it.transform || [1, 0, 0, 1, 0, 0];
        const size = Math.sqrt(t[2] * t[2] + t[3] * t[3]) || Math.abs(t[3]) || 10;
        items.push({
          text: str,
          x: t[4],
          y: t[5],
          w: typeof it.width === 'number' ? it.width : str.length * size * 0.5,
          size: Math.round(size * 10) / 10
        });
      });
      pages.push({ page: p, width: vp.width, height: vp.height, items: items });
      page.cleanup();
      tick(onProgress, p, pdf.numPages, '正在读取第 ' + p + ' / ' + pdf.numPages + ' 页文字');
    }
    return pages;
  };

  /* 把一页的碎片按纵坐标合成行，并按横向间距切成片段 */
  E.groupLines = function (pageData) {
    const lines = [];
    pageData.items.forEach((it) => {
      const tol = Math.max(2.2, it.size * 0.34);
      let line = null;
      for (let i = 0; i < lines.length; i++) {
        if (Math.abs(lines[i].y - it.y) <= Math.max(tol, lines[i].size * 0.34)) { line = lines[i]; break; }
      }
      if (!line) {
        line = { y: it.y, size: it.size, items: [] };
        lines.push(line);
      }
      line.items.push(it);
      if (it.size > line.size) line.size = it.size;
    });

    lines.sort((a, b) => b.y - a.y);
    lines.forEach((l) => {
      l.items.sort((a, b) => a.x - b.x);
      const segs = [];
      l.items.forEach((it) => {
        const prev = segs[segs.length - 1];
        if (prev) {
          const gap = it.x - (prev.x + prev.w);
          const near = gap < it.size * 0.75;
          const glue = near && !/\s$/.test(prev.text) && !/^\s/.test(it.text);
          if (glue) {
            prev.text += it.text;
            prev.w = it.x + it.w - prev.x;
            return;
          }
        }
        segs.push({ text: it.text, x: it.x, w: it.w });
      });
      l.segs = segs.map((s) => ({ text: s.text.replace(/\s+/g, ' '), x: s.x, w: s.w }))
        .filter((s) => s.text.trim().length || s.w > 0);
      let out = '';
      l.segs.forEach((s, i) => {
        if (i) {
          const prev = l.segs[i - 1];
          const gap = s.x - (prev.x + prev.w);
          const a = prev.text.slice(-1), b = s.text.slice(0, 1);
          if (gap > 1 && !isCJK(a) && !isCJK(b)) out += ' ';
        }
        out += s.text;
      });
      l.text = out.replace(/[ \t]+/g, ' ').trim();
      delete l.items;
    });
    return lines.filter((l) => l.text.length);
  };

  /* ---------------- PDF 转文本 ---------------- */
  E.extractText = async function (file, opt, onProgress) {
    const pages = await E.pageText(file, onProgress);
    const md = opt.format === 'md';
    const out = [];
    let chars = 0;

    pages.forEach((p) => {
      const lines = E.groupLines(p);
      if (md) {
        out.push('## 第 ' + p.page + ' 页');
        out.push('');
      } else if (opt.pageMark) {
        out.push('===== 第 ' + p.page + ' 页 =====');
        out.push('');
      }
      let prev = null;
      lines.forEach((l) => {
        const gap = prev ? prev.y - l.y : 0;
        if (md && prev && gap > Math.max(prev.size, l.size) * 2.2) out.push('');
        out.push(md ? l.text : l.text);
        chars += l.text.length;
        prev = l;
      });
      if (md || opt.pageMark) out.push('');
      if (!md && !opt.pageMark && p.page !== pages.length) out.push('');
      // 页与页之间空一行
      if (!md && !opt.pageMark) out.push('');
    });

    const text = out.join('\n').replace(/\n{4,}/g, '\n\n\n').trim() + '\n';
    return {
      blob: new Blob([text], { type: 'text/plain;charset=utf-8' }),
      pages: pages.length,
      chars: chars,
      text: text
    };
  };

  /* ---------------- 位置计算（九宫格） ---------------- */
  function placeBox(pw, ph, w, h, position, margin) {
    const m = margin == null ? 36 : margin;
    const [vert, horz] = String(position || 'bottom-right').split('-');
    let x = (pw - w) / 2;
    let y = m;
    if (horz === 'right') x = pw - w - m;
    if (horz === 'left') x = m;
    if (vert === 'top') y = ph - h - m;
    if (vert === 'middle') y = (ph - h) / 2;
    return { x: Math.max(0, x), y: Math.max(0, y) };
  }
  E.placeBox = placeBox;

  function pickPages(total, mode, pageNo) {
    if (mode === 'all') return range(0, total - 1);
    if (mode === 'first') return [0];
    if (mode === 'last') return [total - 1];
    const n = Math.min(Math.max(1, parseInt(pageNo, 10) || 1), total);
    return [n - 1];
  }
  E.pickPages = pickPages;

  /* ---------------- 叠加编辑（文字 / 图片 / 色块） ---------------- */
  E.overlay = async function (file, opt, onProgress) {
    const bytes = await readBuf(file);
    const doc = await loadDoc(bytes);
    const pages = doc.getPages();
    const targets = pickPages(pages.length, opt.pages, opt.pageNo);

    let img = null, wRatio = 0, hRatio = 0;
    if (opt.kind === 'text') {
      const png = U.textToPng(opt.text, {
        fontSize: Math.round((opt.size || 16) * 6),
        color: opt.color || '#111827',
        bold: !!opt.bold
      });
      img = await doc.embedPng(png.dataUrl);
      wRatio = png.width * ((opt.size || 16) / png.height);
      hRatio = opt.size || 16;
    } else if (opt.kind === 'image') {
      if (!opt.dataUrl) throw new Error('请先选择要插入的图片');
      img = /^data:image\/png/i.test(opt.dataUrl)
        ? await doc.embedPng(opt.dataUrl)
        : await doc.embedJpg(opt.dataUrl);
      wRatio = img.width;
      hRatio = img.height;
    }

    targets.forEach((idx, i) => {
      const page = pages[idx];
      const pw = page.getWidth(), ph = page.getHeight();
      const m = opt.margin;

      if (opt.kind === 'box') {
        const w = pw * ((opt.widthPct || 40) / 100);
        const h = ph * ((opt.heightPct || 8) / 100);
        const pos = placeBox(pw, ph, w, h, opt.position, m);
        page.drawRectangle({
          x: pos.x, y: pos.y, width: w, height: h,
          color: hexToRgb(opt.color || '#ffffff'),
          opacity: opt.opacity == null ? 1 : opt.opacity
        });
      } else if (opt.kind === 'text') {
        const w = wRatio, h = hRatio;
        const pos = placeBox(pw, ph, w, h, opt.position, m);
        page.drawImage(img, { x: pos.x, y: pos.y, width: w, height: h, opacity: opt.opacity == null ? 1 : opt.opacity });
      } else {
        const w = pw * ((opt.widthPct || 30) / 100);
        const h = w * (hRatio / wRatio);
        const pos = placeBox(pw, ph, w, h, opt.position, m);
        page.drawImage(img, { x: pos.x, y: pos.y, width: w, height: h, opacity: opt.opacity == null ? 1 : opt.opacity });
      }
      tick(onProgress, i + 1, targets.length, '正在处理第 ' + (idx + 1) + ' 页');
    });

    const data = await doc.save();
    return { blob: new Blob([data], { type: 'application/pdf' }), pages: targets.length };
  };

  function hexToRgb(hex) {
    const m = String(hex).replace('#', '');
    const n = parseInt(m.length === 3 ? m.replace(/(.)/g, '$1$1') : m, 16);
    return L().rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  }
  E.hexToRgb = hexToRgb;

  /* ---------------- 修复 ---------------- */
  /* 先按结构修复：能正常解析就逐页复制重建；解析不了就退回逐页栅格化 */
  E.repair = async function (file, onProgress) {
    const bytes = await readBuf(file);
    const before = file.size;
    let doc = null;
    try {
      doc = await L().PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false });
    } catch (e) { doc = null; }

    if (doc) {
      const count = doc.getPageCount();
      if (count) {
        tick(onProgress, 1, 3, '正在重建页面结构');
        const out = await L().PDFDocument.create();
        const copied = await out.copyPages(doc, doc.getPageIndices());
        copied.forEach((pg, i) => {
          out.addPage(pg);
          tick(onProgress, 2, 3, '正在重建第 ' + (i + 1) + ' / ' + copied.length + ' 页');
        });
        out.setProducer('轻页工具箱 · 修复');
        const clean = await out.save({ useObjectStreams: true, addDefaultPage: false });
        tick(onProgress, 3, 3, '已生成修复后的文件');
        return {
          blob: new Blob([clean], { type: 'application/pdf' }),
          pages: count, before: before, after: clean.byteLength, mode: 'struct'
        };
      }
    }

    /* 结构彻底坏了：用容错更强的 pdf.js 读出页面，再按图像重建 */
    let pdf = null;
    try { pdf = await openPdfJs(bytes); } catch (e) { pdf = null; }
    if (!pdf || !pdf.numPages) {
      throw new Error('这份文件已经损坏到无法解析，没有可恢复的页面');
    }
    const out = await L().PDFDocument.create();
    const scale = 2;
    for (let i = 1; i <= pdf.numPages; i++) {
      const canvas = await E.renderPage(pdf, i, scale);
      const png = canvas.toDataURL('image/png').split(',')[1];
      const img = await out.embedPng(U.b64ToBytes(png));
      const w = canvas.width / scale, h = canvas.height / scale;
      const page = out.addPage([w, h]);
      page.drawImage(img, { x: 0, y: 0, width: w, height: h });
      canvas.width = canvas.height = 0;
      tick(onProgress, i, pdf.numPages, '正在重建第 ' + i + ' / ' + pdf.numPages + ' 页');
    }
    const data = await out.save({ useObjectStreams: true });
    return {
      blob: new Blob([data], { type: 'application/pdf' }),
      pages: pdf.numPages, before: before, after: data.byteLength, mode: 'raster'
    };
  };

  /* ---------------- 去除水印 ---------------- */
  /* 思路：找出「每页同一位置反复出现」的文字块，用页面底色把它们盖住。
     位置一致是关键判据 —— 正文里常见的「的」「公司」不会每页都落在同一个坐标。 */
  E.findWatermarks = async function (bytes, onProgress, allowLong) {
    const pdf = await openPdfJs(bytes);
    const pages = [];
    const keyPages = new Map();   // key -> Set(pageNo)
    const items = new Map();      // key -> {text,size,rects:[{page,x,y,w,h,rot}]}

    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const vp = page.getViewport({ scale: 1 });
      const tc = await page.getTextContent();
      const list = [];
      tc.items.forEach((it) => {
        const str = (it.str || '').trim();
        if (!str) return;
        const t = it.transform || [1, 0, 0, 1, 0, 0];
        const size = Math.sqrt(t[2] * t[2] + t[3] * t[3]) || Math.abs(t[3]) || 10;
        const rot = Math.atan2(t[1], t[0]);
        const w = typeof it.width === 'number' && it.width ? it.width : str.length * size * 0.5;
        list.push({ text: str, x: t[4], y: t[5], w: w, h: size, size: Math.round(size * 10) / 10, rot: rot });
      });
      pages.push({ page: p, width: vp.width, height: vp.height });
      page.cleanup();

      list.forEach((it) => {
        const key = it.text + '|' + Math.round(it.x / 3) + '|' + Math.round(it.y / 3) + '|' + it.size;
        if (!keyPages.has(key)) { keyPages.set(key, new Set()); items.set(key, { text: it.text, size: it.size, rects: [] }); }
        keyPages.get(key).add(p);
        items.get(key).rects.push({ page: p, x: it.x, y: it.y, w: it.w, h: it.h, rot: it.rot });
      });
      tick(onProgress, p, pdf.numPages, '正在扫描第 ' + p + ' / ' + pdf.numPages + ' 页');
    }

    const need = Math.max(2, Math.ceil(pdf.numPages * 0.55));
    const found = [];
    items.forEach((v, k) => {
      const hit = keyPages.get(k);
      const bare = v.text.replace(/\s/g, '');
      /* 太长又平铺的重复文字多半是页眉页脚或正文段落，盖掉会毁内容，自动模式不碰它 */
      const longPlain = !allowLong && bare.length > 40 && v.rects.every((r) => Math.abs(r.rot) < 0.01);
      if (hit.size >= need && bare.length >= 1 && !longPlain) {
        found.push({ text: v.text, size: v.size, pages: hit.size, rects: v.rects });
      }
    });

    /* 同一行里相邻的字块合并，减少补丁数量 */
    const byPage = new Map();
    found.forEach((wm) => wm.rects.forEach((r) => {
      if (!byPage.has(r.page)) byPage.set(r.page, []);
      byPage.get(r.page).push({ x: r.x, y: r.y, w: r.w, h: r.h, rot: r.rot, text: wm.text });
    }));

    const marks = [];
    byPage.forEach((list, page) => {
      list.sort((a, b) => (Math.abs(a.y - b.y) > 2 ? b.y - a.y : a.x - b.x));
      let cur = null;
      list.forEach((r) => {
        if (cur && Math.abs(cur.y - r.y) < 2 && Math.abs(cur.rot - r.rot) < 0.05 &&
            r.x - (cur.x + cur.w) < Math.max(4, r.h * 0.8)) {
          cur.w = Math.max(cur.x + cur.w, r.x + r.w) - cur.x;
          cur.h = Math.max(cur.h, r.h);
          cur.text += r.text;
        } else {
          if (cur) marks.push(cur);
          cur = { page: page, x: r.x, y: r.y, w: r.w, h: r.h, rot: r.rot, text: r.text };
        }
      });
      if (cur) marks.push(cur);
    });

    return { pages: pdf.numPages, size: { width: pages[0] && pages[0].width, height: pages[0] && pages[0].height }, marks: marks, found: found };
  };

  E.dewatermark = async function (file, opt, onProgress) {
    const bytes = await readBuf(file);
    const want = String(opt.text || '').trim();
    /* 用户指名了文字就不受「长句不自动清」的限制 */
    const scan = await E.findWatermarks(bytes, onProgress, !!want);

    let marks = scan.marks;
    if (want) {
      const needle = want.replace(/\s/g, '');
      marks = marks.filter((m) => m.text.replace(/\s/g, '').indexOf(needle) >= 0 ||
        scan.found.some((f) => f.text.replace(/\s/g, '').indexOf(needle) >= 0 && f.rects.some((r) => r.page === m.page && Math.abs(r.y - m.y) < 2 && Math.abs(r.x - m.x) < 2)));
    }

    if (!marks.length) {
      throw new Error(want
        ? '没找到包含「' + want + '」的重复水印，换个词再试，或者把「水印文字」留空让程序自动找'
        : '没有检测到重复出现的水印。这份文件的水印可能是图片或整页背景图，试试「编辑 PDF」的遮盖色块手动处理');
    }

    const doc = await loadDoc(bytes);
    const pages = doc.getPages();
    const hex = String(opt.color || '#ffffff');
    const color = hexToRgb(hex);
    const pad = Math.max(0, Number(opt.pad) || 1.2);

    /* 需要采样底色时先把页面渲染出来 */
    let renderer = null;
    if (opt.sample) {
      try { renderer = { pdf: await openPdfJs(bytes), scale: 0.6 }; } catch (e) { renderer = null; }
    }
    const bgCache = new Map();
    async function bgAt(pageNo, rect, pageW, pageH) {
      if (!renderer) return null;
      if (!bgCache.has(pageNo)) {
        const canvas = await E.renderPage(renderer.pdf, pageNo, renderer.scale);
        bgCache.set(pageNo, canvas);
      }
      const canvas = bgCache.get(pageNo);
      const ctx = canvas.getContext('2d');
      const s = renderer.scale;
      const cx = Math.min(canvas.width - 1, Math.max(0, (rect.x + rect.w / 2) * s));
      const cy = Math.min(canvas.height - 1, Math.max(0, (pageH - rect.y - rect.h / 2) * s));
      const pts = [[cx, cy - rect.h * s * 0.8], [cx, cy + rect.h * s * 0.8], [cx - rect.w * s * 0.7, cy], [cx + rect.w * s * 0.7, cy]];
      const acc = [0, 0, 0];
      let n = 0;
      pts.forEach(([px, py]) => {
        if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) return;
        const d = ctx.getImageData(Math.round(px), Math.round(py), 1, 1).data;
        acc[0] += d[0]; acc[1] += d[1]; acc[2] += d[2]; n++;
      });
      if (!n) return null;
      return { r: acc[0] / n / 255, g: acc[1] / n / 255, b: acc[2] / n / 255 };
    }

    const touched = new Set();
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i];
      const page = pages[m.page - 1];
      if (!page) continue;
      const pw = page.getWidth(), ph = page.getHeight();
      let fill = color;
      if (opt.sample) {
        const bg = await bgAt(m.page, m, pw, ph);
        if (bg) fill = L().rgb(bg.r, bg.g, bg.b);
      }
      const w = m.w + pad * 2;
      const h = m.h * 1.18 + pad * 2;
      page.drawRectangle({
        x: m.x - pad,
        y: m.y - m.h * 0.26 - pad,
        width: w,
        height: h,
        color: fill,
        rotate: L().degrees((m.rot || 0) * 180 / Math.PI),
        borderWidth: 0
      });
      touched.add(m.page);
      tick(onProgress, i + 1, marks.length, '正在清理第 ' + m.page + ' 页的水印');
    }
    if (renderer) { bgCache.forEach((c) => { c.width = c.height = 0; }); }

    const data = await doc.save({ useObjectStreams: true });
    const list = {};
    scan.found.forEach((f) => { const t = f.text.replace(/\s/g, ''); if (t) list[t] = Math.max(list[t] || 0, f.pages); });
    const words = Object.keys(list).sort((a, b) => list[b] - list[a]).slice(0, 6);
    return {
      blob: new Blob([data], { type: 'application/pdf' }),
      pages: touched.size,
      marks: marks.length,
      words: words,
      scanned: scan.pages
    };
  };

  window.ENGINE = E;
})();
