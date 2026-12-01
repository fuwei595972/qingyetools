/* ===========================================================
   文档对比 —— 段落对齐 + 词级差异 + 格式变化
   支持 PDF / .docx / .txt，全部在本地计算
   =========================================================== */
(function () {
  const D = {};

  /* 报告是给用户下载的产物，标题与统计行跟着界面语言走 */
  const T = (s, ...a) => (window.T ? window.T(s, ...a) : s);
  const CJK = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u303f]/;
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const extsOf = (name) => (String(name).toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || '';

  async function readText(file) {
    const buf = await window.ENGINE.readBuf(file);
    /* 尝试 UTF-8，失败再按 GBK 兜底 */
    try {
      return new TextDecoder('utf-8', { fatal: false }).decode(buf).replace(/^\uFEFF/, '');
    } catch (e) {
      return new TextDecoder('gbk').decode(buf);
    }
  }

  /* ---------------- 文档 → 段落模型 ----------------
     支持 PDF / Word / Excel / PPT / CSV / 文本；Excel 与 PPT 交给 UNI 拆块，
     避免把二进制当文本读出一堆乱码。 */
  D.model = async function (file, onProgress) {
    const ext = extsOf(file.name);
    const blocks = [];
    let kind = ext;

    if (ext === 'pdf') {
      const pages = await window.ENGINE.pageText(file, onProgress);
      pages.forEach((p) => {
        window.ENGINE.groupLines(p).forEach((l) => {
          const t = String(l.text || '').replace(/\s+/g, ' ').trim();
          if (!t) return;
          blocks.push({
            text: t,
            size: Math.round(l.size * 10) / 10,
            bold: false,
            align: 'left',
            indent: Math.round((l.segs && l.segs[0] ? l.segs[0].x : 0) - (p.width * 0.08)),
            page: p.page
          });
        });
      });
    } else if (ext === 'docx') {
      const bytes = await window.ENGINE.readBuf(file);
      const parsed = window.OFFICE.parseDocx(bytes);
      if (onProgress) onProgress(40, '正在读取段落样式');
      const pushP = (b) => {
        if (!b || b.type !== 'p') return;
        const runs = (b.runs || []).filter((r) => r.type === 'text');
        const text = runs.map((r) => r.text).join('').replace(/\s+/g, ' ').trim();
        const sizes = runs.map((r) => (r.fmt && r.fmt.size) || b.styleSize || 0).filter(Boolean);
        blocks.push({
          text: text,
          size: sizes.length ? Math.round(Math.max.apply(null, sizes) * 10) / 10 : 10.5,
          bold: runs.some((r) => r.fmt && r.fmt.bold),
          align: b.align || 'left',
          indent: Math.round((b.indentL || 0) + (b.firstLine || 0)),
          heading: b.heading || 0,
          list: !!b.list
        });
      };
      (parsed.blocks || []).forEach((b) => {
        if (b.type === 'tbl') {
          (b.rows || []).forEach((r) => {
            const cells = (r.cells || []).map((c) =>
              (c.blocks || []).map((x) => (x.runs || []).map((r2) => r2.text || '').join('')).join(' '));
            const line = cells.join(' | ').replace(/\s+/g, ' ').trim();
            if (line) blocks.push({ text: line, size: 10.5, bold: !!r.header, align: 'left', indent: 0, table: true });
          });
        } else pushP(b);
      });
      kind = 'docx';
    } else if (ext === 'xlsx' || ext === 'xls' || ext === 'pptx' || ext === 'ppt') {
      /* 表格与幻灯片：借 UNI 的拆块逻辑，按行 / 按段落对齐 */
      const doc = await window.UNI.textOf(file, onProgress);
      doc.blocks.forEach((b) => {
        const t = String(b.text || '').replace(/\s+/g, ' ').trim();
        if (!t) return;
        blocks.push({
          text: t,
          size: b.size || 10.5,
          bold: false,
          align: 'left',
          indent: 0,
          page: b.page,
          heading: b.sheet || b.slide ? 1 : 0
        });
      });
      kind = ext === 'xlsx' || ext === 'xls' ? 'xlsx' : 'pptx';
    } else {
      const text = await readText(file);
      text.split(/\r?\n/).forEach((line) => {
        const t = line.replace(/\s+/g, ' ').trim();
        if (t) blocks.push({ text: t, size: 10.5, bold: false, align: 'left', indent: 0 });
      });
      /* 纯文本按空行分段更自然，但逐行比对更细，这里保留逐行 */
      kind = 'txt';
    }

    return { name: file.name, kind: kind, blocks: blocks };
  };

  /* ---------------- 段落级 LCS ---------------- */
  const norm = (s) => String(s || '').replace(/[\s\u3000]+/g, '').toLowerCase();

  function lcsAlign(a, b) {
    const n = a.length, m = b.length;
    if (!n || !m) {
      const out = [];
      a.forEach((x) => out.push({ t: 'del', a: x }));
      b.forEach((y) => out.push({ t: 'ins', b: y }));
      return out;
    }
    const N = norm;
    /* 太大就退化成顺序比对，避免卡住浏览器 */
    if (n * m > 4000000) {
      const out = [];
      const len = Math.max(n, m);
      for (let i = 0; i < len; i++) {
        const x = a[i], y = b[i];
        if (x && y && N(x.text) === N(y.text)) out.push({ t: 'eq', a: x, b: y });
        else {
          if (x) out.push({ t: 'del', a: x });
          if (y) out.push({ t: 'ins', b: y });
        }
      }
      return out;
    }

    const dp = new Int32Array((n + 1) * (m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i * (m + 1) + j] = N(a[i].text) === N(b[j].text)
          ? dp[(i + 1) * (m + 1) + j + 1] + 1
          : Math.max(dp[(i + 1) * (m + 1) + j], dp[i * (m + 1) + j + 1]);
      }
    }
    const out = [];
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (N(a[i].text) === N(b[j].text)) { out.push({ t: 'eq', a: a[i], b: b[j] }); i++; j++; }
      else if (dp[(i + 1) * (m + 1) + j] >= dp[i * (m + 1) + j + 1]) { out.push({ t: 'del', a: a[i] }); i++; }
      else { out.push({ t: 'ins', b: b[j] }); j++; }
    }
    while (i < n) { out.push({ t: 'del', a: a[i] }); i++; }
    while (j < m) { out.push({ t: 'ins', b: b[j] }); j++; }
    return out;
  }

  /* ---------------- 词级差异 ---------------- */
  function tokenize(s) {
    const toks = [];
    let buf = '';
    for (const ch of String(s)) {
      if (CJK.test(ch)) {
        if (buf) { toks.push(buf); buf = ''; }
        toks.push(ch);
      } else if (/[A-Za-z0-9]/.test(ch)) {
        buf += ch;
      } else {
        if (buf) { toks.push(buf); buf = ''; }
        if (!/\s/.test(ch)) toks.push(ch);
      }
    }
    if (buf) toks.push(buf);
    return toks;
  }

  function wordDiff(a, b) {
    const A = tokenize(a), B = tokenize(b);
    if (A.length * B.length > 250000) {
      return [{ t: 'del', text: a }, { t: 'ins', text: b }];
    }
    const n = A.length, m = B.length;
    const dp = new Int32Array((n + 1) * (m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i * (m + 1) + j] = A[i] === B[j]
          ? dp[(i + 1) * (m + 1) + j + 1] + 1
          : Math.max(dp[(i + 1) * (m + 1) + j], dp[i * (m + 1) + j + 1]);
      }
    }
    const segs = [];
    const push = (t, text) => {
      const last = segs[segs.length - 1];
      if (last && last.t === t) last.text += text;
      else segs.push({ t: t, text: text });
    };
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (A[i] === B[j]) { push('eq', A[i]); i++; j++; }
      else if (dp[(i + 1) * (m + 1) + j] >= dp[i * (m + 1) + j + 1]) { push('del', A[i]); i++; }
      else { push('ins', B[j]); j++; }
    }
    while (i < n) { push('del', A[i]); i++; }
    while (j < m) { push('ins', B[j]); j++; }
    return segs;
  }

  function similar(a, b) {
    const A = tokenize(a), B = tokenize(b);
    if (!A.length || !B.length) return 0;
    const setB = new Set(B);
    let hit = 0;
    A.forEach((t) => { if (setB.has(t)) hit++; });
    return (hit * 2) / (A.length + B.length);
  }

  function fmtOf(b) {
    return {
      size: b.size != null ? b.size : null,
      bold: !!b.bold,
      align: b.align || 'left',
      indent: b.indent != null ? Math.round(b.indent) : null
    };
  }
  function sameFmt(x, y) {
    if (!x || !y) return true;
    const s1 = x.size == null ? null : Math.round(x.size * 10) / 10;
    const s2 = y.size == null ? null : Math.round(y.size * 10) / 10;
    return s1 === s2 && x.bold === y.bold && x.align === y.align &&
      Math.abs((x.indent || 0) - (y.indent || 0)) <= 1;
  }

  /* ---------------- 对比 ---------------- */
  D.compare = async function (files, opt, onProgress) {
    if (files.length < 2) throw new Error('至少要选两份文件才能对比');
    const models = [];
    for (let i = 0; i < files.length; i++) {
      if (onProgress) onProgress(Math.round((i / files.length) * 35), '正在读取「' + files[i].name + '」');
      models.push(await D.model(files[i], onProgress));
    }

    const pairs = [];
    for (let i = 0; i < models.length - 1; i++) {
      const left = models[i], right = models[i + 1];
      /* 相邻的「删除 + 新增」若是同一段的改写，合并成一条「修改」 */
      const raw = lcsAlign(left.blocks, right.blocks);
      const ops = [];
      for (let k = 0; k < raw.length; k++) {
        const cur = raw[k];
        if (cur.t === 'del') {
          const next = raw[k + 1];
          if (next && next.t === 'ins' && similar(cur.a.text, next.b.text) >= 0.34) {
            ops.push({ t: 'mod', a: cur.a, b: next.b, segs: wordDiff(cur.a.text, next.b.text),
              fmt: fmtOf(cur.a), fmtB: fmtOf(next.b) });
            k++;
            continue;
          }
          ops.push(cur);
        } else ops.push(cur);
      }
      const stat = { eq: 0, del: 0, ins: 0, mod: 0, fmt: 0 };
      ops.forEach((o) => {
        if (o.t === 'eq') { stat.eq++; if (!sameFmt(fmtOf(o.a), fmtOf(o.b))) { o.fmtChanged = true; stat.fmt++; } }
        else if (o.t === 'mod') stat.mod++;
        else if (o.t === 'del') stat.del++;
        else stat.ins++;
      });
      const total = stat.eq + stat.del + stat.ins + stat.mod || 1;
      pairs.push({
        left: left, right: right, ops: ops, stat: stat,
        similarity: Math.round(((stat.eq + stat.mod) / total) * 100)
      });
      if (onProgress) onProgress(35 + Math.round(((i + 1) / models.length) * 45), '正在比对段落差异');
    }

    const out = buildReport(pairs, models, opt);
    if (onProgress) onProgress(100, '已生成对比报告');
    return out;
  };

  /* ---------------- 报告 ---------------- */
  const pad = (n) => ('0' + n).slice(-2);
  const now = () => {
    const d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
      pad(d.getHours()) + ':' + pad(d.getMinutes());
  };

  const COLORS = { del: '#C0281C', ins: '#1F7A3D', note: '#8A6D1F' };

  /* 整句翻译后要把数字重新包成 <b>，口径与 i18n.js 的 NUM 一致 */
  const NUMRE = /\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?/g;

  function buildReport(pairs, models, opt) {
    const paras = [];
    const html = [];

    const totalStat = { del: 0, ins: 0, mod: 0, fmt: 0 };
    pairs.forEach((p) => { totalStat.del += p.stat.del; totalStat.ins += p.stat.ins; totalStat.mod += p.stat.mod; totalStat.fmt += p.stat.fmt; });

    paras.push({ runs: [{ text: T('文档对比报告'), bold: true, size: 18 }], spaceAfter: 6 });
    paras.push({ runs: [{ text: T('生成时间：') + now() + T(' · 由轻页工具箱在本地生成'), size: 9, color: '#6B7280' }], spaceAfter: 10 });

    html.push('<div class="cmp-head"><b>' + T('文档对比') + '</b><span>' + esc(now()) + '</span></div>');

    pairs.forEach((p, pi) => {
      if (pairs.length > 1) {
        paras.push({ runs: [{ text: T('第 {n} 组对比', pi + 1), bold: true, size: 13 }], spaceBefore: 10, spaceAfter: 4 });
      }
      paras.push({
        runs: [{ text: 'A: ' + p.left.name + '   ↔   B: ' + p.right.name, bold: true, size: 11 }],
        spaceAfter: 4
      });
      paras.push({
        runs: [{ text: T('相似度 {n}% · 新增 {n} 段 · 删除 {n} 段 · 改写 {n} 段 · 仅格式变化 {n} 段',
          p.similarity, p.stat.ins, p.stat.del, p.stat.mod, p.stat.fmt), size: 9.5, color: '#4B5563' }],
        spaceAfter: 8
      });

      /* 统计行原来把每个数字夹在 <b> 之间，文本节点被切成「相似度」「· 新增」等碎片，
         英文与印地语语序不同，碎片拼不回通顺句子。整句走一次 T()，再把数字包回 <b>。
         标题里是文件名，整体标 data-no-i18n 免得被当界面文案翻掉。 */
      const statLine = T('相似度 {n}% · 新增 {n} 段 · 删除 {n} 段 · 改写 {n} 段 · 仅格式变化 {n} 段',
        p.similarity, p.stat.ins, p.stat.del, p.stat.mod, p.stat.fmt).replace(NUMRE, '<b>$&</b>');
      html.push('<div class="cmp-pair"><div class="cmp-title" data-no-i18n>A: ' + esc(p.left.name) +
        ' <span class="cmp-arrow">→</span> B: ' + esc(p.right.name) + '</div>' +
        '<div class="cmp-stat" data-no-i18n>' + statLine + '</div>');

      p.ops.forEach((o) => {
        if (o.t === 'eq' && !o.fmtChanged) {
          paras.push({ runs: [{ text: '  ' + o.a.text, size: 9.5, color: '#9AA1AD' }] });
          html.push('<div class="cmp-line eq"><span class="cmp-tag">=</span><span data-no-i18n>' + esc(o.a.text) + '</span></div>');
          return;
        }
        if (o.t === 'eq' && o.fmtChanged) {
          const d = fmtDiff(fmtOf(o.a), fmtOf(o.b));
          paras.push({
            runs: [
              { text: '◆ ' + o.a.text, size: 10, color: COLORS.note },
              { text: '  ' + T('（格式：') + d + T('）'), size: 9, color: COLORS.note, italic: true }
            ]
          });
          html.push('<div class="cmp-line fmt"><span class="cmp-tag">◆</span><span data-no-i18n>' + esc(o.a.text) +
            '</span><i>' + T('格式：') + '<span data-no-i18n>' + esc(d) + '</span></i></div>');
          return;
        }
        if (o.t === 'del') {
          paras.push({ runs: [{ text: '− ' + o.a.text, size: 10, color: COLORS.del, strike: true }] });
          html.push('<div class="cmp-line del"><span class="cmp-tag">−</span><span data-no-i18n>' + esc(o.a.text) + '</span></div>');
          return;
        }
        if (o.t === 'ins') {
          paras.push({ runs: [{ text: '+ ' + o.b.text, size: 10, color: COLORS.ins }] });
          html.push('<div class="cmp-line ins"><span class="cmp-tag">+</span><span data-no-i18n>' + esc(o.b.text) + '</span></div>');
          return;
        }
        /* 改写：词级高亮。整行除了 tag 都是用户原文，开一个 data-no-i18n 包住 */
        const runs = [{ text: '≠ ', size: 10, color: '#374151' }];
        let h = '<div class="cmp-line mod"><span class="cmp-tag">≠</span><span data-no-i18n>';
        (o.segs || []).forEach((s) => {
          if (s.t === 'eq') { runs.push({ text: s.text, size: 10, color: '#374151' }); h += esc(s.text); }
          else if (s.t === 'del') { runs.push({ text: s.text, size: 10, color: COLORS.del, strike: true }); h += '<del>' + esc(s.text) + '</del>'; }
          else { runs.push({ text: s.text, size: 10, color: COLORS.ins, underline: true }); h += '<ins>' + esc(s.text) + '</ins>'; }
        });
        paras.push({ runs: runs });
        html.push(h + '</span></div>');
      });

      if (p.stat.del + p.stat.ins + p.stat.mod + p.stat.fmt === 0) {
        paras.push({ runs: [{ text: T('两份文件的段落内容与格式完全一致。'), size: 10, color: '#1F7A3D' }] });
        html.push('<div class="cmp-line eq"><span class="cmp-tag">✓</span>' + T('两份文件的段落内容与格式完全一致。') + '</div>');
      }
      html.push('</div>');
    });

    if (!totalStat.del && !totalStat.ins && !totalStat.mod && !totalStat.fmt) {
      paras.push({ runs: [{ text: T('结论：没有发现内容或格式差异。'), size: 11, bold: true }], spaceBefore: 10 });
    } else {
      paras.push({
        runs: [{
          text: T('结论：共发现 {n} 处内容差异、{n} 处格式差异。',
            totalStat.del + totalStat.ins + totalStat.mod, totalStat.fmt),
          size: 11, bold: true
        }],
        spaceBefore: 10
      });
    }

    const blob = window.OFFICE.buildDocxRich(paras, {});
    return {
      blob: blob,
      name: (models[0] ? U.stripExt(models[0].name) : T('文档对比')) + T('_对比报告') + '.docx',
      note: T('对比了 {n} 组 · 内容差异 {n} 处 · 格式差异 {n} 处',
        pairs.length, totalStat.del + totalStat.ins + totalStat.mod, totalStat.fmt),
      previewHtml: '<div class="cmp-report">' + html.join('') + '</div>',
      pairs: pairs
    };
  }

  function fmtDiff(a, b) {
    const bits = [];
    if (a.size !== b.size) bits.push(T('字号 {n} → {n} pt', a.size || '?', b.size || '?'));
    if (a.bold !== b.bold) bits.push(b.bold ? T('改为加粗') : T('取消加粗'));
    if (a.align !== b.align) bits.push(T('对齐') + ' ' + T(nameAlign(a.align)) + ' → ' + T(nameAlign(b.align)));
    if (Math.abs((a.indent || 0) - (b.indent || 0)) > 1) bits.push(T('缩进 {n} → {n} pt', a.indent || 0, b.indent || 0));
    return bits.join(T('，')) || T('无');
  }
  function nameAlign(v) {
    const s = String(v || 'left');
    if (/center/i.test(s)) return '居中';
    if (/right|end/i.test(s)) return '右对齐';
    if (/both|justify/i.test(s)) return '两端对齐';
    return '左对齐';
  }

  window.DIFF = D;
})();
