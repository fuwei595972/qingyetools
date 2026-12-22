/* ===========================================================
   统一格式层 UNI
   —— 让每个工具都能吃 PDF / Word / Excel / PPT
   思路：非 PDF 的输入先统一转成 PDF，再走同一条处理管线；
        需要输出别的格式时，再从 PDF 转回去。
   全部在浏览器本地完成，文件不上传。
   =========================================================== */
(function () {
  const UNI = {};

  /* 主打的四种格式 —— 站点所有工具都支持 */
  UNI.MAIN = ['pdf', 'docx', 'xlsx', 'pptx'];

  const KIND = {
    pdf:  { label: 'PDF',   hue: 8,   icon: 'pdf',   ext: '.pdf' },
    docx: { label: 'Word',  hue: 224, icon: 'word',  ext: '.docx' },
    xlsx: { label: 'Excel', hue: 146, icon: 'excel', ext: '.xlsx' },
    pptx: { label: 'PPT',   hue: 26,  icon: 'ppt',   ext: '.pptx' },
    csv:  { label: 'CSV',   hue: 158, icon: 'csv',   ext: '.csv' },
    txt:  { label: '文本',  hue: 145, icon: 'text',  ext: '.txt' },
    img:  { label: '图片',  hue: 330, icon: 'image', ext: '.jpg' }
  };
  UNI.KIND = KIND;
  UNI.label = (k) => (KIND[k] || { label: String(k || '') }).label;
  UNI.hue = (k) => (KIND[k] || { hue: 210 }).hue;
  UNI.icon = (k) => (KIND[k] || { icon: 'text' }).icon;

  const EXT2KIND = {
    pdf: 'pdf', docx: 'docx', xlsx: 'xlsx', xls: 'xlsx',
    pptx: 'pptx', ppt: 'pptx', csv: 'csv', tsv: 'csv',
    txt: 'txt', md: 'txt',
    png: 'img', jpg: 'img', jpeg: 'img', webp: 'img', bmp: 'img', gif: 'img'
  };
  const MIME2KIND = [
    [/pdf/, 'pdf'], [/wordprocessingml/, 'docx'], [/spreadsheetml/, 'xlsx'],
    [/presentationml/, 'pptx'], [/^image\//, 'img'], [/^(text\/csv|text\/tab)/, 'csv'], [/^text\//, 'txt']
  ];

  UNI.extOf = (name) => ((String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || '');
  UNI.stem = (name) => String(name || 'file').replace(/\.[^.]+$/, '') || 'file';

  /* 靠扩展名判断，判断不出来再看 MIME */
  UNI.kindOf = function (file) {
    if (!file) return null;
    const k = EXT2KIND[UNI.extOf(file.name)];
    if (k) return k;
    const t = String(file.type || '');
    for (let i = 0; i < MIME2KIND.length; i++) if (MIME2KIND[i][0].test(t)) return MIME2KIND[i][1];
    return null;
  };

  /* 该工具支持哪些输入格式（默认四大格式全支持） */
  UNI.inputsOf = function (tool) {
    return (tool && tool.inputs) || UNI.MAIN;
  };
  UNI.acceptOf = function (kinds) {
    return (kinds || UNI.MAIN).map((k) => (KIND[k] || {}).ext || ('.' + k)).join(',');
  };

  /* 把 Blob / 字节包成「像 File 的对象」——下游都用 FileReader 读，需要 name */
  function asFile(blob, name) {
    const b = blob instanceof Blob ? blob : new Blob([blob]);
    try { b.name = name; } catch (e) { /* 有些环境 Blob 不可扩展，忽略 */ }
    return b;
  }
  UNI.asFile = asFile;

  UNI.pagesOf = async function (file) {
    const kind = UNI.kindOf(file);
    if (kind === 'pdf') return window.ENGINE.pageCount(file);
    if (kind === 'pptx') {
      const info = await window.PPT.info(file);
      return info.slides;
    }
    const pdf = await UNI.toPdf(file);
    return pdf.pages;
  };

  const tick = (fn, p, msg) => { try { fn && fn(p, msg); } catch (e) {} };

  /* ---------------- 任意格式 → PDF ----------------
     opt 可带上排版选项：page / orientation / margin / allSheets / repeatHeader / grid …
     PDF 输入时这些选项无效（PDF 已经排好了）。 */
  UNI.toPdf = async function (file, onProgress, opt) {
    const kind = UNI.kindOf(file);
    const stem = UNI.stem(file.name);
    const o = opt || {};

    if (kind === 'pdf') {
      const blob = file instanceof Blob ? file : new Blob([file], { type: 'application/pdf' });
      return { blob, name: stem + '.pdf', pages: await window.ENGINE.pageCount(file), from: 'pdf' };
    }

    if (kind === 'docx') {
      tick(onProgress, 10, '正在把 Word 排成 PDF');
      const r = await window.CONV.wordToPdf(file, {
        page: o.page || 'A4',
        orientation: o.orientation || 'portrait',
        margin: o.margin || 'keep',
        fontScale: o.fontScale || 1
      }, onProgress);
      return { blob: r.blob, name: stem + '.pdf', pages: r.pages, from: 'docx' };
    }

    if (kind === 'xlsx') {
      tick(onProgress, 10, '正在把表格排成 PDF');
      const r = await window.CONV.excelToPdf(file, {
        page: o.page || 'A4',
        orientation: o.orientation || 'auto',
        allSheets: o.allSheets !== false,
        repeatHeader: o.repeatHeader !== false,
        headerBold: o.headerBold !== false,
        grid: o.grid !== false,
        showName: !!o.showName
      }, onProgress);
      return { blob: r.blob, name: stem + '.pdf', pages: r.pages, from: 'xlsx' };
    }

    if (kind === 'pptx') {
      tick(onProgress, 10, '正在把幻灯片排成 PDF');
      const r = await window.PPT.toPdf(file, {}, onProgress);
      return { blob: r.blob, name: stem + '.pdf', pages: r.slides, from: 'pptx', skipped: r.skipped };
    }

    if (kind === 'csv') {
      tick(onProgress, 6, '正在读取 CSV');
      const xl = await window.CONV.csvToExcel(file, { delim: 'auto' }, onProgress);
      tick(onProgress, 26, '正在把表格排成 PDF');
      const r = await window.CONV.excelToPdf(asFile(xl.blob, stem + '.xlsx'), {}, onProgress);
      return { blob: r.blob, name: stem + '.pdf', pages: r.pages, from: 'csv' };
    }

    if (kind === 'txt') {
      tick(onProgress, 6, '正在把文字排成 PDF');
      const text = await window.U.readText(file);
      const paras = text.replace(/\r\n?/g, '\n').split('\n')
        .map((l) => ({ runs: [{ text: l, size: 11 }], align: 'left' }));
      const docx = window.OFFICE.buildDocxRich(paras, { page: 'A4' });
      const r = await window.COMPOSE.docxToPdf(new Uint8Array(await docx.arrayBuffer()), {}, onProgress);
      return { blob: r.blob, name: stem + '.pdf', pages: r.pages, from: 'txt' };
    }

    if (kind === 'img') {
      tick(onProgress, 10, '正在把图片排成 PDF');
      const r = await window.ENGINE.imagesToPdf([file], { pageSize: 'a4', orientation: 'auto', margin: 0 }, onProgress);
      return { blob: r.blob, name: stem + '.pdf', pages: r.pages, from: 'img' };
    }

    throw new Error('不认识这种文件（' + (file.name || '未命名') + '）。支持的格式：PDF、Word(.docx)、Excel(.xlsx)、PPT(.pptx)、CSV、文本、图片。');
  };

  /* ---------------- PDF → 其它格式 ---------------- */
  async function pdfTo(pdfFile, target, opt, onProgress) {
    const stem = UNI.stem(pdfFile.name);

    /* 目标就是 PDF：原样交回去。
       有了这条短路，「任意 → PDF」才是完备的，收尾转格式也不必特判。 */
    if (!target || target === 'pdf') {
      const blob = pdfFile instanceof Blob ? pdfFile : new Blob([pdfFile], { type: 'application/pdf' });
      return { blob, name: stem + '.pdf' };
    }

    if (target === 'docx') {
      const r = await window.CONV.pdfToWord(pdfFile, opt, onProgress);
      return { blob: r.blob, name: stem + '.docx' };
    }
    if (target === 'xlsx') {
      const r = await window.CONV.pdfToExcel(pdfFile, opt, onProgress);
      return { blob: r.blob, name: stem + '.xlsx' };
    }
    if (target === 'pptx') {
      const r = await window.PPT.fromPdf(pdfFile, opt, onProgress);
      return { blob: r.blob, name: stem + '.pptx' };
    }
    if (target === 'txt' || target === 'md') {
      const r = await window.ENGINE.extractText(pdfFile, { format: target === 'md' ? 'md' : 'txt' }, onProgress);
      return { blob: r.blob, name: stem + (target === 'md' ? '.md' : '.txt') };
    }
    if (target === 'csv') {
      const xl = await window.CONV.pdfToExcel(pdfFile, opt, onProgress);
      const r = await window.CONV.excelToCsv(asFile(xl.blob, stem + '.xlsx'), { delim: 'comma', bom: true }, onProgress);
      return { blob: r.blob, name: stem + '.csv' };
    }
    if (target === 'jpg' || target === 'png') {
      const parts = await window.ENGINE.pdfToImages(pdfFile, {
        format: target, dpi: (opt && opt.dpi) || 150, quality: 0.92
      }, onProgress);
      if (!parts.length) throw new Error('这份 PDF 没有可渲染的页面');
      if (parts.length > 1) {
        return { blob: window.U.zip(parts), name: stem + '_图片.zip', parts: parts.length };
      }
      return { blob: new Blob([parts[0].data]), name: parts[0].name };
    }
    throw new Error('暂不支持输出成 ' + target);
  }
  UNI.pdfTo = pdfTo;

  /* ---------------- 任意格式 → 任意格式 ---------------- */
  UNI.convert = async function (file, target, opt, onProgress) {
    const src = UNI.kindOf(file);
    if (!target) throw new Error('请先选择要输出成什么格式');
    if (target === 'pdf') {
      const r = await UNI.toPdf(file, onProgress, opt);
      return { blob: r.blob, name: r.name, converted: src !== 'pdf', from: src, pages: r.pages, skipped: r.skipped };
    }
    const mid = await UNI.toPdf(file, onProgress, opt);
    const midFile = asFile(mid.blob, mid.name);
    const r = await pdfTo(midFile, target, opt, onProgress);
    return {
      blob: r.blob,
      name: r.name.replace(UNI.stem(mid.name), UNI.stem(file.name)),
      converted: src !== 'pdf', from: src, pages: mid.pages
    };
  };

  /* ---------------- 任意格式 → 纯文字 ---------------- */
  UNI.textOf = async function (file, onProgress) {
    const kind = UNI.kindOf(file);
    const tick = (p, m) => { try { onProgress && onProgress(p, m); } catch (e) {} };

    if (kind === 'pdf') {
      const pages = await window.ENGINE.pageText(file, onProgress);
      const blocks = pages.map((p) => {
        const lines = window.ENGINE.groupLines(p);
        return { page: p.page, text: lines.map((l) => l.text).join('\n'), lines };
      });
      return { kind, blocks, pages: pages.length, text: blocks.map((b) => b.text).join('\n\n') };
    }

    if (kind === 'docx') {
      const bytes = await window.ENGINE.readBuf(file);
      const parsed = window.OFFICE.parseDocx(bytes);
      tick(50, '正在读取段落');
      const blocks = [];
      (parsed.blocks || parsed || []).forEach((b) => {
        if (!b || b.type !== 'p') return;
        const runs = (b.runs || []).filter((r) => r.type === 'text');
        const text = runs.map((r) => r.text).join('').replace(/\s+/g, ' ').trim();
        if (!text) return;
        blocks.push({ text, lines: [{ text }], size: b.styleSize || 10.5 });
      });
      return { kind, blocks, pages: 1, text: blocks.map((b) => b.text).join('\n') };
    }

    if (kind === 'xlsx') {
      const bytes = await window.ENGINE.readBuf(file);
      const wb = window.OFFICE.parseXlsx(bytes);
      tick(50, '正在读取工作表');
      const blocks = [];
      (wb.sheets || []).forEach((sh) => {
        blocks.push({ text: '【' + (sh.name || '工作表') + '】', lines: [], sheet: true });
        (sh.rows || []).forEach((row) => {
          const t = (row || []).map((c) => {
            if (c == null) return '';
            if (typeof c === 'object') return String(c.v != null ? c.v : (c.text != null ? c.text : ''));
            return String(c);
          }).join('\t').replace(/\s+$/, '');
          if (t.replace(/\t/g, '').trim()) blocks.push({ text: t, lines: [{ text: t }] });
        });
      });
      return { kind, blocks, pages: 1, text: blocks.map((b) => b.text).join('\n') };
    }

    if (kind === 'pptx') {
      const bytes = await window.ENGINE.readBuf(file);
      const model = window.PPT.parse(bytes);
      tick(50, '正在读取幻灯片');
      const blocks = [];
      model.slides.forEach((s, i) => {
        blocks.push({ text: '【第 ' + (i + 1) + ' 页】', lines: [], slide: true });
        (s.shapes || []).forEach((sp) => {
          (sp.paras || []).forEach((p) => {
            const t = (p.runs || []).map((r) => r.text).join('').replace(/\s+/g, ' ').trim();
            if (t) blocks.push({ text: t, lines: [{ text: t }], size: p.size || 14 });
          });
        });
      });
      return { kind, blocks, pages: model.slides.length, text: blocks.map((b) => b.text).join('\n') };
    }

    if (kind === 'csv' || kind === 'txt') {
      const raw = await window.U.readText(file);
      const text = String(raw).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
      const blocks = text.split('\n').map((l) => ({ text: l, lines: [{ text: l }] }));
      return { kind, blocks, pages: 1, text };
    }

    if (kind === 'img') {
      tick(50, '正在识别图片文字');
      const r = await window.CONV.ocr(file, {}, onProgress);
      const text = String(r.text || '');
      const blocks = text.split('\n').map((l) => ({ text: l, lines: [{ text: l }] }));
      return { kind, blocks, pages: 1, text };
    }

    throw new Error('这种文件读不出文字：' + (file.name || ''));
  };

  /* ---------------- OOXML 重新打包（压缩 / 修复用） ----------------
     level: fflate 压缩等级，9 最狠；repair 会跳过读不出来的条目
     返回 { data, entries, dropped } */
  UNI.repack = function (bytes, o) {
    const opt = o || {};
    if (!window.fflate) throw new Error('压缩库未加载，请刷新页面');
    const un = window.fflate.unzipSync(Uint8Array.from(bytes));
    const files = {};
    let dropped = 0;
    Object.keys(un).forEach((k) => {
      if (k.slice(-1) === '/') return;
      const d = un[k];
      if (!d || !d.length) {
        if (opt.repair) { dropped++; return; }
        files[k] = new Uint8Array(0);
        return;
      }
      files[k] = d;
    });
    const packed = window.fflate.zipSync(files, { level: opt.level || 6 });
    return { data: packed, entries: Object.keys(files).length, dropped: dropped };
  };

  /* 一句话说明「这个文件是什么格式、要不要先转」 */
  UNI.preNote = function (from) {
    if (!from || from === 'pdf') return '';
    return '已先把 ' + UNI.label(from) + ' 转成 PDF 再处理，输出为 PDF。';
  };

  window.UNI = UNI;
})();
