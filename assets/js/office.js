/* ===========================================================
   OOXML 读写层 —— 在本机解析与生成 .docx / .xlsx / .csv
   依赖：fflate（zip 解压与打包）
   =========================================================== */
(function () {
  const O = {};
  const dec = new TextDecoder('utf-8');
  const txt = (u8) => dec.decode(u8);
  const enc = new TextEncoder();

  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const S = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

  /* XML 1.0 不允许出现的控制字符（\t \n \r 除外）。
     PDF 抽取的文字里常夹着 NUL（\u0000）等控制符，直接塞进 w:t / <t> 会让整个
     document.xml / sheet.xml 不是合法 XML，Word / Excel 打开就报文件损坏。 */
  const xmlIllegal = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
  const xmlSafe = (s) => String(s == null ? '' : s).replace(xmlIllegal, '');
  const esc = (s) => xmlSafe(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/\r/g, '');

  const parseXml = (s) => new DOMParser().parseFromString(s, 'application/xml');

  /* ---------- DOM 小helper（按 localName 取，避开命名空间前缀差异） ---------- */
  function kids(node, ln) {
    const out = [];
    if (!node) return out;
    for (let c = node.firstElementChild; c; c = c.nextElementSibling) {
      if (c.localName === ln) out.push(c);
    }
    return out;
  }
  function first(node, ln) { return kids(node, ln)[0] || null; }
  function all(node, ln) {
    const out = [];
    if (!node) return out;
    const list = node.getElementsByTagName('*');
    for (let i = 0; i < list.length; i++) if (list[i].localName === ln) out.push(list[i]);
    return out;
  }
  function av(node, name, ns) {
    if (!node) return null;
    let v = node.getAttribute('w:' + name);
    if (v == null) v = node.getAttributeNS(ns || W, name);
    if (v == null) v = node.getAttribute(name);
    return v;
  }
  const num = (v, d) => {
    const n = parseFloat(v);
    return isNaN(n) ? (d || 0) : n;
  };

  /* ---------- zip ---------- */
  function unzip(bytes) {
    if (!window.fflate) throw new Error('压缩库未加载，请刷新页面');
    return window.fflate.unzipSync(bytes);
  }
  function find(zip, name) {
    if (zip[name]) return zip[name];
    const lower = name.toLowerCase();
    const key = Object.keys(zip).find((k) => k.toLowerCase() === lower);
    return key ? zip[key] : null;
  }
  O.find = find;

  function zipPack(files) {
    return window.fflate.zipSync(files, { level: 6 });
  }

  function resolvePath(base, target) {
    if (!target) return '';
    if (target[0] === '/') return target.slice(1);
    const parts = (base + target).split('/');
    const out = [];
    parts.forEach((p) => {
      if (!p || p === '.') return;
      if (p === '..') out.pop();
      else out.push(p);
    });
    return out.join('/');
  }

  function parseRels(zip, path, baseDir) {
    const xml = find(zip, path);
    const map = {};
    if (!xml) return map;
    const dom = parseXml(txt(xml));
    all(dom.documentElement, 'Relationship').forEach((r) => {
      map[r.getAttribute('Id')] = {
        target: resolvePath(baseDir, r.getAttribute('Target')),
        type: r.getAttribute('Type') || ''
      };
    });
    return map;
  }

  /* ===========================================================
     DOCX → 结构化内容
     =========================================================== */
  O.parseDocx = function (bytes) {
    const zip = unzip(bytes);
    const main = find(zip, 'word/document.xml');
    if (!main) throw new Error('这不是有效的 .docx 文件（找不到 word/document.xml）');

    const dom = parseXml(txt(main));
    const root = dom.documentElement;
    const body = first(root, 'body') || root;

    /* 默认字号 */
    let defaultSize = 10.5;
    const stylesXml = find(zip, 'word/styles.xml');
    let styleMap = {};
    if (stylesXml) {
      const sdom = parseXml(txt(stylesXml));
      const dd = first(sdom.documentElement, 'docDefaults');
      const rpr = dd && first(first(dd, 'rPrDefault'), 'rPr');
      const sz = rpr && first(rpr, 'sz');
      if (sz) defaultSize = num(av(sz, 'val'), 21) / 2;

      all(sdom.documentElement, 'style').forEach((s) => {
        const id = av(s, 'styleId');
        if (!id) return;
        const nameNode = first(s, 'name');
        const pPr = first(s, 'pPr');
        const rPr = first(s, 'rPr');
        const szN = rPr && first(rPr, 'sz');
        const bN = rPr && first(rPr, 'b');
        const olN = pPr && first(pPr, 'outlineLvl');
        styleMap[id] = {
          name: nameNode ? (av(nameNode, 'val') || '') : '',
          size: szN ? num(av(szN, 'val'), 21) / 2 : null,
          bold: !!(bN && av(bN, 'val') !== '0'),
          align: pPr && first(pPr, 'jc') ? av(first(pPr, 'jc'), 'val') : null,
          outline: olN ? num(av(olN, 'val'), 0) : null
        };
      });
    }

    /* 页面尺寸与页边距 */
    const sect = first(body, 'sectPr') || all(root, 'sectPr').pop();
    let pageW = 595.28, pageH = 841.89;
    let margin = { top: 72, right: 72, bottom: 72, left: 72 };
    if (sect) {
      const pgSz = first(sect, 'pgSz');
      if (pgSz) {
        pageW = num(av(pgSz, 'w'), 11906) / 20;
        pageH = num(av(pgSz, 'h'), 16838) / 20;
      }
      const pgMar = first(sect, 'pgMar');
      if (pgMar) {
        margin = {
          top: num(av(pgMar, 'top'), 1440) / 20,
          right: num(av(pgMar, 'right'), 1440) / 20,
          bottom: num(av(pgMar, 'bottom'), 1440) / 20,
          left: num(av(pgMar, 'left'), 1440) / 20
        };
      }
    }

    const rels = parseRels(zip, 'word/_rels/document.xml.rels', 'word/');
    const media = {};
    Object.keys(rels).forEach((rid) => {
      const r = rels[rid];
      if (!/image/i.test(r.type) && !/\.(png|jpe?g|gif|bmp)$/i.test(r.target)) return;
      const data = find(zip, r.target);
      if (data) media[rid] = { bytes: data, path: r.target };
    });

    const blocks = [];
    const ctx = { styleMap, defaultSize, media };

    for (let c = body.firstElementChild; c; c = c.nextElementSibling) {
      if (c.localName === 'p') blocks.push(parseParagraph(c, ctx));
      else if (c.localName === 'tbl') blocks.push(parseTable(c, ctx));
      else if (c.localName === 'sdt') {
        const content = first(c, 'sdtContent');
        if (content) {
          for (let g = content.firstElementChild; g; g = g.nextElementSibling) {
            if (g.localName === 'p') blocks.push(parseParagraph(g, ctx));
            else if (g.localName === 'tbl') blocks.push(parseTable(g, ctx));
          }
        }
      }
    }

    return { blocks, pageW, pageH, margin, media, defaultSize, styleMap };
  };

  function styleInfo(pPr, ctx) {
    const id = pPr && first(pPr, 'pStyle') ? av(first(pPr, 'pStyle'), 'val') : null;
    return (id && ctx.styleMap[id]) || null;
  }

  function headingLevel(style) {
    if (!style) return 0;
    if (style.outline != null && style.outline < 6) return style.outline + 1;
    const n = style.name || '';
    let m = n.match(/^heading\s*(\d)$/i) || n.match(/^标题\s*(\d)$/);
    if (m) return parseInt(m[1], 10);
    if (/^title$/i.test(n) || n === '标题') return 1;
    return 0;
  }

  function parseParagraph(p, ctx) {
    const pPr = first(p, 'pPr');
    const st = styleInfo(pPr, ctx);
    const jc = pPr && first(pPr, 'jc') ? av(first(pPr, 'jc'), 'val') : (st && st.align) || null;
    const ind = pPr && first(pPr, 'ind');
    const spacing = pPr && first(pPr, 'spacing');
    const numPr = pPr && first(pPr, 'numPr');

    const runs = [];
    collectRuns(p, runs, ctx, {});

    return {
      type: 'p',
      styleId: pPr && first(pPr, 'pStyle') ? av(first(pPr, 'pStyle'), 'val') : null,
      heading: headingLevel(st),
      align: jc || 'left',
      indentL: ind ? num(av(ind, 'left') || av(ind, 'start'), 0) / 20 : 0,
      indentR: ind ? num(av(ind, 'right') || av(ind, 'end'), 0) / 20 : 0,
      firstLine: ind ? num(av(ind, 'firstLine'), 0) / 20 : 0,
      hanging: ind ? num(av(ind, 'hanging'), 0) / 20 : 0,
      before: spacing ? num(av(spacing, 'before'), 0) / 20 : 0,
      after: spacing ? num(av(spacing, 'after'), 0) / 20 : 0,
      lineRule: spacing ? av(spacing, 'line') : null,
      list: !!numPr,
      listLevel: numPr && first(numPr, 'ilvl') ? num(av(first(numPr, 'ilvl'), 'val'), 0) : 0,
      styleSize: st && st.size ? st.size : null,
      runs
    };
  }

  function collectRuns(node, out, ctx, inherited) {
    for (let c = node.firstElementChild; c; c = c.nextElementSibling) {
      const ln = c.localName;
      if (ln === 'r') {
        const rPr = first(c, 'rPr');
        const st = Object.assign({}, inherited);
        if (rPr) {
          const b = first(rPr, 'b');
          if (b) st.bold = av(b, 'val') !== '0' && av(b, 'val') !== 'false';
          const i = first(rPr, 'i');
          if (i) st.italic = av(i, 'val') !== '0' && av(i, 'val') !== 'false';
          const u = first(rPr, 'u');
          if (u) st.underline = av(u, 'val') !== 'none';
          const sz = first(rPr, 'sz');
          if (sz) st.size = num(av(sz, 'val'), 21) / 2;
          const color = first(rPr, 'color');
          if (color && av(color, 'val') && av(color, 'val') !== 'auto') st.color = '#' + av(color, 'val');
          const hl = first(rPr, 'highlight');
          if (hl && av(hl, 'val') && av(hl, 'val') !== 'none') st.highlight = av(hl, 'val');
        }
        for (let t = c.firstElementChild; t; t = t.nextElementSibling) {
          const tln = t.localName;
          if (tln === 't') {
            const s = t.textContent || '';
            if (s) out.push({ type: 'text', text: s, fmt: Object.assign({}, st) });
          } else if (tln === 'tab') {
            out.push({ type: 'text', text: '\t', fmt: Object.assign({}, st) });
          } else if (tln === 'br') {
            out.push({ type: av(t, 'type') === 'page' ? 'pagebreak' : 'br' });
          } else if (tln === 'drawing' || tln === 'pict') {
            const img = parseImage(t, ctx);
            if (img) out.push(img);
          } else if (tln === 'object') {
            /* 忽略嵌入对象 */
          }
        }
      } else if (ln === 'hyperlink' || ln === 'ins' || ln === 'smartTag' || ln === 'sdtContent' || ln === 'fldSimple') {
        collectRuns(c, out, ctx, inherited);
      }
    }
  }

  function parseImage(node, ctx) {
    const blips = all(node, 'blip');
    const rid = blips.length ? (blips[0].getAttribute('r:embed') || blips[0].getAttributeNS(R, 'embed')) : null;
    if (!rid || !ctx.media[rid]) return null;
    let w = 0, h = 0;
    const inline = first(node, 'inline') || first(node, 'anchor');
    const extent = inline && first(inline, 'extent');
    if (extent) {
      w = num(extent.getAttribute('cx'), 0) / 12700;
      h = num(extent.getAttribute('cy'), 0) / 12700;
    }
    return { type: 'img', rid, w, h };
  }

  function parseTable(tbl, ctx) {
    const gridNode = first(tbl, 'tblGrid');
    const grid = gridNode ? kids(gridNode, 'gridCol').map((g) => num(av(g, 'w'), 0) / 20) : [];
    const rows = kids(tbl, 'tr').map((tr) => {
      const trPr = first(tr, 'trPr');
      const header = !!(trPr && first(trPr, 'tblHeader'));
      const heightNode = trPr && first(trPr, 'trHeight');
      const cells = kids(tr, 'tc').map((tc) => {
        const tcPr = first(tc, 'tcPr');
        const spanNode = tcPr && first(tcPr, 'gridSpan');
        const shdNode = tcPr && first(tcPr, 'shd');
        const blocks = [];
        for (let c = tc.firstElementChild; c; c = c.nextElementSibling) {
          if (c.localName === 'p') blocks.push(parseParagraph(c, ctx));
          else if (c.localName === 'tbl') blocks.push(parseTable(c, ctx));
        }
        return {
          span: spanNode ? Math.max(1, num(av(spanNode, 'val'), 1)) : 1,
          fill: shdNode && av(shdNode, 'fill') && av(shdNode, 'fill') !== 'auto' ? av(shdNode, 'fill') : null,
          blocks
        };
      });
      return { header, height: heightNode ? num(av(heightNode, 'val'), 0) / 20 : null, cells };
    });
    const borders = first(first(tbl, 'tblPr'), 'tblBorders');
    const hasBorder = !!(borders && first(borders, 'top'));

    /* 表格总宽：pct（百分比，可能是 5000 制或带 %）或 dxa（twips） */
    const tblW = first(first(tbl, 'tblPr'), 'tblW');
    let widthPct = null, widthDxa = null;
    if (tblW) {
      const type = av(tblW, 'type') || 'dxa';
      let w = String(av(tblW, 'w') || '');
      if (w.indexOf('%') >= 0) { widthPct = parseFloat(w) || 100; }
      else if (type === 'pct') { widthPct = (parseFloat(w) || 5000) / 50; }
      else if (type === 'dxa' || type === 'auto') { widthDxa = (parseFloat(w) || 0) / 20; }
    }

    return {
      type: 'tbl', grid, rows,
      widthPct, widthDxa: widthDxa && widthDxa > 20 ? widthDxa : null,
      borderless: !borders ? false : !hasBorder
    };
  }

  /* ===========================================================
     结构化内容 → DOCX
     blocks: [{ text, size, bold, align, pageBreak, spaceAfter }]
     =========================================================== */
  O.buildDocx = function (blocks, opt) {
    const o = Object.assign({ page: 'A4', margin: 1134 }, opt || {});
    const sizes = { A4: [11906, 16838], A3: [16838, 23811], Letter: [12240, 15840] };
    const sz = sizes[o.page] || sizes.A4;

    const para = (b) => {
      const pPr = [];
      if (b.align && b.align !== 'left') pPr.push('<w:jc w:val="' + (b.align === 'center' ? 'center' : b.align === 'right' ? 'right' : 'both') + '"/>');
      if (b.indent) pPr.push('<w:ind w:firstLine="' + Math.round(b.indent * 20) + '"/>');
      if (b.spaceAfter != null) pPr.push('<w:spacing w:after="' + Math.round(b.spaceAfter * 20) + '"/>');
      const rPr = ['<w:rFonts w:ascii="Microsoft YaHei" w:eastAsia="Microsoft YaHei" w:hAnsi="Microsoft YaHei"/>'];
      if (b.bold) rPr.push('<w:b/>');
      if (b.size) rPr.push('<w:sz w:val="' + Math.round(b.size * 2) + '"/>');
      if (b.color) rPr.push('<w:color w:val="' + String(b.color).replace('#', '') + '"/>');
      const brk = b.pageBreak ? '<w:r><w:br w:type="page"/></w:r>' : '';
      return '<w:p>' + (pPr.length ? '<w:pPr>' + pPr.join('') + '</w:pPr>' : '') + brk +
        '<w:r><w:rPr>' + rPr.join('') + '</w:rPr><w:t xml:space="preserve">' + esc(b.text) + '</w:t></w:r></w:p>';
    };

    const docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="' + W + '" xmlns:r="' + R + '"><w:body>' +
      blocks.map(para).join('') +
      '<w:sectPr><w:pgSz w:w="' + sz[0] + '" w:h="' + sz[1] + '"/>' +
      '<w:pgMar w:top="' + o.margin + '" w:right="' + o.margin + '" w:bottom="' + o.margin + '" w:left="' + o.margin + '" w:header="851" w:footer="992" w:gutter="0"/>' +
      '</w:sectPr></w:body></w:document>';

    const stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:styles xmlns:w="' + W + '"><w:docDefaults><w:rPrDefault><w:rPr>' +
      '<w:rFonts w:ascii="Microsoft YaHei" w:eastAsia="Microsoft YaHei" w:hAnsi="Microsoft YaHei"/>' +
      '<w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr></w:rPrDefault>' +
      '<w:pPrDefault><w:pPr><w:spacing w:line="360" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
      '</w:styles>';

    const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '</Types>';

    const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>';

    const docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>';

    const packed = zipPack({
      '[Content_Types].xml': enc.encode(contentTypes),
      '_rels/.rels': enc.encode(rootRels),
      'word/document.xml': enc.encode(docXml),
      'word/styles.xml': enc.encode(stylesXml),
      'word/_rels/document.xml.rels': enc.encode(docRels)
    });
    return new Blob([packed], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
  };

  /* ===========================================================
     富文本段落 → DOCX
     paras: [{ align, indent, spaceAfter, runs:[{ text, bold, italic, size, color, strike, underline, highlight }] }]
     用于「文档对比」这类需要一段里混排多种颜色的场景
     =========================================================== */
  O.buildDocxRich = function (paras, opt) {
    const o = Object.assign({ page: 'A4', margin: 1134, font: 'Microsoft YaHei' }, opt || {});
    const sizes = { A4: [11906, 16838], A3: [16838, 23811], Letter: [12240, 15840] };
    const sz = sizes[o.page] || sizes.A4;

    const runXml = (r) => {
      if (!r || r.text == null) return '';
      const rPr = ['<w:rFonts w:ascii="' + o.font + '" w:eastAsia="' + o.font + '" w:hAnsi="' + o.font + '"/>'];
      if (r.bold) rPr.push('<w:b/>');
      if (r.italic) rPr.push('<w:i/>');
      if (r.strike) rPr.push('<w:strike/>');
      if (r.underline) rPr.push('<w:u w:val="single"/>');
      if (r.size) rPr.push('<w:sz w:val="' + Math.round(r.size * 2) + '"/><w:szCs w:val="' + Math.round(r.size * 2) + '"/>');
      if (r.color) rPr.push('<w:color w:val="' + String(r.color).replace('#', '') + '"/>');
      if (r.highlight) rPr.push('<w:highlight w:val="' + r.highlight + '"/>');
      const parts = String(r.text).split('\n');
      const body = parts.map((line, i) =>
        (i ? '<w:br/>' : '') + '<w:t xml:space="preserve">' + esc(line) + '</w:t>').join('');
      return '<w:r><w:rPr>' + rPr.join('') + '</w:rPr>' + body + '</w:r>';
    };

    const para = (p) => {
      const pPr = [];
      if (p.align && p.align !== 'left') {
        const a = /center/i.test(p.align) ? 'center' : /right|end/i.test(p.align) ? 'right' : 'both';
        pPr.push('<w:jc w:val="' + a + '"/>');
      }
      if (p.indent) pPr.push('<w:ind w:left="' + Math.round(p.indent * 20) + '"/>');
      if (p.spaceBefore != null) pPr.push('<w:spacing w:before="' + Math.round(p.spaceBefore * 20) + '"' +
        (p.spaceAfter != null ? ' w:after="' + Math.round(p.spaceAfter * 20) + '"' : '') + '/>');
      else if (p.spaceAfter != null) pPr.push('<w:spacing w:after="' + Math.round(p.spaceAfter * 20) + '"/>');
      const brk = p.pageBreak ? '<w:r><w:br w:type="page"/></w:r>' : '';
      return '<w:p>' + (pPr.length ? '<w:pPr>' + pPr.join('') + '</w:pPr>' : '') + brk +
        (p.runs && p.runs.length ? p.runs.map(runXml).join('') : '<w:r><w:t xml:space="preserve"></w:t></w:r>') +
        '</w:p>';
    };

    const docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="' + W + '" xmlns:r="' + R + '"><w:body>' +
      paras.map(para).join('') +
      '<w:sectPr><w:pgSz w:w="' + sz[0] + '" w:h="' + sz[1] + '"/>' +
      '<w:pgMar w:top="' + o.margin + '" w:right="' + o.margin + '" w:bottom="' + o.margin + '" w:left="' + o.margin + '" w:header="851" w:footer="992" w:gutter="0"/>' +
      '</w:sectPr></w:body></w:document>';

    const stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:styles xmlns:w="' + W + '"><w:docDefaults><w:rPrDefault><w:rPr>' +
      '<w:rFonts w:ascii="' + o.font + '" w:eastAsia="' + o.font + '" w:hAnsi="' + o.font + '"/>' +
      '<w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr></w:rPrDefault>' +
      '<w:pPrDefault><w:pPr><w:spacing w:line="340" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults></w:styles>';

    const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '</Types>';

    const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>';

    const docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>';

    const packed = zipPack({
      '[Content_Types].xml': enc.encode(contentTypes),
      '_rels/.rels': enc.encode(rootRels),
      'word/document.xml': enc.encode(docXml),
      'word/styles.xml': enc.encode(stylesXml),
      'word/_rels/document.xml.rels': enc.encode(docRels)
    });
    return new Blob([packed], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
  };

  /* ===========================================================
     XLSX → 结构化数据
     =========================================================== */
  O.parseXlsx = function (bytes) {
    const zip = unzip(bytes);
    const wbXml = find(zip, 'xl/workbook.xml');
    if (!wbXml) throw new Error('这不是有效的 .xlsx 文件（找不到 xl/workbook.xml）');

    const shared = [];
    const ssXml = find(zip, 'xl/sharedStrings.xml');
    if (ssXml) {
      const dom = parseXml(txt(ssXml));
      all(dom.documentElement, 'si').forEach((si) => {
        const ts = all(si, 't');
        shared.push(ts.map((t) => t.textContent).join(''));
      });
    }

    const dateStyles = [];
    const stXml = find(zip, 'xl/styles.xml');
    if (stXml) {
      const dom = parseXml(txt(stXml));
      const custom = {};
      all(dom.documentElement, 'numFmt').forEach((nf) => {
        custom[nf.getAttribute('numFmtId')] = nf.getAttribute('formatCode') || '';
      });
      const cellXfs = first(dom.documentElement, 'cellXfs');
      kids(cellXfs, 'xf').forEach((xf) => {
        const id = parseInt(xf.getAttribute('numFmtId') || '0', 10);
        let isDate = (id >= 14 && id <= 22) || (id >= 45 && id <= 47);
        if (!isDate && custom[id]) {
          const code = custom[id].replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '');
          isDate = /[ymdhs]/i.test(code) && !/[#0]/.test(code);
        }
        dateStyles.push(isDate);
      });
    }

    const wb = parseXml(txt(wbXml));
    const rels = parseRels(zip, 'xl/_rels/workbook.xml.rels', 'xl/');
    const sheets = [];

    all(wb.documentElement, 'sheet').forEach((s) => {
      const name = s.getAttribute('name') || ('Sheet' + (sheets.length + 1));
      const rid = s.getAttribute('r:id') || s.getAttributeNS(R, 'id');
      const rel = rels[rid];
      const path = rel ? rel.target : 'xl/worksheets/sheet' + (sheets.length + 1) + '.xml';
      const xml = find(zip, path);
      if (!xml) return;
      const parsed = parseSheet(txt(xml), shared, dateStyles);
      parsed.name = name;
      sheets.push(parsed);
    });

    return { sheets };
  };

  const colIndex = (ref) => {
    const m = String(ref).match(/^([A-Z]+)/i);
    if (!m) return 0;
    let n = 0;
    const s = m[1].toUpperCase();
    for (let i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64);
    return n - 1;
  };

  function excelDate(serial) {
    if (!isFinite(serial)) return '';
    const ms = Math.round((serial - 25569) * 86400 * 1000);
    const d = new Date(ms);
    if (isNaN(d.getTime())) return String(serial);
    const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, day = d.getUTCDate();
    const pad = (n) => (n < 10 ? '0' + n : String(n));
    if (serial < 1) {
      const total = Math.round(serial * 86400);
      return pad(Math.floor(total / 3600)) + ':' + pad(Math.floor((total % 3600) / 60));
    }
    return y + '-' + pad(m) + '-' + pad(day);
  }

  function parseSheet(xml, shared, dateStyles) {
    const dom = parseXml(xml);
    const root = dom.documentElement;

    const colWidth = {};
    const colsNode = first(root, 'cols');
    if (colsNode) {
      kids(colsNode, 'col').forEach((c) => {
        const min = parseInt(c.getAttribute('min') || '1', 10);
        const max = parseInt(c.getAttribute('max') || String(min), 10);
        const w = parseFloat(c.getAttribute('width') || '0');
        for (let i = min; i <= Math.min(max, min + 200); i++) colWidth[i - 1] = w;
      });
    }

    const rows = [];
    let maxCol = 0;
    const sheetData = first(root, 'sheetData');
    kids(sheetData, 'row').forEach((r) => {
      const rIdx = parseInt(r.getAttribute('r') || '0', 10) || rows.length + 1;
      const height = parseFloat(r.getAttribute('ht') || '0') || null;
      const cells = {};
      kids(r, 'c').forEach((c) => {
        const ci = colIndex(c.getAttribute('r'));
        const t = c.getAttribute('t') || 'n';
        const sIdx = parseInt(c.getAttribute('s') || '0', 10);
        const vNode = first(c, 'v');
        const raw = vNode ? vNode.textContent : '';
        let value = '';
        let isNum = false;

        if (t === 's') value = shared[parseInt(raw, 10)] || '';
        else if (t === 'inlineStr') {
          const is = first(c, 'is');
          value = is ? all(is, 't').map((x) => x.textContent).join('') : raw;
        } else if (t === 'str') value = raw;
        else if (t === 'b') value = raw === '1' ? 'TRUE' : 'FALSE';
        else if (t === 'e') value = raw;
        else if (raw !== '') {
          const n = parseFloat(raw);
          if (dateStyles[sIdx]) { value = excelDate(n); }
          else { value = n; isNum = true; }
        }
        if (value !== '' && value != null) {
          cells[ci] = { v: value, num: isNum };
          if (ci > maxCol) maxCol = ci;
        }
      });
      rows[rIdx - 1] = { cells, height };
    });

    for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = { cells: {}, height: null };

    const merges = [];
    const mc = first(root, 'mergeCells');
    kids(mc, 'mergeCell').forEach((m) => {
      const ref = m.getAttribute('ref') || '';
      const parts = ref.split(':');
      if (parts.length !== 2) return;
      const a = parts[0].match(/^([A-Z]+)(\d+)$/i);
      const b = parts[1].match(/^([A-Z]+)(\d+)$/i);
      if (!a || !b) return;
      merges.push({
        c1: colIndex(a[1]), r1: parseInt(a[2], 10) - 1,
        c2: colIndex(b[1]), r2: parseInt(b[2], 10) - 1
      });
    });

    return {
      rows: rows.map((r) => {
        const arr = [];
        for (let c = 0; c <= maxCol; c++) arr.push(r.cells[c] || null);
        return arr;
      }),
      rowHeights: rows.map((r) => r.height),
      colWidths: colWidth,
      colCount: maxCol + 1,
      merges
    };
  }

  /* ===========================================================
     数据 → XLSX
     sheets: [{ name, rows: [[value]], header: bool, widths: [chars] }]
     =========================================================== */
  O.buildXlsx = function (sheets) {
    /* Excel 对工作表名的硬限制：≤31 字、不能含 []:*?/\、首尾不能是单引号、不能重名。
       之前 CSV 转 Excel 直接拿文件名当表名（截到 40 字），长文件名生成的 xlsx
       Excel 直接打不开。这里统一收口，不管调用方传什么都能产出合法工作簿。 */
    const usedNames = {};
    const sheetName = (raw, i) => {
      let n = xmlSafe(raw).replace(/[\[\]:*?\/\\]/g, '_').replace(/^'+|'+$/g, '').trim();
      if (!n) n = 'Sheet' + (i + 1);
      if (n.length > 31) n = n.slice(0, 31);
      let base = n, k = 2;
      while (usedNames[n.toLowerCase()]) {
        const suf = ' (' + (k++) + ')';
        n = base.slice(0, 31 - suf.length) + suf;
      }
      usedNames[n.toLowerCase()] = 1;
      return n;
    };
    const sheetNames = sheets.map((s, i) => sheetName(s && s.name, i));

    const colName = (i) => {
      let s = '';
      let n = i + 1;
      while (n > 0) {
        const m = (n - 1) % 26;
        s = String.fromCharCode(65 + m) + s;
        n = Math.floor((n - 1) / 26);
      }
      return s;
    };

    const sheetXml = (sheet) => {
      const rows = sheet.rows || [];
      const cols = sheet.cols || [];
      const colXml = cols.length
        ? '<cols>' + cols.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) +
            '" width="' + (Math.max(8, Math.min(60, w))) + '" customWidth="1"/>').join('') + '</cols>'
        : '';
      const rowXml = rows.map((row, ri) => {
        const cells = row.map((cell, ci) => {
          const ref = colName(ci) + (ri + 1);
          if (cell == null || cell === '') return '';
          const isNum = typeof cell === 'number' && isFinite(cell);
          const style = sheet.header && ri === 0 ? ' s="1"' : '';
          if (isNum) return '<c r="' + ref + '"' + style + '><v>' + cell + '</v></c>';
          return '<c r="' + ref + '" t="inlineStr"' + style + '><is><t xml:space="preserve">' +
            esc(String(cell)) + '</t></is></c>';
        }).join('');
        return '<row r="' + (ri + 1) + '">' + cells + '</row>';
      }).join('');

      return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<worksheet xmlns="' + S + '">' + colXml +
        '<sheetData>' + rowXml + '</sheetData></worksheet>';
    };

    const wbXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="' + S + '" xmlns:r="' + R + '"><sheets>' +
      sheets.map((s, i) => '<sheet name="' + esc(sheetNames[i]) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') +
      '</sheets></workbook>';

    const wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') +
      '<Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>';

    const stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="' + S + '">' +
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>' +
      '<font><b/><sz val="11"/><color rgb="FF111827"/><name val="Calibri"/></font></fonts>' +
      '<fills count="3"><fill><patternFill patternType="none"/></fill>' +
      '<fill><patternFill patternType="gray125"/></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFF3F4F6"/><bgColor indexed="64"/></patternFill></fill></fills>' +
      '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' +
      '<border><left style="thin"><color rgb="FFD7DBE2"/></left><right style="thin"><color rgb="FFD7DBE2"/></right>' +
      '<top style="thin"><color rgb="FFD7DBE2"/></top><bottom style="thin"><color rgb="FFD7DBE2"/></bottom><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/></cellXfs>' +
      '</styleSheet>';

    const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      sheets.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      '</Types>';

    const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '</Relationships>';

    const files = {
      '[Content_Types].xml': enc.encode(contentTypes),
      '_rels/.rels': enc.encode(rootRels),
      'xl/workbook.xml': enc.encode(wbXml),
      'xl/_rels/workbook.xml.rels': enc.encode(wbRels),
      'xl/styles.xml': enc.encode(stylesXml)
    };
    sheets.forEach((s, i) => {
      files['xl/worksheets/sheet' + (i + 1) + '.xml'] = enc.encode(sheetXml(s));
    });

    return new Blob([zipPack(files)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
  };

  /* ===========================================================
     CSV
     =========================================================== */
  O.detectDelimiter = function (text) {
    const sample = text.slice(0, 4000).split(/\r?\n/).slice(0, 10).join('\n');
    const cands = [',', ';', '\t', '|'];
    let best = ',', bestScore = -1;
    cands.forEach((d) => {
      const count = sample.split(d).length - 1;
      if (count > bestScore) { bestScore = count; best = d; }
    });
    return bestScore <= 0 ? ',' : best;
  };

  O.parseCsv = function (text, delim) {
    const d = delim || O.detectDelimiter(text);
    const src = text.replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (quoted) {
        if (ch === '"') {
          if (src[i + 1] === '"') { cur += '"'; i++; }
          else quoted = false;
        } else cur += ch;
      } else if (ch === '"' && cur === '') {
        quoted = true;
      } else if (ch === d) {
        row.push(cur); cur = '';
      } else if (ch === '\n') {
        row.push(cur); rows.push(row); row = []; cur = '';
      } else if (ch === '\r') {
        /* 跳过 */
      } else {
        cur += ch;
      }
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
  };

  O.toCsv = function (rows, delim, bom) {
    const d = delim || ',';
    const cell = (v) => {
      const s = v == null ? '' : String(v);
      return /["\n\r]|,|;|\t/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const body = rows.map((r) => r.map(cell).join(d)).join('\r\n');
    return (bom ? '\uFEFF' : '') + body + '\r\n';
  };

  /* 取一串数字/小数判断是否为数字文本 */
  O.asNumber = function (s) {
    const t = String(s).trim().replace(/,/g, '');
    if (!/^-?\d+(\.\d+)?%?$/.test(t)) return null;
    const pct = t.slice(-1) === '%';
    const n = parseFloat(t);
    if (!isFinite(n)) return null;
    return pct ? n / 100 : n;
  };

  window.OFFICE = O;
})();
