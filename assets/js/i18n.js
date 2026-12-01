/* ===========================================================
   多语言（zh / en / hi / fil）
   -----------------------------------------------------------
   思路：中文原文就是键。渲染完成后按「文本节点 + 属性」查字典替换，
   所以页面里那些拼出来的句子不用一个个改成函数调用。
   数字统一归一化成 {n}，一条键能覆盖「共 3 个文件」「共 1 个文件」两种情况。
   缺失的键按语言回退链走：当前语言 → 英文 → 中文原文。
   =========================================================== */
(function () {
  const LS_KEY = 'qy_lang';

  const LANGS = [
    { code: 'zh',  label: '简体中文',  short: '中文', tag: 'zh-CN' },
    { code: 'en',  label: 'English',   short: 'EN',   tag: 'en' },
    { code: 'hi',  label: 'हिन्दी',      short: 'हिं',   tag: 'hi' },
    { code: 'fil', label: 'Filipino',  short: 'FIL',  tag: 'fil' }
  ];

  const DICT = window.I18N_DICT || (window.I18N_DICT = {});
  const FALLBACK = ['en', 'zh'];

  let cur = 'zh';
  const merged = {};          // code -> 合并后的字典（含回退）
  let busy = false;

  const byCode = (c) => LANGS.find((l) => l.code === c) || LANGS[0];
  const strip = (s) => s.replace(/\s+/g, ' ').trim();

  /* 数字 → {n}。千分位只认「,三位」这种形状，小数只认半角点。
     不能写成 \d+(?:[.,]\d+)* —— 那样「1-3,5,8-10」里的 3,5,8 会被当成一个千分位数，
     键就变成 3 个占位符，跟采集脚本算出来的 5 个对不上，整句永远翻不了。 */
  const NUM = /\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?/g;
  function keyOf(s) {
    return strip(s).replace(NUM, '{n}');
  }

  function dictOf(code) {
    if (merged[code]) return merged[code];
    const d = {};
    /* 回退链：先铺英文，再用目标语言覆盖 */
    for (const c of FALLBACK.slice().reverse()) {
      if (c === 'zh') continue;
      if (DICT[c]) Object.assign(d, DICT[c]);
    }
    if (DICT[code]) Object.assign(d, DICT[code]);
    merged[code] = d;
    return d;
  }

  /* 取译文模板，{n} 原样保留。没命中返回 null。
     「取模板」和「填数字」必须分开：模板里的数字来自调用方传的参数，
     而源串自身往往一个数字都没有，混在一起就会把占位符全填成空。 */
  function templateOf(s, code) {
    if (!s || !/[^\s]/.test(s)) return null;
    /* 中文就是键本身。这里必须早退，否则会落进英文底座，中文界面反而显示英文 */
    if ((code || cur) === 'zh') return null;
    const d = dictOf(code || cur);
    const hit = d[keyOf(s)];
    return hit == null ? null : hit;
  }

  function fill(tpl, vals) {
    let i = 0;
    return String(tpl).replace(/\{n\}/g, () => (i < vals.length ? vals[i++] : ''));
  }

  /* 把一条原文翻过去；没有对应键就返回 null。数字取自原文本身 */
  function lookup(s, code) {
    const tpl = templateOf(s, code);
    if (tpl == null) return null;
    return fill(tpl, String(s).replace(/\s+/g, ' ').trim().match(NUM) || []);
  }

  /* 明确调用：T('共 {n} 页', 3)。传了参数就用参数填，没传就退回原文里的数字 */
  function T(s, ...args) {
    const tpl = templateOf(s);
    if (tpl == null) return args.length ? fill(s, args) : s;
    return fill(tpl, args.length ? args : (String(s).match(NUM) || []));
  }

  /* ---------------- DOM 翻译 ---------------- */
  const SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, CODE: 1, PRE: 1 };
  const ATTRS = ['placeholder', 'title', 'alt', 'aria-label'];

  /* 「像中文吗」。不能只认汉字：hero 标题被 <em> 拆开后，第一段是
     「PDF、Word、Excel、PPT，」，只有中文标点没有汉字，只认汉字就永远翻不到它。
     所以 CJK 标点（U+3000–303F）与全角形式（U+FF00–FFEF）一起算进来。 */
  const HAS_CJK = /[\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef]/;

  const srcText = new WeakMap();   // 文本节点 -> 原文
  const lastText = new WeakMap();  // 文本节点 -> 上次写入的译文
  const srcAttr = new WeakMap();   // 元素 -> { attr: 原文 }
  let srcTitle = null;             // 上一次见到的中文标题

  function keepSpace(orig, out) {
    const lead = (/^\s*/.exec(orig) || [''])[0];
    const tail = (/\s*$/.exec(orig) || [''])[0];
    return lead + out + tail;
  }

  function doTextNode(n, code) {
    const raw = n.nodeValue;
    if (!raw || !raw.trim()) return;
    if (!HAS_CJK.test(raw) && !srcText.has(n)) return;

    const last = lastText.get(n);
    if (last == null || last !== raw) srcText.set(n, raw);
    const src = srcText.get(n);
    if (!src) return;

    const out = lookup(src, code);
    if (out == null) return;
    const next = keepSpace(src, out);
    if (next !== raw) {
      n.nodeValue = next;
      lastText.set(n, next);
    }
  }

  function doAttrs(el, code) {
    let store = srcAttr.get(el);
    ATTRS.forEach((a) => {
      const now = el.getAttribute(a);
      if (now == null || !now.trim()) return;
      if (!store) { store = {}; srcAttr.set(el, store); }
      /* 一旦记下的原文是中文就锁定：翻译写回去后 now 已经变成译文，
         若拿 now 覆盖 store，原文就永久丢失，切到下一门语言再也翻不动
         （搜索框 placeholder 在 hi / fil 下回退成英文就是这么来的）。 */
      if (store[a] == null || !HAS_CJK.test(store[a])) store[a] = now;
      const src = store[a];
      if (!HAS_CJK.test(src)) return;
      const out = lookup(src, code);
      if (out != null && out !== now) el.setAttribute(a, out);
    });
  }

  /* 切回中文不能只是「不翻译」。header、页脚这些跨路由不重建的区域会一直停在
     上一门语言，必须把翻译过的节点逐个还原成 srcText / srcAttr 里存的原文。 */
  function restore(root) {
    const host = root || document.body;
    if (!host) return;
    if (host.nodeType === 3) {
      const s = srcText.get(host);
      if (s != null && host.nodeValue !== s) host.nodeValue = s;
      lastText.delete(host);
      return;
    }
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const s = srcText.get(n);
      if (s == null) continue;
      if (n.nodeValue !== s) n.nodeValue = s;
      lastText.delete(n);
    }
    const SEL = '[placeholder],[title],[alt],[aria-label]';
    const els = [];
    if (host.matches && host.matches(SEL)) els.push(host);
    if (host.querySelectorAll) host.querySelectorAll(SEL).forEach((el) => els.push(el));
    els.forEach((el) => {
      const store = srcAttr.get(el);
      if (!store) return;
      ATTRS.forEach((a) => {
        const s = store[a];
        if (s != null && el.getAttribute(a) !== s) el.setAttribute(a, s);
      });
    });
    if (host === document.body) {
      if (srcTitle != null) document.title = srcTitle;
      const md = document.querySelector('meta[name="description"]');
      const dsrc = md && md.getAttribute('data-src');
      if (dsrc) md.setAttribute('content', dsrc);
    }
  }

  function apply(root, code) {
    const c = code || cur;
    const host = root || document.body;
    if (!host) return;

    busy = true;
    try {
      if (c === 'zh') { restore(host); return; }
      if (host.nodeType === 3) {
        doTextNode(host, c);
      } else {
        const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, {
          acceptNode(n) {
            const p = n.parentElement;
            if (!p) return NodeFilter.FILTER_REJECT;
            if (SKIP_TAGS[p.tagName]) return NodeFilter.FILTER_REJECT;
            if (p.closest('[data-no-i18n]')) return NodeFilter.FILTER_REJECT;
            return n.nodeValue && n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
          }
        });
        const nodes = [];
        let n;
        while ((n = walker.nextNode())) nodes.push(n);
        nodes.forEach((x) => doTextNode(x, c));

        if (host.querySelectorAll) {
          host.querySelectorAll('[placeholder],[title],[alt],[aria-label]').forEach((el) => doAttrs(el, c));
        }
        if (host === document.body) {
          /* route() 每次都用中文重设 title，趁它还是中文时刷新原文，
             切回 zh 才能还原成当前页面的标题而不是首页标题。 */
          if (document.title && HAS_CJK.test(document.title)) srcTitle = document.title;
          const t = lookup(document.title, c);
          if (t) document.title = t;
          const md = document.querySelector('meta[name="description"]');
          if (md) {
            const src = md.getAttribute('data-src') || md.getAttribute('content');
            if (!md.getAttribute('data-src')) md.setAttribute('data-src', src);
            const v = lookup(src, c);
            if (v) md.setAttribute('content', v);
          }
        }
      }
    } catch (e) {
      /* 翻译失败不能影响主流程 */
    } finally {
      busy = false;
    }
  }

  /* 监听 DOM 变化：页面是运行时拼出来的，不用在每个渲染点手动调 apply */
  let observer = null;
  let queued = false;
  function schedule() {
    if (queued || busy || cur === 'zh') return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (busy) return;
      apply(document.body, cur);
    });
  }

  function observe() {
    if (observer) return;
    observer = new MutationObserver((list) => {
      if (busy || cur === 'zh') return;
      for (const m of list) {
        if (m.type === 'childList' && (m.addedNodes.length || m.removedNodes.length)) { schedule(); return; }
        if (m.type === 'characterData') { schedule(); return; }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  /* ---------------- 语言包加载 ---------------- */
  const loading = {};
  function loadOne(code) {
    if (DICT[code]) return Promise.resolve(true);
    if (loading[code]) return loading[code];
    loading[code] = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'assets/js/lang/' + code + '.js';
      s.onload = () => resolve(!!DICT[code]);
      /* 包缺失不报错，交给回退链 */
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
    return loading[code];
  }

  /* 英文是回退底座：先有 en，非英语语言的缺项才有东西可回退 */
  async function ensure(code) {
    if (code === 'zh') return true;
    await loadOne('en');
    if (code !== 'en') await loadOne(code);
    delete merged[code];
    return true;
  }

  function readStored() {
    try {
      const q = new URLSearchParams(location.search).get('lang');
      if (q && byCode(q).code === q) { localStorage.setItem(LS_KEY, q); return q; }
    } catch (e) { /* file:// 下可能没有 search */ }
    try {
      const v = localStorage.getItem(LS_KEY);
      if (v && byCode(v).code === v) return v;
    } catch (e) { /* 隐私模式 */ }
    return 'zh';
  }

  /* 页面首次渲染前先把语言定下来，避免中文先闪一下 */
  cur = readStored();

  function paintSwitcher() {
    const box = document.getElementById('langPick');
    if (!box) return;
    const now = byCode(cur);
    const lbl = box.querySelector('[data-lang-now]');
    if (lbl) lbl.textContent = now.label;
    const sh = box.querySelector('[data-lang-now-short]');
    if (sh) sh.textContent = now.short;
    box.querySelectorAll('[data-lang-opt]').forEach((a) => {
      a.classList.toggle('on', a.dataset.langOpt === cur);
      a.setAttribute('aria-current', a.dataset.langOpt === cur ? 'true' : 'false');
    });
    box.setAttribute('data-cur', cur);
  }

  async function set(code, opt) {
    const target = byCode(code).code;
    if (target === cur && !(opt && opt.force)) { paintSwitcher(); return; }
    cur = target;
    try { localStorage.setItem(LS_KEY, target); } catch (e) { /* ignore */ }
    /* 地址栏里的 ?lang= 也要跟着改：readStored() 优先读它，
       不改的话「在 ?lang=en 页面切到中文」刷新一次又跳回英文，像没生效。 */
    try {
      const u = new URL(location.href);
      if (u.searchParams.get('lang') !== target) {
        if (target === 'zh') u.searchParams.delete('lang');
        else u.searchParams.set('lang', target);
        history.replaceState(null, '', u.href);
      }
    } catch (e) { /* file:// 或沙箱里可能不允许改 URL，忽略即可 */ }
    const html = document.documentElement;
    html.setAttribute('lang', byCode(target).tag);
    html.setAttribute('data-lang', target);

    await ensure(target);

    /* 换语言就重渲染当前路由：拼出来的句子、下拉里的选项都会重新走一遍 */
    if (window.__rerender) {
      window.__rerender();
    } else {
      location.reload();
    }
    paintSwitcher();
    apply(document.body, cur);

    /* 首屏时 cur 是 zh，ready() 不会挂监听；之后切到别的语言必须补上，
       否则「处理完成」这类运行时才插进 DOM 的卡片永远是中文。 */
    if (cur !== 'zh') observe();
  }

  /* 点空白或按 Esc 关菜单。从 DOM 现取而不是闭包捕获 box：
     header 重建后闭包里的旧 box 已不在文档中，contains 永远为 false 也不会报错，但关不掉新菜单。 */
  function closeAll() {
    document.querySelectorAll('.lang-pick.open').forEach((el) => {
      el.classList.remove('open');
      const t = el.querySelector('[data-lang-toggle]');
      if (t) t.setAttribute('aria-expanded', 'false');
    });
  }

  let docBound = false;
  function bind(headerEl) {
    const box = (headerEl || document).querySelector('#langPick');
    if (!box) return;
    const toggle = box.querySelector('[data-lang-toggle]');
    const openState = (v) => {
      box.classList.toggle('open', v);
      if (toggle) toggle.setAttribute('aria-expanded', v ? 'true' : 'false');
    };
    box.addEventListener('click', (e) => {
      /* 必须用 data-lang-opt：data-lang 在 <html> 上也有，closest 会命中 <html>，
         点击就变成「切换到当前语言」直接 return，菜单永远打不开。 */
      const a = e.target.closest('[data-lang-opt]');
      if (a) {
        e.preventDefault();
        set(a.dataset.langOpt);
        openState(false);
        return;
      }
      if (e.target.closest('[data-lang-toggle]')) {
        e.preventDefault();
        openState(!box.classList.contains('open'));
      }
    });
    /* document 上的监听只挂一次：header 每次重建都会再调 bind，
       重复挂会让一次点击跑 N 遍 openState */
    if (!docBound) {
      docBound = true;
      document.addEventListener('click', (e) => {
        const t = e.target;
        if (!t || !t.closest || !t.closest('#langPick')) closeAll();
      });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });
    }
    paintSwitcher();
  }

  window.I18N = {
    LANGS, DICT, lang: () => cur, byCode, ensure, set, apply, bind, observe,
    t: T, keyOf, lookup,
    ready() {
      const html = document.documentElement;
      html.setAttribute('lang', byCode(cur).tag);
      html.setAttribute('data-lang', cur);
      if (cur !== 'zh') { observe(); apply(document.body, cur); }
    },
    has(code) { return code === 'zh' || !!DICT[code]; }
  };
  window.T = T;

  /* i18n.js 在 body 末尾加载，此时 header 还没渲染，交给 app.js 调 bind */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => window.I18N.ready());
  } else {
    window.I18N.ready();
  }
})();
