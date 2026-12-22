/* ===========================================================
   PowerPoint 处理 —— pptx 解析 / 排版成 PDF / 生成 pptx
   全部在浏览器本地完成，文件不会离开本机
   依赖：fflate（解包打包）、pdf-lib（写 PDF）、pdf.js（渲染）
   =========================================================== */
(function () {
  const P = {};
  const L = () => window.PDFLib;
  const EMU = 12700;                        // 1pt = 12700 EMU
  const dec = new TextDecoder('utf-8');
  const enc = new TextEncoder();
  const txt = (u8) => dec.decode(u8);

  const NS = {
    a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
    r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    p: 'http://schemas.openxmlformats.org/presentationml/2006/main'
  };
  const parseXml = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const num = (v, d) => { const n = parseFloat(v); return isNaN(n) ? (d || 0) : n; };

  function kids(node, ln) {
    const out = [];
    if (!node) return out;
    for (let c = node.firstElementChild; c; c = c.nextElementSibling) if (c.localName === ln) out.push(c);
    return out;
  }
  const first = (node, ln) => kids(node, ln)[0] || null;
  function all(node, ln) {
    const out = [];
    if (!node) return out;
    const list = node.getElementsByTagName('*');
    for (let i = 0; i < list.length; i++) if (list[i].localName === ln) out.push(list[i]);
    return out;
  }
  function attr(node, name) {
    if (!node) return null;
    let v = node.getAttribute(name);
    if (v == null) {
      const i = name.indexOf(':');
      if (i > 0) {
        const pfx = name.slice(0, i);
        v = node.getAttributeNS(pfx === 'r' ? NS.r : pfx === 'p' ? NS.p : NS.a, name.slice(i + 1));
      }
    }
    return v;
  }

  /* Office 默认主题里几个常用色，用于 schemeClr 回退 */
  const SCHEME = {
    dk1: '#000000', lt1: '#FFFFFF', tx1: '#000000', bg1: '#FFFFFF',
    dk2: '#44546A', lt2: '#E7E6E6', tx2: '#44546A', bg2: '#E7E6E6',
    accent1: '#4472C4', accent2: '#ED7D31', accent3: '#A5A5A5',
    accent4: '#FFC000', accent5: '#5B9BD5', accent6: '#70AD47',
    hlink: '#0563C1', folHlink: '#954F72'
  };

  /* 主题色修饰：lumMod / lumOff / tint / shade 等，表格底色大量用到（如 tx2 提亮成浅蓝灰） */
  function applyColorMods(hex, node) {
    if (!hex || !node) return hex;
    /* 这些修饰是 schemeClr 的子元素：<a:lumMod val="60000"/>，不是属性 */
    const g = (n) => { const el = first(node, n); return el ? num(attr(el, 'val'), 100000) / 100000 : null; };
    if (!['lumMod', 'lumOff', 'tint', 'shade', 'satMod'].some((k) => g(k) != null)) return hex;
    const m = String(hex).replace('#', '');
    const R0 = parseInt(m.slice(0, 2), 16) / 255, G0 = parseInt(m.slice(2, 4), 16) / 255, B0 = parseInt(m.slice(4, 6), 16) / 255;
    const mx = Math.max(R0, G0, B0), mn = Math.min(R0, G0, B0);
    let l = (mx + mn) / 2, s = 0, h = 0;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === R0 ? (G0 - B0) / d + (G0 < B0 ? 6 : 0) : mx === G0 ? (B0 - R0) / d + 2 : (R0 - G0) / d + 4;
      h /= 6;
    }
    if (g('satMod') != null) s *= g('satMod');
    if (g('lumMod') != null) l *= g('lumMod');
    if (g('lumOff') != null) l += g('lumOff');
    if (g('tint') != null) l = l * g('tint') + (1 - g('tint'));
    if (g('shade') != null) l *= g('shade');
    s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
    const hue2 = (p, q, t) => {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    let R, G, B;
    if (s === 0) { R = G = B = l; }
    else { const q = l < 0.5 ? l * (1 + s) : l + s - l * s; const p = 2 * l - q;
      R = hue2(p, q, h + 1 / 3); G = hue2(p, q, h); B = hue2(p, q, h - 1 / 3); }
    const to = (v) => ('0' + Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16)).slice(-2);
    return '#' + to(R) + to(G) + to(B);
  }

  function colorOf(host) {
    if (!host) return null;
    const fill = first(host, 'solidFill');
    if (!fill) return null;
    const srgb = first(fill, 'srgbClr');
    if (srgb) return applyColorMods('#' + (attr(srgb, 'val') || '000000'), srgb);
    const scheme = first(fill, 'schemeClr');
    if (scheme) return applyColorMods(SCHEME[attr(scheme, 'val')] || null, scheme);
    const prst = first(fill, 'prstClr');
    if (prst) return '#' + (attr(prst, 'val') || '000000');
    return null;
  }

  /* ---------------- 解包 ---------------- */
  function unzip(bytes) {
    if (!window.fflate) throw new Error('压缩库未加载，请刷新页面');
    return window.fflate.unzipSync(bytes);
  }
  function find(zip, name) {
    if (!name) return null;
    if (zip[name]) return zip[name];
    const lower = name.toLowerCase();
    const key = Object.keys(zip).find((k) => k.toLowerCase() === lower);
    return key ? zip[key] : null;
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

  /* ---------------- 形状解析 ---------------- */
  /* 变换：把局部坐标映射到 slide 的 EMU 坐标 */
  const IDENT = { sx: 1, sy: 1, tx: 0, ty: 0 };
  function compose(outer, inner) {
    if (!inner) return outer;
    return {
      sx: outer.sx * inner.sx,
      sy: outer.sy * inner.sy,
      tx: outer.sx * inner.tx + outer.tx,
      ty: outer.sy * inner.ty + outer.ty
    };
  }

  function xfrmOf(host) {
    const x = host ? first(host, 'xfrm') : null;
    if (!x) return null;
    const off = first(x, 'off');
    const ext = first(x, 'ext');
    return {
      x: num(attr(off, 'x'), 0), y: num(attr(off, 'y'), 0),
      cx: num(attr(ext, 'cx'), 0), cy: num(attr(ext, 'cy'), 0),
      rot: num(attr(x, 'rot'), 0) / 60000,
      chx: num(attr(first(x, 'chOff'), 'x'), 0), chy: num(attr(first(x, 'chOff'), 'y'), 0),
      chcx: num(attr(first(x, 'chExt'), 'cx'), 0), chcy: num(attr(first(x, 'chExt'), 'cy'), 0)
    };
  }

  function parseTextBody(txBody) {
    const out = [];
    kids(txBody, 'p').forEach((p) => {
      const pPr = first(p, 'pPr');
      const def = pPr ? first(pPr, 'defRPr') : null;
      const defSize = def ? num(attr(def, 'sz'), 0) / 100 : 0;
      const runs = [];
      Array.from(p.children).forEach((ch) => {
        const ln = ch.localName;
        if (ln === 'r' || ln === 'fld') {
          const t = first(ch, 't');
          if (!t) return;
          const rPr = first(ch, 'rPr');
          const size = rPr ? num(attr(rPr, 'sz'), 0) / 100 : 0;
          runs.push({
            text: t.textContent || '',
            size: size || defSize || 0,
            bold: attr(rPr, 'b') === '1',
            italic: attr(rPr, 'i') === '1',
            color: rPr ? colorOf(rPr) : null
          });
        } else if (ln === 'br') {
          runs.push({ text: '\n', br: true });
        }
      });
      const hasText = runs.some((r) => r.br || (r.text && r.text.trim()));
      out.push({
        align: pPr ? attr(pPr, 'algn') : null,
        level: pPr ? num(attr(pPr, 'lvl'), 0) : 0,
        bullet: !!(pPr && (first(pPr, 'buChar') || first(pPr, 'buAutoNum'))),
        size: defSize,
        runs: runs,
        empty: !hasText
      });
    });
    return out;
  }

  function bgOf(slideDoc) {
    const bg = all(slideDoc.documentElement, 'bg')[0];
    const bgPr = bg ? first(bg, 'bgPr') : null;
    return bgPr ? colorOf(bgPr) : null;
  }

  /* 文本框的垂直锚点：t / ctr / b */
  function anchorOf(txBody) {
    const bp = txBody ? first(txBody, 'bodyPr') : null;
    const a = bp ? attr(bp, 'anchor') : null;
    return a === 'ctr' ? 'ctr' : a === 'b' ? 'b' : 't';
  }

  function collectShapes(tree, out, xf, zip, rels, media, skipPh) {
    Array.from(tree.children).forEach((node) => {
      const ln = node.localName;

      if (ln === 'grpSp') {
        const g = xfrmOf(first(node, 'grpSpPr'));
        let inner = null;
        if (g && g.chcx && g.chcy) {
          inner = {
            sx: g.cx / g.chcx, sy: g.cy / g.chcy,
            tx: g.x - g.chx * (g.cx / g.chcx),
            ty: g.y - g.chy * (g.cy / g.chcy)
          };
        }
        const sub = first(node, 'spTree') || node;
        collectShapes(sub, out, compose(xf, inner), zip, rels, media, skipPh);
        return;
      }

      if (ln === 'sp') {
        /* 版式/母版里的占位符是给内容留的坑，不是真实内容，跳过 */
        if (skipPh && all(node, 'ph').length) return;
        const spPr = first(node, 'spPr');
        const g = xfrmOf(spPr);
        if (!g || !g.cx || !g.cy) return;
        const geomNode = first(spPr, 'prstGeom');
        const geom = geomNode ? attr(geomNode, 'prst') : 'rect';
        const lnNode = first(spPr, 'ln');
        const txBody = first(node, 'txBody');
        const pos = applyXf(xf, g.x, g.y);
        out.push({
          kind: 'shape',
          x: pos.x, y: pos.y, w: g.cx * xf.sx, h: g.cy * xf.sy,
          rot: g.rot,
          geom: geom,
          fill: colorOf(spPr),
          line: lnNode ? colorOf(lnNode) : null,
          anchor: txBody ? anchorOf(txBody) : 't',
          paras: txBody ? parseTextBody(txBody) : []
        });
        return;
      }

      if (ln === 'pic') {
        const spPr = first(node, 'spPr');
        const g = xfrmOf(spPr);
        if (!g || !g.cx || !g.cy) return;
        const blip = all(node, 'blip')[0];
        const rid = blip ? (blip.getAttribute('r:embed') || blip.getAttributeNS(NS.r, 'embed')) : null;
        const target = rid && rels[rid] ? rels[rid].target : null;
        const data = target ? find(zip, target) : null;
        if (!data) return;
        const isPng = /\.png$/i.test(target);
        const pos = applyXf(xf, g.x, g.y);
        out.push({
          kind: 'pic',
          x: pos.x, y: pos.y, w: g.cx * xf.sx, h: g.cy * xf.sy, rot: g.rot,
          data: data, isPng: isPng, src: target
        });
        return;
      }

      if (ln === 'graphicFrame') {
        const g = xfrmOf(node);
        const tbl = all(node, 'tbl')[0];
        if (!g || !tbl) return;
        /* 表格：列宽按 gridCol、行高按 tr@h；处理 gridSpan / rowSpan / hMerge / vMerge 与单元格底色边框 */
        const rows = all(tbl, 'tr');
        const cols = all(tbl, 'gridCol').map((c) => num(attr(c, 'w'), 0) || 1);
        const sumW = cols.reduce((a, b) => a + b, 0) || 1;
        const colW = cols.map((c) => (c / sumW) * g.cx);
        const colX = [];
        let cx0 = 0;
        colW.forEach((w) => { colX.push(cx0); cx0 += w; });
        const rowH = rows.map((tr) => num(attr(tr, 'h'), 0) || (rows.length ? g.cy / rows.length : 0));
        const sumH = rowH.reduce((a, b) => a + b, 0) || 1;
        const rowHn = rowH.map((h) => (h / sumH) * g.cy);
        const rowTop = [];
        let ry0 = 0;
        rowHn.forEach((h) => { rowTop.push(ry0); ry0 += h; });

        rows.forEach((tr, ri) => {
          const cells = all(tr, 'tc');
          let ci = 0;
          cells.forEach((tc) => {
            const span = Math.max(1, parseInt(attr(tc, 'gridSpan') || '1', 10) || 1);
            const rspan = Math.max(1, parseInt(attr(tc, 'rowSpan') || '1', 10) || 1);
            const hMerge = attr(tc, 'hMerge') === '1';
            const vMerge = attr(tc, 'vMerge') === '1';
            if (!(hMerge || vMerge)) {
              let w = 0;
              for (let k = 0; k < span; k++) w += colW[ci + k] || 0;
              if (!w) w = g.cx / Math.max(1, cells.length);
              let h = 0;
              for (let k = 0; k < rspan; k++) h += rowHn[ri + k] || 0;
              if (!h) h = rowHn[ri] || 0;

              const tcPr = first(tc, 'tcPr');
              let fill = null, line = null;
              if (tcPr) {
                fill = colorOf(tcPr);
                const lnNode = first(tcPr, 'lnL') || first(tcPr, 'lnT') || first(tcPr, 'lnR') || first(tcPr, 'lnB');
                line = lnNode ? colorOf(lnNode) : null;
              }

              const tb = first(tc, 'txBody');
              const paras = tb ? parseTextBody(tb) : [];
              const anch = tcPr ? attr(tcPr, 'anchor') : null;
              const p0 = applyXf(xf, g.x + (colX[ci] || 0), g.y + (rowTop[ri] || 0));
              out.push({
                kind: 'shape', x: p0.x, y: p0.y,
                w: w * xf.sx, h: h * xf.sy, rot: 0,
                geom: 'rect', fill: fill, line: line || '#BFC4CC',
                anchor: anch === 'ctr' ? 'ctr' : anch === 'b' ? 'b' : (tb ? anchorOf(tb) : 't'),
                paras: paras, tableCell: true
              });
            }
            ci += span;
          });
        });
      }
    });
  }

  function applyXf(xf, x, y) {
    return { x: x * xf.sx + xf.tx, y: y * xf.sy + xf.ty };
  }

  /* ---------------- 对外：解析 ---------------- */
  P.parse = function (bytes) {
    const zip = unzip(bytes);
    const pres = find(zip, 'ppt/presentation.xml');
    if (!pres) throw new Error('这不是有效的 .pptx 文件（找不到 presentation.xml）');
    const presDoc = parseXml(txt(pres));

    const szNode = first(presDoc.documentElement, 'sldSz');
    const w = szNode ? num(attr(szNode, 'cx'), 12192000) : 12192000;
    const h = szNode ? num(attr(szNode, 'cy'), 6858000) : 6858000;

    const presRels = parseRels(zip, 'ppt/_rels/presentation.xml.rels', 'ppt/');
    const idList = first(presDoc.documentElement, 'sldIdLst');
    let paths = kids(idList, 'sldId').map((n) => {
      const rid = attr(n, 'r:id') || n.getAttributeNS(NS.r, 'id');
      return rid && presRels[rid] ? presRels[rid].target : null;
    }).filter(Boolean);

    if (!paths.length) {
      /* 有些生成器不写 sldIdLst，退化成按文件名排序 */
      paths = Object.keys(zip).filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
        .sort((a, b) => (parseInt(a.match(/(\d+)/)[1], 10) - parseInt(b.match(/(\d+)/)[1], 10)));
    }
    if (!paths.length) throw new Error('这份 .pptx 里没有找到任何幻灯片');

    /* 解析任意一页 XML 里的形状；skipPh=true 时跳过占位符（版式/母版里的占位符不是内容） */
    const shapeCache = {};
    function shapesOf(xmlPath, skipPh) {
      const key = xmlPath + (skipPh ? '|ph' : '|all');
      if (shapeCache[key]) return shapeCache[key];
      const buf = find(zip, xmlPath);
      if (!buf) return (shapeCache[key] = []);
      const sdoc = parseXml(txt(buf));
      const base = xmlPath.replace(/[^/]+$/, '');
      const srels = parseRels(zip, base + '_rels/' + xmlPath.split('/').pop() + '.rels', base);
      const stree = all(sdoc.documentElement, 'spTree')[0];
      const out = [];
      if (stree) collectShapes(stree, out, IDENT, zip, srels, null, skipPh);
      out.forEach((s) => { s.x /= EMU; s.y /= EMU; s.w /= EMU; s.h /= EMU; });
      shapeCache[key] = out;
      return out;
    }
    /* 版式（slideLayout）与母版（slideMaster）里的装饰形状：背景图、色块、页脚版权字等。
       不画它们的话，靠白字配深色底板的页面会整页发白（字还在，但看不见）。 */
    function decorationOf(rels) {
      const lay = Object.values(rels).find((r) => /slideLayout$/.test(r.type || ''));
      if (!lay || !lay.target) return [];
      const layBase = lay.target.replace(/[^/]+$/, '');
      const layRels = parseRels(zip, layBase + '_rels/' + lay.target.split('/').pop() + '.rels', layBase);
      const mas = Object.values(layRels).find((r) => /slideMaster$/.test(r.type || ''));
      let pre = [];
      if (mas && mas.target) pre = shapesOf(mas.target, true).concat(pre);
      return pre.concat(shapesOf(lay.target, true));
    }

    const slides = paths.map((path) => {
      const data = find(zip, path);
      const doc = parseXml(txt(data));
      const base = path.replace(/[^/]+$/, '');
      const rels = parseRels(zip, base + '_rels/' + path.split('/').pop() + '.rels', base);
      const own = shapesOf(path, false);
      /* 图片垫在同页最底层（原逻辑保留），版式/母版装饰再垫在图片之下 */
      own.sort((a, b) => (a.kind === 'pic' ? 0 : 1) - (b.kind === 'pic' ? 0 : 1));
      const shapes = decorationOf(rels).concat(own);
      return { bg: bgOf(doc) || '#FFFFFF', shapes: shapes };
    });

    return { width: w / EMU, height: h / EMU, slides: slides };
  };

  P.info = async function (file) {
    const bytes = await window.ENGINE.readBuf(file);
    const model = P.parse(bytes);
    return { slides: model.slides.length, width: model.width, height: model.height };
  };

  /* ---------------- 字体 ---------------- */
  let fontCache = null;
  async function embedFonts(doc, onProgress) {
    const fb = await window.COMPOSE.loadFontBytes(onProgress);
    if (!window.fontkit) throw new Error('字体引擎未加载，请刷新页面重试');
    if (!fontCache || fontCache.doc !== doc) {
      doc.registerFontkit(window.fontkit);
      const regular = await doc.embedFont(fb.regular, { subset: true });
      const bold = await doc.embedFont(fb.bold, { subset: true });
      fontCache = { doc: doc, regular: regular, bold: bold };
    }
    return fontCache;
  }

  /* ---------------- 文字排版（在给定盒子里换行） ---------------- */
  const CJK = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u303f]/;

  function measure(fonts, fmt, text) {
    const f = fmt.bold ? fonts.bold : fonts.regular;
    try { return f.widthOfTextAtSize(text, fmt.size); } catch (e) { return text.length * fmt.size * 0.55; }
  }

  function tokensOf(paras, baseSize) {
    const toks = [];
    paras.forEach((p, pi) => {
      if (pi) toks.push({ nl: true });
      const size = p.size || baseSize;
      if (p.bullet) toks.push({ t: '• ', fmt: { bold: false, size: size, color: null } });
      p.runs.forEach((r) => {
        const s = String(r.text || '');
        if (r.br) { toks.push({ nl: true }); return; }
        const fmt = { bold: !!r.bold, size: r.size || size, color: r.color || null };
        let buf = '';
        for (const ch of s) {
          if (CJK.test(ch)) {
            if (buf) { toks.push({ t: buf, fmt: fmt }); buf = ''; }
            toks.push({ t: ch, fmt: fmt });
          } else if (/\s/.test(ch)) {
            if (buf) { toks.push({ t: buf, fmt: fmt }); buf = ''; }
            toks.push({ t: ' ', fmt: fmt, space: true });
          } else {
            buf += ch;
          }
        }
        if (buf) toks.push({ t: buf, fmt: fmt });
      });
    });
    return toks;
  }

  /* 返回 [{ segs:[{t,fmt}], w, size }] */
  function breakLines(toks, maxW, fonts) {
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
      if (tk.nl) { push(); return; }
      const tw = measure(fonts, tk.fmt, tk.t);
      if (w + tw > maxW && cur.length) push();
      cur.push(tk);
      w += tw;
    });
    if (cur.length) push();
    return lines.map((segs) => {
      let width = 0, maxSize = 0;
      segs.forEach((s) => { width += measure(fonts, s.fmt, s.t); maxSize = Math.max(maxSize, s.fmt.size); });
      return { segs: segs, w: width, size: maxSize || 14 };
    });
  }

  function rgb(hex, alpha) {
    const m = String(hex || '#000000').replace('#', '');
    const n = parseInt(m.length === 3 ? m.replace(/(.)/g, '$1$1') : m, 16);
    const c = L().rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
    if (alpha != null) c.alpha = alpha;
    return c;
  }

  /* 浏览器能解码的图片类型；wmf / emf / wdp 等矢量图元文件只能由 Office 渲染 */
  function imageMimeOf(target) {
    const ext = String(target || '').split('.').pop().toLowerCase();
    if (ext === 'png') return 'image/png';
    if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
    if (ext === 'gif') return 'image/gif';
    if (ext === 'bmp') return 'image/bmp';
    return null;
  }

  /* 按显示尺寸降采样后重新编码：不透明转 JPEG（体积小一个数量级），带透明通道保留 PNG */
  const IMG_MAX_SCALE = 2;      /* 每 pt 最多 2 像素，约 144dpi */
  const IMG_MAX_SIDE = 1800;    /* 单边像素上限 */
  async function compressImage(bitmap, wPt, hPt) {
    const bw = bitmap.width, bh = bitmap.height;
    let scale = Math.min(1, (wPt * IMG_MAX_SCALE) / bw, (hPt * IMG_MAX_SCALE) / bh, IMG_MAX_SIDE / Math.max(bw, bh));
    if (!(scale > 0)) scale = 1;
    const tw = Math.max(1, Math.round(bw * scale));
    const th = Math.max(1, Math.round(bh * scale));
    const c = document.createElement('canvas');
    c.width = tw; c.height = th;
    const g = c.getContext('2d');
    g.drawImage(bitmap, 0, 0, tw, th);
    /* 抽样检测是否真有半透明像素 */
    let alpha = false;
    try {
      const d = g.getImageData(0, 0, tw, th).data;
      const step = 4 * Math.max(1, Math.floor((tw * th) / 50000));
      for (let i = 3; i < d.length; i += step) { if (d[i] < 250) { alpha = true; break; } }
    } catch (e) { alpha = true; }
    const mime = alpha ? 'image/png' : 'image/jpeg';
    const blob = await new Promise((res) => c.toBlob(res, mime, 0.86));
    if (!blob) throw new Error('图片编码失败');
    return { bytes: new Uint8Array(await blob.arrayBuffer()), mime: mime };
  }

  function drawShape(doc, page, fonts, s, H, imgMap) {
    const x = s.x, yTop = s.y, w = s.w, h = s.h;
    if (w <= 0.2 || h <= 0.2) return;
    const yPdf = H - yTop - h;

    /* 底与边框 */
    const hasFill = !!s.fill;
    const hasLine = !!s.line;
    if (hasFill || hasLine) {
      const isEllipse = /ellipse|oval/i.test(s.geom || '');
      const common = {
        x: x, y: yPdf, width: w, height: h, borderWidth: hasLine ? 0.75 : 0
      };
      if (hasLine) common.borderColor = rgb(s.line);
      if (hasFill) {
        if (isEllipse && page.drawEllipse) page.drawEllipse(Object.assign({}, common, { color: rgb(s.fill) }));
        else page.drawRectangle(Object.assign({}, common, { color: rgb(s.fill) }));
      } else {
        if (isEllipse && page.drawEllipse) page.drawEllipse(Object.assign({}, common, { borderColor: rgb(s.line), borderWidth: 0.75 }));
        else page.drawRectangle(Object.assign({}, common, { borderColor: rgb(s.line), borderWidth: 0.75 }));
      }
    }

    /* 图片（已在 toPdf 里异步预嵌入并压缩，这里只按 src 取用） */
    if (s.kind === 'pic') {
      const img = imgMap && imgMap.get(s.src || '');
      if (img) page.drawImage(img, { x: x, y: yPdf, width: w, height: h });
      return;
    }

    /* 文字 */
    const paras = s.paras || [];
    if (!paras.length) return;
    const baseSize = paras.reduce((a, p) => Math.max(a, p.size || 0), 0) || 18;
    const padL = 7.2, padR = 7.2, padT = 3.6, padB = 3.6;
    const maxW = Math.max(6, w - padL - padR);
    const toks = tokensOf(paras, baseSize);

    let lines = breakLines(toks, maxW, fonts);
    /* 只有当文字真的会掉出页面时才缩字号（PowerPoint 的默认行为是溢出框外，不缩） */
    let scale = 1;
    for (let guard = 0; guard < 6; guard++) {
      const total = lines.reduce((a, l) => a + l.size * 1.28, 0);
      if (total <= H - yTop - padT - padB || scale <= 0.55) break;
      scale -= 0.09;
      const scaled = toks.map((t) => (t.fmt ? Object.assign({}, t, { fmt: Object.assign({}, t.fmt, { size: t.fmt.size * scale }) }) : t));
      lines = breakLines(scaled, maxW, fonts);
    }

    const lineH = lines.map((l) => l.size * 1.28);
    const totalH = lineH.reduce((a, b) => a + b, 0);
    const anchor = s.anchor || 't';
    let cursor = H - yTop - padT;                    // PDF 坐标，从上往下走
    if (anchor === 'ctr' && totalH < h) cursor -= (h - totalH) / 2 - padB / 2;
    if (anchor === 'b' && totalH < h) cursor -= (h - totalH) - padB;

    lines.forEach((line, i) => {
      const lh = lineH[i];
      const size = line.size;
      let lx = x + padL;
      const align = paras[0] && paras[0].align;
      if (align === 'ctr' || align === 'r') {
        const free = maxW - line.w;
        if (free > 0) lx += align === 'r' ? free : free / 2;
      }
      let cx = lx;
      const baseline = cursor - size * 0.86;
      line.segs.forEach((seg) => {
        const f = seg.fmt.bold ? fonts.bold : fonts.regular;
        try {
          page.drawText(seg.t, { x: cx, y: baseline, size: seg.fmt.size, font: f, color: rgb(seg.fmt.color || '#111111') });
        } catch (e) { /* 个别字符字体里没有，跳过 */ }
        cx += measure(fonts, seg.fmt, seg.t);
      });
      cursor -= lh;
    });
  }

  /* ---------------- pptx → PDF ---------------- */
  P.toPdf = async function (file, opt, onProgress) {
    const bytes = await window.ENGINE.readBuf(file);
    if (onProgress) onProgress(4, '正在解析演示文稿');
    const model = P.parse(bytes);
    const out = await L().PDFDocument.create();
    const fonts = await embedFonts(out, onProgress);
    const W = model.width, H = model.height;

    /* ---- 先把用到的图片统一解码 / 降采样 / 重压缩 / 嵌入 ----
       pdf-lib 的 embedPng/embedJpg 是异步接口，必须在绘制前 await 完，
       之前直接同步取返回值导致每张图都抛错、整页图片全丢。 */
    const wanted = new Map();      /* src -> { data, w, h, slide } */
    const skipped = [];            /* 浏览器解不了的图（wmf / emf / wdp 等） */
    model.slides.forEach((slide, si) => {
      slide.shapes.forEach((s) => {
        if (s.kind !== 'pic' || !s.data || !s.src) return;
        const cur = wanted.get(s.src);
        if (!cur) wanted.set(s.src, { data: s.data, w: s.w, h: s.h, slide: si + 1 });
        else { cur.w = Math.max(cur.w, s.w); cur.h = Math.max(cur.h, s.h); }
      });
    });

    const imgMap = new Map();     /* src -> PDFImage */
    let imgDone = 0;
    for (const [src, info] of wanted) {
      try {
        const mime = imageMimeOf(src);
        if (!mime) {
          skipped.push({ slide: info.slide, src: src });
        } else {
          const bitmap = await createImageBitmap(new Blob([info.data], { type: mime }));
          const r = await compressImage(bitmap, info.w, info.h);
          if (bitmap.close) bitmap.close();
          const img = r.mime === 'image/png' ? await out.embedPng(r.bytes) : await out.embedJpg(r.bytes);
          imgMap.set(src, img);
        }
      } catch (e) { skipped.push({ slide: info.slide, src: src }); }
      imgDone++;
      if (onProgress) onProgress(6 + Math.round((imgDone / Math.max(1, wanted.size)) * 12),
        '正在处理图片 ' + imgDone + ' / ' + wanted.size);
    }

    for (let i = 0; i < model.slides.length; i++) {
      const slide = model.slides[i];
      const page = out.addPage([W, H]);
      page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(slide.bg || '#FFFFFF') });
      slide.shapes.forEach((s) => {
        try {
          drawShape(out, page, fonts, s, H, imgMap);
        } catch (e) {
          /* 单个形状失败不影响整页，但记下来便于排查 */
          window.__pptShapeErr = window.__pptShapeErr || [];
          if (window.__pptShapeErr.length < 5) window.__pptShapeErr.push(String(e && e.message || e));
        }
      });
      if (onProgress) onProgress(18 + Math.round(((i + 1) / model.slides.length) * 78),
        '正在排版第 ' + (i + 1) + ' / ' + model.slides.length + ' 页');
    }

    out.setProducer('轻页工具箱 · PPT');
    const data = await out.save({ useObjectStreams: true });
    if (onProgress) onProgress(100, '已生成 PDF');
    return {
      blob: new Blob([data], { type: 'application/pdf' }),
      slides: model.slides.length,
      width: W, height: H,
      skipped: skipped
    };
  };

  P.toImages = async function (file, opt, onProgress) {
    const r = await P.toPdf(file, opt, onProgress);
    const pdf = new File([r.blob], U.stripExt(file.name) + '.pdf', { type: 'application/pdf' });
    const parts = await window.ENGINE.pdfToImages(pdf, opt, onProgress);
    return { parts: parts, slides: r.slides };
  };

  /* ---------------- PDF → pptx ---------------- */
  function slideXml(rid, cx, cy) {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:sld xmlns:a="' + NS.a + '" xmlns:r="' + NS.r + '" xmlns:p="' + NS.p + '">' +
      '<p:cSld><p:spTree>' +
      '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>' +
      '<p:pic><p:nvPicPr><p:cNvPr id="2" name="Page"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>' +
      '<p:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>' +
      '<p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>' +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>' +
      '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>';
  }

  const THEME_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<a:theme xmlns:a="' + NS.a + '" name="Office"><a:themeElements>' +
    '<a:clrScheme name="Office">' +
    '<a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1>' +
    '<a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>' +
    '<a:dk2><a:srgbClr val="44546A"/></a:dk2><a:lt2><a:srgbClr val="E7E6E6"/></a:lt2>' +
    '<a:accent1><a:srgbClr val="4472C4"/></a:accent1><a:accent2><a:srgbClr val="ED7D31"/></a:accent2>' +
    '<a:accent3><a:srgbClr val="A5A5A5"/></a:accent3><a:accent4><a:srgbClr val="FFC000"/></a:accent4>' +
    '<a:accent5><a:srgbClr val="5B9BD5"/></a:accent5><a:accent6><a:srgbClr val="70AD47"/></a:accent6>' +
    '<a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink>' +
    '</a:clrScheme>' +
    '<a:fontScheme name="Office"><a:majorFont><a:latin typeface="Calibri Light"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>' +
    '<a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>' +
    '<a:fmtScheme name="Office">' +
    '<a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill>' +
    '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>' +
    '<a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>' +
    '<a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>' +
    '<a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>' +
    '<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle>' +
    '<a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>' +
    '<a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill>' +
    '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>' +
    '</a:fmtScheme></a:themeElements></a:theme>';

  const EMPTY_TREE = '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree>';

  P.fromPdf = async function (file, opt, onProgress) {
    const bytes = await window.ENGINE.readBuf(file);
    if (onProgress) onProgress(3, '正在读取 PDF');
    const pdf = await window.ENGINE.openPdfJs(bytes);
    const scale = (opt && opt.dpi ? opt.dpi : 130) / 72;

    const firstPage = await pdf.getPage(1);
    const vp0 = firstPage.getViewport({ scale: 1 });
    const aspect = vp0.height / vp0.width;
    firstPage.cleanup();

    /* 幻灯片宽度取 13.333 英寸（16:9 默认），高度按首页比例 */
    const cx = 12192000;
    const cy = Math.round(cx * aspect);
    const pw = cx / EMU, ph = cy / EMU;

    const media = [];
    const slides = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const canvas = await window.ENGINE.renderPage(pdf, i, scale);
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
      media.push(new Uint8Array(await blob.arrayBuffer()));
      canvas.width = canvas.height = 0;
      slides.push(slideXml('rId1', cx, cy));
      if (onProgress) onProgress(5 + Math.round((i / pdf.numPages) * 80),
        '正在渲染第 ' + i + ' / ' + pdf.numPages + ' 页');
    }

    const n = slides.length;
    const files = {};
    files['[Content_Types].xml'] = enc.encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Default Extension="jpeg" ContentType="image/jpeg"/>' +
      '<Default Extension="png" ContentType="image/png"/>' +
      '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>' +
      '<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>' +
      '<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>' +
      '<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>' +
      '<Override PartName="/ppt/presProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presProps+xml"/>' +
      '<Override PartName="/ppt/viewProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.viewProps+xml"/>' +
      '<Override PartName="/ppt/tableStyles.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.tableStyles+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
      slides.map((_, i) => '<Override PartName="/ppt/slides/slide' + (i + 1) + '.xml" ' +
        'ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>').join('') +
      '</Types>');

    files['_rels/.rels'] = enc.encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
      '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
      '</Relationships>');

    files['ppt/presentation.xml'] = enc.encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:presentation xmlns:a="' + NS.a + '" xmlns:r="' + NS.r + '" xmlns:p="' + NS.p + '" saveSubsetFonts="1">' +
      '<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>' +
      '<p:sldIdLst>' + slides.map((_, i) =>
        '<p:sldId id="' + (256 + i) + '" r:id="rId' + (i + 2) + '"/>').join('') + '</p:sldIdLst>' +
      '<p:sldSz cx="' + cx + '" cy="' + cy + '"/><p:notesSz cx="6858000" cy="9144000"/>' +
      '<p:defaultTextStyle><a:defPPr><a:defRPr lang="zh-CN"/></a:defPPr></p:defaultTextStyle>' +
      '</p:presentation>');

    /* 关系 id 接着幻灯片往后排：presProps / viewProps / theme / tableStyles */
    const ridBase = n + 2;
    files['ppt/_rels/presentation.xml.rels'] = enc.encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>' +
      slides.map((_, i) => '<Relationship Id="rId' + (i + 2) +
        '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide' + (i + 1) + '.xml"/>').join('') +
      '<Relationship Id="rId' + ridBase + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/presProps" Target="presProps.xml"/>' +
      '<Relationship Id="rId' + (ridBase + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/viewProps" Target="viewProps.xml"/>' +
      '<Relationship Id="rId' + (ridBase + 2) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>' +
      '<Relationship Id="rId' + (ridBase + 3) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/tableStyles" Target="tableStyles.xml"/>' +
      '</Relationships>');

    /* 下面这些是 PowerPoint 自己存盘时都会带上的辅助部件。
       以前只写了 presentation / master / layout / theme / slides，python-pptx 能读，
       但 PowerPoint 直接报「文件或目录损坏」——尤其是每页必须用关系指向 slideLayout。 */
    files['ppt/presProps.xml'] = enc.encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:presentationPr xmlns:a="' + NS.a + '" xmlns:r="' + NS.r + '" xmlns:p="' + NS.p + '"/>');
    files['ppt/viewProps.xml'] = enc.encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:viewPr xmlns:a="' + NS.a + '" xmlns:r="' + NS.r + '" xmlns:p="' + NS.p + '">' +
      '<p:gridSpacing cx="72008" cy="72008"/></p:viewPr>');
    files['ppt/tableStyles.xml'] = enc.encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<a:tblStyleLst xmlns:a="' + NS.a + '" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>');

    const nowIso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    files['docProps/core.xml'] = enc.encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
      'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
      'xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title></dc:title><dc:creator>轻页工具箱</dc:creator><cp:lastModifiedBy>轻页工具箱</cp:lastModifiedBy>' +
      '<cp:revision>1</cp:revision>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + nowIso + '</dcterms:created>' +
      '<dcterms:modified xsi:type="dcterms:W3CDTF">' + nowIso + '</dcterms:modified>' +
      '</cp:coreProperties>');
    files['docProps/app.xml'] = enc.encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" ' +
      'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' +
      '<TotalTime>0</TotalTime><Words>0</Words><Application>轻页工具箱</Application>' +
      '<PresentationFormat>宽屏</PresentationFormat><Paragraphs>0</Paragraphs>' +
      '<Slides>' + n + '</Slides><Notes>0</Notes><HiddenSlides>0</HiddenSlides><MMClips>0</MMClips>' +
      '<ScaleCrop>false</ScaleCrop><Company></Company><LinksUpToDate>false</LinksUpToDate>' +
      '<SharedDoc>false</SharedDoc><HyperlinksChanged>false</HyperlinksChanged><AppVersion>16.0000</AppVersion>' +
      '</Properties>');

    files['ppt/slideMasters/slideMaster1.xml'] = enc.encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:sldMaster xmlns:a="' + NS.a + '" xmlns:r="' + NS.r + '" xmlns:p="' + NS.p + '">' +
      '<p:cSld>' + EMPTY_TREE + '</p:cSld>' +
      '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" ' +
      'accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>' +
      '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>' +
      '</p:sldMaster>');

    files['ppt/slideMasters/_rels/slideMaster1.xml.rels'] = enc.encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>' +
      '</Relationships>');

    files['ppt/slideLayouts/slideLayout1.xml'] = enc.encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:sldLayout xmlns:a="' + NS.a + '" xmlns:r="' + NS.r + '" xmlns:p="' + NS.p + '" type="blank" preserve="1">' +
      '<p:cSld name="Blank">' + EMPTY_TREE + '</p:cSld>' +
      '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>');

    files['ppt/slideLayouts/_rels/slideLayout1.xml.rels'] = enc.encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>' +
      '</Relationships>');

    files['ppt/theme/theme1.xml'] = enc.encode(THEME_XML);

    slides.forEach((xml, i) => {
      files['ppt/slides/slide' + (i + 1) + '.xml'] = enc.encode(xml);
      files['ppt/slides/_rels/slide' + (i + 1) + '.xml.rels'] = enc.encode(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image' + (i + 1) + '.jpeg"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>' +
        '</Relationships>');
      files['ppt/media/image' + (i + 1) + '.jpeg'] = media[i];
    });

    const packed = window.fflate.zipSync(files, { level: 6 });
    if (onProgress) onProgress(100, '已生成 PPT');
    return {
      blob: new Blob([packed], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }),
      slides: n, size: [pw, ph]
    };
  };

  window.PPT = P;
})();
