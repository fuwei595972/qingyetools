/* ===========================================================
   转换编排：Word / Excel / 文本 / OCR 之间的具体流程
   =========================================================== */
(function () {
  const C = {};
  const E = () => window.ENGINE;

  /* ---------------- Word → PDF ---------------- */
  C.wordToPdf = async function (file, opt, onProgress) {
    const bytes = await U.readArrayBuffer(file);
    const r = await window.COMPOSE.docxToPdf(bytes, opt, onProgress);
    return {
      blob: r.blob,
      pages: r.pages,
      note: '共 ' + r.pages + ' 页 · 段落、表格与图片已重新排版'
    };
  };

  /* ---------------- PDF → Word ---------------- */
  C.pdfToWord = async function (file, opt, onProgress) {
    const pages = await E().pageText(file, onProgress);
    const perPage = pages.map((p) => E().groupLines(p));

    const sizes = [];
    perPage.forEach((lines) => lines.forEach((l) => sizes.push(l.size)));
    sizes.sort((a, b) => a - b);
    const median = sizes.length ? sizes[Math.floor(sizes.length / 2)] : 10.5;

    const blocks = [];
    pages.forEach((p, pi) => {
      const lines = perPage[pi];
      if (!lines.length) return;
      lines.forEach((l, li) => {
        const size = Math.max(8, Math.min(28, Math.round(l.size * 10) / 10));
        const isH1 = size > median * 1.55;
        const isH2 = size > median * 1.25;
        const segs = l.segs;
        let align = 'left';
        if (segs.length) {
          const leftGap = segs[0].x;
          const last = segs[segs.length - 1];
          const rightGap = p.width - (last.x + last.w);
          if (leftGap > 60 && rightGap > 60 && Math.abs(leftGap - rightGap) < 34) align = 'center';
        }
        blocks.push({
          text: l.text,
          size: size,
          bold: isH1 || isH2,
          align,
          pageBreak: opt.keepPages && li === 0 && pi > 0,
          spaceAfter: isH1 ? 10 : isH2 ? 7 : (li === lines.length - 1 ? 8 : 2)
        });
      });
    });

    if (!blocks.length) throw new Error('这份 PDF 里没有可提取的文字（可能是扫描件，建议用 OCR 识别）');

    const blob = window.OFFICE.buildDocx(blocks, { page: opt.page || 'A4' });
    return {
      blob,
      pages: pages.length,
      note: '共 ' + pages.length + ' 页 · ' + blocks.length + ' 个段落 · 可直接用 Word 打开编辑'
    };
  };

  /* ---------------- Word → 图片 ---------------- */
  C.wordToImages = async function (file, opt, onProgress) {
    const pdf = await C.wordToPdf(file, { page: opt.page || 'A4', margin: 'normal' }, (p, l) => {
      if (onProgress) onProgress(Math.round(p * 0.6), l);
    });
    if (onProgress) onProgress(62, '正在把 PDF 渲染成图片');
    const f = new File([pdf.blob], U.stripExt(file.name) + '.pdf', { type: 'application/pdf' });
    const parts = await E().pdfToImages(f, opt, (p, l) => {
      if (onProgress) onProgress(62 + Math.round(p * 0.36), l);
    });
    return { parts, pages: pdf.pages };
  };

  /* ---------------- Excel → PDF ---------------- */
  C.excelToPdf = async function (file, opt, onProgress) {
    const bytes = await U.readArrayBuffer(file);
    const r = await window.COMPOSE.xlsxToPdf(bytes, opt, onProgress);
    return {
      blob: r.blob,
      pages: r.pages,
      note: '共 ' + r.pages + ' 页 · ' + r.sheets + ' 个工作表'
    };
  };

  /* ---------------- Excel → CSV ---------------- */
  C.excelToCsv = async function (file, opt, onProgress) {
    const bytes = await U.readArrayBuffer(file);
    const parsed = window.OFFICE.parseXlsx(bytes);
    const delim = opt.delim === 'semicolon' ? ';' : opt.delim === 'tab' ? '\t' : ',';
    const sheets = opt.sheets === 'all' ? parsed.sheets : [parsed.sheets[0]];
    if (!sheets.length) throw new Error('这个文件里没有工作表');

    const csvOf = (sheet) => {
      const rows = sheet.rows.map((row) => row.map((c) => (c && c.v != null ? c.v : '')));
      return window.OFFICE.toCsv(rows, delim, opt.bom !== false);
    };

    if (sheets.length === 1) {
      const text = csvOf(sheets[0]);
      return {
        blob: new Blob([text], { type: 'text/csv;charset=utf-8' }),
        name: U.stripExt(file.name) + (sheets[0].name && opt.sheets !== 'all' ? '_' + safeName(sheets[0].name) : '') + '.csv',
        note: '共 ' + sheets[0].rows.length + ' 行 · 分隔符 ' + labelOfDelim(delim)
      };
    }

    const enc = new TextEncoder();
    const entries = sheets.map((s) => ({
      name: safeName(s.name || 'sheet') + '.csv',
      data: enc.encode(csvOf(s))
    }));
    return {
      blob: U.zip(entries),
      name: U.stripExt(file.name) + '_CSV.zip',
      note: '共 ' + sheets.length + ' 个工作表，已打包为 ZIP'
    };
  };

  function labelOfDelim(d) {
    return d === '\t' ? '制表符' : d === ';' ? '分号' : '逗号';
  }
  function safeName(s) {
    return String(s).replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
  }

  /* ---------------- CSV → Excel ---------------- */
  C.csvToExcel = async function (file, opt, onProgress) {
    const text = await U.readText(file);
    const delim = opt.delim === 'auto' ? window.OFFICE.detectDelimiter(text)
      : opt.delim === 'tab' ? '\t' : opt.delim === 'semicolon' ? ';' : ',';
    const rows = window.OFFICE.parseCsv(text, delim);
    if (!rows.length) throw new Error('这个 CSV 里没有内容');

    const values = rows.map((r) => r.map((cell) => {
      const s = String(cell).trim();
      if (!s) return '';
      if (/^0\d/.test(s) || s.length > 15) return s;
      const n = window.OFFICE.asNumber(s);
      return n == null ? cell : n;
    }));

    const colCount = Math.max.apply(null, values.map((r) => r.length));
    const cols = [];
    for (let c = 0; c < colCount; c++) {
      let maxLen = 8;
      values.forEach((r) => {
        const v = r[c];
        if (v == null) return;
        const len = String(v).replace(/[^\x00-\xff]/g, 'aa').length;
        if (len > maxLen) maxLen = len;
      });
      cols.push(Math.min(48, maxLen + 2));
    }

    const blob = window.OFFICE.buildXlsx([{
      name: safeName(U.stripExt(file.name)) || 'Sheet1',
      rows: values,
      header: opt.header !== false,
      cols
    }]);

    return {
      blob,
      name: U.stripExt(file.name) + '.xlsx',
      note: '共 ' + values.length + ' 行 × ' + colCount + ' 列'
    };
  };

  /* ---------------- PDF → Excel ---------------- */
  C.pdfToExcel = async function (file, opt, onProgress) {
    const pages = await E().pageText(file, onProgress);

    const cluster = (arr, tol) => {
      const sorted = arr.slice().sort((a, b) => a - b);
      const out = [];
      sorted.forEach((v) => {
        if (!out.length || v - out[out.length - 1] > tol) out.push(v);
      });
      return out;
    };

    const sheets = [];
    pages.forEach((p) => {
      const lines = E().groupLines(p);
      if (!lines.length) return;

      const starts = [];
      lines.forEach((l) => l.segs.forEach((s) => starts.push(s.x)));
      const cols = cluster(starts, 14);
      if (!cols.length) return;

      const rows = lines.map((l) => {
        const arr = new Array(Math.max(cols.length, 1)).fill('');
        l.segs.forEach((s) => {
          let ci = 0;
          for (let i = 0; i < cols.length; i++) if (s.x >= cols[i] - 6) ci = i;
          const val = s.text.trim();
          arr[ci] = arr[ci] ? arr[ci] + ' ' + val : val;
        });
        return arr.map((cell) => {
          if (!cell) return '';
          const n = window.OFFICE.asNumber(cell);
          return n == null ? cell : n;
        });
      });

      const widths = [];
      for (let c = 0; c < cols.length; c++) {
        let maxLen = 8;
        rows.forEach((r) => {
          const v = r[c];
          if (v == null || v === '') return;
          const len = String(v).replace(/[^\x00-\xff]/g, 'aa').length;
          if (len > maxLen) maxLen = len;
        });
        widths.push(Math.min(46, maxLen + 2));
      }

      sheets.push({ name: '第' + p.page + '页', rows, cols: widths, header: !!opt.header });
    });

    if (!sheets.length) throw new Error('这份 PDF 里没有可提取的文字（扫描件请用 OCR）');

    const blob = window.OFFICE.buildXlsx(sheets);
    const totalRows = sheets.reduce((a, s) => a + s.rows.length, 0);
    return {
      blob,
      name: U.stripExt(file.name) + '.xlsx',
      note: '共 ' + sheets.length + ' 个工作表 · ' + totalRows + ' 行'
    };
  };

  /* ---------------- OCR ---------------- */
  const CDN = 'https://cdn.jsdelivr.net/npm/';
  const workers = {};

  async function getWorker(lang, onProgress) {
    if (!window.Tesseract) {
      await U.loadScript(CDN + 'tesseract.js@5.1.0/dist/tesseract.min.js');
    }
    if (workers[lang]) return workers[lang];
    for (const k of Object.keys(workers)) {
      try { await workers[k].terminate(); } catch (e) {}
      delete workers[k];
    }
    const w = await window.Tesseract.createWorker(lang, 1, {
      workerPath: CDN + 'tesseract.js@5.1.0/dist/worker.min.js',
      corePath: CDN + 'tesseract.js-core@5.1.0',
      langPath: 'https://tessdata.projectnaptha.com/4.0.0',
      logger: (m) => {
        if (onProgress && m.status === 'recognizing text') {
          onProgress(null, '正在识别文字 ' + Math.round((m.progress || 0) * 100) + '%');
        } else if (onProgress && m.status) {
          onProgress(null, m.status === 'loading language traineddata' ? '正在下载识别模型（仅首次）' : '准备识别引擎…');
        }
      }
    });
    workers[lang] = w;
    return w;
  }

  // tesseract 的中文结果会在汉字之间插入空格，这里做一次清理
  function tidyOcr(s) {
    const CJK = '\\u3400-\\u9fff\\uff00-\\uffef\\u3000-\\u303f';
    return s
      .replace(/\r\n?/g, '\n')
      .replace(new RegExp('([' + CJK + '])[ \\t]+([' + CJK + '])', 'g'), '$1$2')
      .replace(new RegExp('([' + CJK + '])[ \\t]+([' + CJK + '])', 'g'), '$1$2')
      .replace(/([，。、；：？！（）《》“”‘’])[ \t]+/g, '$1')
      .replace(/[ \t]+([，。、；：？！（）《》“”‘’])/g, '$1')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  C.ocr = async function (file, opt, onProgress) {
    const isPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
    const lang = opt.lang === 'chi_sim' ? 'chi_sim' : opt.lang === 'eng' ? 'eng' : 'chi_sim+eng';

    if (onProgress) onProgress(2, '正在准备识别引擎');
    const worker = await getWorker(lang, onProgress);

    const canvases = [];
    if (isPdf) {
      const bytes = await U.readArrayBuffer(file);
      const pdf = await E().openPdfJs(bytes);
      const want = opt.pages === 'all' || !opt.pages
        ? null
        : E().parseRanges(opt.pages, pdf.numPages).reduce((a, g) => a.concat(g.pages), []);
      const list = want && want.length ? want : Array.from({ length: pdf.numPages }, (_, i) => i + 1);
      for (let i = 0; i < list.length; i++) {
        canvases.push(await E().renderPage(pdf, list[i], 2));
        if (onProgress) onProgress(5 + Math.round((i / list.length) * 10), '正在渲染第 ' + list[i] + ' 页');
      }
    } else {
      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = () => rej(new Error('图片无法读取'));
        img.src = url;
      });
      const c = document.createElement('canvas');
      const k = Math.min(2, 2200 / Math.max(img.width, img.height));
      c.width = img.width * k;
      c.height = img.height * k;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      canvases.push(c);
    }

    const texts = [];
    for (let i = 0; i < canvases.length; i++) {
      const res = await worker.recognize(canvases[i]);
      const t = tidyOcr(res.data && res.data.text ? res.data.text : '');
      texts.push({ page: i + 1, text: t });
      canvases[i].width = canvases[i].height = 0;
      if (onProgress) onProgress(16 + Math.round(((i + 1) / canvases.length) * 80), '已识别 ' + (i + 1) + ' / ' + canvases.length + ' 页');
    }

    const chars = texts.reduce((a, t) => a + t.text.length, 0);
    if (!chars) throw new Error('没有识别到文字，试试换一份更清晰的扫描件');

    if (opt.format === 'docx') {
      const blocks = [];
      texts.forEach((t, i) => {
        if (texts.length > 1) {
          blocks.push({ text: '第 ' + t.page + ' 页', size: 13, bold: true, spaceAfter: 6, pageBreak: i > 0 });
        }
        t.text.split(/\n/).forEach((line) => {
          blocks.push({ text: line, size: 10.5, spaceAfter: 2 });
        });
      });
      return {
        blob: window.OFFICE.buildDocx(blocks, { page: 'A4' }),
        name: U.stripExt(file.name) + '_识别.docx',
        note: '共识别 ' + chars + ' 个字符 · ' + texts.length + ' 页'
      };
    }

    const body = texts.map((t) => (texts.length > 1 ? '===== 第 ' + t.page + ' 页 =====\n' : '') + t.text).join('\n\n');
    return {
      blob: new Blob([body], { type: 'text/plain;charset=utf-8' }),
      name: U.stripExt(file.name) + '_识别.txt',
      note: '共识别 ' + chars + ' 个字符 · ' + texts.length + ' 页'
    };
  };

  window.CONV = C;
})();
