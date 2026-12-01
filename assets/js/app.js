/* 路由与站点框架 */
(function () {
  const { $, $$, esc, icon } = U;
  const S = window.SITE;

  /* 导航里的一个板块：鼠标悬停展开该板块的全部工具
     nl-full / nl-short 两套文案，窄屏用短的（整理 / 转换 / 编辑） */
  function navGroup(g) {
    const G = window.GROUPS[g];
    const list = window.groupTools(g);
    return '<div class="nav-drop" data-group="' + g + '">' +
      '<a class="nav-link" href="#/g/' + g + '">' +
        '<span class="nl-full">' + esc(G.name) + '</span>' +
        '<span class="nl-short">' + esc(G.short || G.name) + '</span>' +
        ' <span class="caret">' + icon('chevron', 12) + '</span></a>' +
      '<div class="drop-panel' + (list.length > 10 ? ' wide' : '') + '">' +
        list.map((t) => '<a href="#/tool/' + t.id + '">' + icon(t.icon, 16) + esc(t.name) + '</a>').join('') +
        '<a class="drop-all" href="#/g/' + g + '">查看' + G.name + '全部 ' + list.length + ' 个工具</a>' +
      '</div></div>';
  }

  /* 「全部工具」下拉：三个板块 + 全部 */
  function navDropAll() {
    return '<div class="nav-drop" data-group="all">' +
      '<a class="nav-link" data-nav="all" href="#/tools">' +
        '<span class="nl-full">全部工具</span><span class="nl-short">全部</span>' +
        ' <span class="caret">' + icon('chevron', 12) + '</span></a>' +
      '<div class="drop-panel">' +
        window.GROUP_ORDER.map((g) => {
          const G = window.GROUPS[g];
          return '<a href="#/g/' + g + '">' + icon(G.icon, 16) + esc(G.name) +
            '<em>' + window.groupTools(g).length + '</em></a>';
        }).join('') +
        '<a class="drop-all" href="#/tools">全部 ' + window.TOOLS.length + ' 个工具</a>' +
      '</div></div>';
  }

  /* 语言切换：地球 + 当前语言，点开是四种语言 */
  /* 语言名一律用各自的母语写法（简体中文 / English / हिन्दी / Filipino），
     切到英文后把「简体中文」翻成「Chinese」反而找不到——所以整块标记 data-no-i18n */
  function langHtml() {
    const I = window.I18N;
    if (!I) return '';
    const now = I.byCode(I.lang());
    return '<div class="lang-pick" id="langPick" data-no-i18n>' +
      '<button class="btn-lang" type="button" data-lang-toggle aria-haspopup="listbox" aria-expanded="false">' +
        icon('globe', 15) + '<span data-lang-now>' + esc(now.label) + '</span>' +
        /* 窄屏放不下「Filipino」这么长的语言名，退成 FIL / हिं / 中文 */
        '<span class="lang-short" data-lang-now-short>' + esc(now.short) + '</span>' +
        icon('chevron', 12) +
      '</button>' +
      '<div class="lang-menu" role="listbox">' +
        /* 不能用 data-lang：<html data-lang="zh"> 也带这个属性，
           closest('[data-lang]') 会一路上溯命中 <html>，点击就变成「切换到当前语言」直接 return，
           菜单永远打不开。用独立的 data-lang-opt 把两个语义分开。 */
        I.LANGS.map((l) => '<button type="button" role="option" data-lang-opt="' + l.code + '"' +
          (l.code === now.code ? ' class="on"' : '') + '>' + esc(l.label) + '</button>').join('') +
      '</div></div>';
  }

  function headerHtml() {
    return '<div class="wrap header-inner">' +
      '<a class="logo" href="#/">' +
        '<span class="logo-mark">' + icon('pdf', 18) + '</span>' +
        '<span>' + esc(S.name) + '<small>' + esc(S.nameEn) + '</small></span>' +
      '</a>' +
      '<nav class="main-nav">' +
        window.GROUP_ORDER.map(navGroup).join('') + navDropAll() +
      '</nav>' +
      '<div class="header-search">' + icon('search', 15) +
        '<input id="globalSearch" type="search" placeholder="搜索工具" autocomplete="off">' +
      '</div>' +
      langHtml() +
      '<div class="header-actions">' +
        '<a class="btn btn-ghost btn-sm" href="#" data-demo="login" style="height:36px">登录</a>' +
        '<a class="btn btn-primary btn-sm" href="#/tools" style="height:36px">开始使用</a>' +
      '</div>' +
    '</div>';
  }

  function footerHtml() {
    const col = (g) => {
      const G = window.GROUPS[g];
      const list = window.groupTools(g);
      return '<div class="footer-col"><h5><a href="#/g/' + g + '">' + esc(G.name) + '</a></h5>' +
        list.slice(0, 6).map((t) => '<a href="#/tool/' + t.id + '">' + esc(t.name) + '</a>').join('') +
        (list.length > 6 ? '<a href="#/g/' + g + '">其余 ' + (list.length - 6) + ' 个 →</a>' : '') +
        '</div>';
    };

    return '<div class="wrap">' +
      '<div class="footer-top">' +
        '<div><a class="logo" href="#/"><span class="logo-mark">' + icon('pdf', 18) + '</span>' +
          '<span>' + esc(S.name) + '<small>' + esc(S.nameEn) + '</small></span></a>' +
          '<p class="footer-about">' + esc(S.desc) + '</p>' +
          '<p class="footer-about" style="font-size:12.5px">反馈与建议：' + esc(S.email) + '</p>' +
        '</div>' +
        window.GROUP_ORDER.map(col).join('') +
      '</div>' +
      '<div class="footer-bottom">' +
        '<div>© ' + S.year + ' ' + esc(S.name) + ' · 所有文档处理均在浏览器本地完成' +
          '<div class="footer-note">本页面为个人仿制练习作品，与 iLovePDF 官方无关。</div></div>' +
        '<div class="links">' +
          window.GROUP_ORDER.map((g) => '<a href="#/g/' + g + '">' + esc(window.GROUPS[g].name) + '</a>').join('') +
          '<a href="#" data-info="privacy">隐私</a><a href="#" data-info="terms">条款</a>' +
        '<a href="#/tools">全部工具</a></div>' +
      '</div>' +
    '</div>';
  }

  function mount() {
    const header = document.getElementById('siteHeader');
    header.innerHTML = headerHtml();
    document.getElementById('siteFooter').innerHTML = footerHtml();
    if (window.I18N) window.I18N.bind(header);

    header.addEventListener('click', (e) => {
      const d = e.target.closest('[data-demo]');
      if (!d) return;
      e.preventDefault();
      U.toast('演示站点：所有工具都可以直接使用，不需要注册或登录。', 'info');
    });

    const si = $('#globalSearch');
    si.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const q = si.value.trim();
        location.hash = q ? '#/tools?q=' + encodeURIComponent(q) : '#/tools';
        si.blur();
      }
    });

    document.getElementById('siteFooter').addEventListener('click', (e) => {
      const a = e.target.closest('[data-info]');
      if (!a) return;
      e.preventDefault();
      U.toast(a.dataset.info === 'privacy'
        ? '文件不会离开你的设备，本站在浏览器内完成全部处理，不保存任何文档。'
        : '本站为个人练习作品，可自由使用与修改，请勿用于冒充官方服务。', 'info');
    });

    window.addEventListener('scroll', () => {
      header.classList.toggle('scrolled', window.scrollY > 6);
    }, { passive: true });
  }

  const main = () => document.getElementById('app');

  function route() {
    const raw = location.hash.replace(/^#/, '') || '/';
    const [path, query] = raw.split('?');
    const params = new URLSearchParams(query || '');
    const parts = path.split('/').filter(Boolean);
    const el = main();

    $$('.nav-link').forEach((n) => n.classList.remove('active'));

    if (parts[0] === 'tool' && parts[1]) {
      const t = window.findTool(parts[1]);
      document.title = (t ? t.name + ' · ' : '') + S.name;
      markNav(t);
      PAGES.renderTool(el, parts[1]);
    } else if (parts[0] === 'g' && window.GROUPS[parts[1]]) {
      document.title = window.GROUPS[parts[1]].name + ' · ' + S.name;
      markNav({ group: parts[1] });
      PAGES.renderGroup(el, parts[1]);
    } else if (parts[0] === 'tools') {
      document.title = '全部工具 · ' + S.name;
      markNav({ group: 'all' });
      PAGES.renderAll(el, params.get('q') || '');
    } else {
      document.title = S.name + ' · ' + S.slogan;
      PAGES.renderHome(el);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
    /* 路由换页后立刻翻一次，别等 MutationObserver 的下一帧 */
    if (window.I18N) window.I18N.apply(document.body);
  }

  function markNav(tool) {
    if (!tool) return;
    if (tool.group === 'all') {
      const a = document.querySelector('[data-nav="all"]');
      if (a) a.classList.add('active');
      return;
    }
    const drop = document.querySelector('.nav-drop[data-group="' + tool.group + '"] > .nav-link');
    if (drop) drop.classList.add('active');
  }

  document.addEventListener('DOMContentLoaded', () => {
    mount();
    route();
    window.addEventListener('hashchange', route);
    /* 语言切换后由 I18N 调这个重渲染当前页 */
    window.__rerender = route;
  });
})();
