/* ===========================================================
   页面渲染：首页 / 板块页 / 全部工具 / 各工具工作台
   =========================================================== */
(function () {
  const { $, $$, esc, icon, fmtSize, toast, download } = U;

  const chipStyle = (hue) => 'background:hsl(' + hue + ' 92% 96%);color:hsl(' + hue + ' 74% 44%)';

  /* 支持格式的徽标（工具页头部用） */
  function fmtBadges(t) {
    const ins = (t.inputs || window.UNI.MAIN);
    const extra = ins.length > 4 ? ins.slice(4) : [];
    return '<div class="fmt-tags">' + ins.slice(0, 4).map((k) => {
      const f = window.FORMATS[k] || { label: k, hue: 210 };
      return '<span style="' + chipStyle(f.hue) + '">' + esc(f.label) + '</span>';
    }).join('') + extra.map((k) => {
      const f = window.FORMATS[k] || { label: k, hue: 210 };
      return '<span style="' + chipStyle(f.hue) + '">' + esc(f.label) + '</span>';
    }).join('') + '<i>都能直接拖进来</i></div>';
  }

  function toolCard(t) {
    const io = window.TOOL_IO && window.TOOL_IO[t.id];
    const ioHtml = io
      ? '<div class="io"><b>' + esc(io[0]) + '</b><span>' + icon('arrowRight', 11) + '</span><b class="out">' + esc(io[1]) + '</b></div>'
      : '';
    return '<a class="tool-card" data-tool="' + t.id + '" href="#/tool/' + t.id + '">' +
      '<div class="chip" style="' + chipStyle(t.hue) + '">' + icon(t.icon, 22) + '</div>' +
      '<h3>' + esc(t.name) + '</h3><p>' + esc(t.short) + '</p>' + ioHtml + '</a>';
  }

  /* 三个板块的切换标签 */
  function groupTabs(active) {
    return '<div class="cat-tabs">' +
      window.GROUP_ORDER.map((g) => {
        const G = window.GROUPS[g];
        return '<a class="cat-tab' + (g === active ? ' on' : '') + '" href="#/g/' + g + '">' +
          '<span class="ct-ic" style="' + chipStyle(G.hue) + '">' + icon(G.icon, 15) + '</span>' +
          esc(G.name) + '<b>' + window.groupTools(g).length + '</b></a>';
      }).join('') +
      '<a class="cat-tab' + (active === 'all' ? ' on' : '') + '" href="#/tools">' +
        '全部工具<b>' + window.TOOLS.length + '</b></a>' +
    '</div>';
  }

  /* ---------------- 首页 ---------------- */
  const FEATURED = ['merge', 'split', 'convert', 'compress', 'watermark', 'dewatermark', 'summary', 'compare'];

  function renderHome(main) {
    const featured = FEATURED.map((id) => window.findTool(id)).filter(Boolean);

    main.innerHTML =
      '<section class="hero"><div class="wrap hero-inner">' +
        '<span class="hero-kicker">' + icon('shield', 13) + '全部在你的浏览器里完成</span>' +
        '<h1>PDF、Word、Excel、PPT，<em>一个工具</em>全都能处理</h1>' +
        '<p class="hero-sub">不再是「PDF 只能合并、Word 只能转换」—— ' + window.TOOLS.length + ' 个工具，四种格式随便传，' +
          '还能混着传。合并、拆分、压缩、修复、水印、格式互转、文档对比、智能摘要、保持版式的翻译，' +
          '全部在你自己浏览器的本地完成，文件不出本机。</p>' +
        '<div class="drop-card" id="heroDrop">' +
          '<div class="dz-icon">' + icon('upload', 28) + '</div>' +
          '<h3>把文件拖到这里，或点下面的按钮</h3>' +
          '<p>PDF / Word / Excel / PPT 都行，会自动带你去合适的工具</p>' +
          '<button class="btn btn-primary btn-lg" id="heroPick">选择文件</button>' +
          '<p class="hint">支持 PDF / DOCX / XLSX / PPTX / CSV / 图片 · 不上传、不留存</p>' +
        '</div>' +
        '<div class="hero-badges">' +
          '<span class="hero-badge">' + icon('check', 15) + '四种格式全部支持</span>' +
          '<span class="hero-badge">' + icon('check', 15) + '文件不上传服务器</span>' +
          '<span class="hero-badge">' + icon('check', 15) + window.TOOLS.length + ' 个工具，无需注册</span>' +
        '</div>' +
      '</div></section>' +

      '<div class="wrap" style="margin-top:26px">' + groupTabs('') + '</div>' +

      groupSectionHtml() +
      featuredSectionHtml(featured) +

      '<div class="wrap"><div class="feature-strip">' +
        '<div class="feature"><div class="fic">' + icon('shield', 20) + '</div>' +
          '<div><h4>文件只在你电脑上</h4><p>所有处理都跑在浏览器里，没有上传，也就没有泄露和留存。</p></div></div>' +
        '<div class="feature"><div class="fic">' + icon('bolt', 20) + '</div>' +
          '<div><h4>没有等待队列</h4><p>大文件也不用排队，处理速度取决于你的电脑。</p></div></div>' +
        '<div class="feature"><div class="fic">' + icon('heart', 20) + '</div>' +
          '<div><h4>不要账号</h4><p>打开就能用，没有试用期、没有设备数限制。</p></div></div>' +
      '</div></div>' +

      '<section class="wrap" style="padding:34px 0 20px">' +
        '<div class="promo"><div>' +
          '<span class="promo-badge">' + icon('shield', 13) + '本地处理方案</span>' +
          '<h3>把这套工具箱放在自己的服务器上</h3>' +
          '<p>整套站点是纯静态的，一个目录丢到任何静态托管上就能用。企业内网、离线环境同样适合 —— 文档永远不会离开你们的网络。</p>' +
        '</div><a class="btn btn-primary btn-lg" href="#/g/organize">先试试看</a></div>' +
      '</section>' +

      '<section class="section wrap">' +
        '<div class="section-head"><div><h2>为什么不用在线转换站</h2>' +
          '<p>大多数网站要先把文件传到别人的服务器上，处理完再还给你</p></div></div>' +
        '<div class="why-grid">' +
          featureBlock('1', '上传这一步，本身就是风险', '合同、病历、身份证、财务报表 —— 一旦离开本机，你就失去了对它的控制。') +
          featureBlock('2', '排队与限额', '免费额度、文件大小上限、每日次数，还有处理到一半的广告中断。') +
          featureBlock('3', '这里没有服务器', '本站所有操作都由浏览器内的引擎完成，断网也能继续用。') +
        '</div>' +
      '</section>';

    bindHero();
  }

  /* 首页：三个板块大卡 */
  function groupSectionHtml() {
    return '<section class="section wrap">' +
      '<div class="section-head"><div><h2>三个板块，覆盖所有处理</h2>' +
        '<p>每个板块里的工具都能吃 PDF、Word、Excel、PPT —— 不用先找「我是哪种文件」</p></div>' +
        '<a class="more" href="#/tools">全部 ' + window.TOOLS.length + ' 个工具 ' + icon('arrowRight', 15) + '</a></div>' +
      '<div class="use-grid">' +
      window.GROUP_ORDER.map((g) => {
        const G = window.GROUPS[g];
        const list = window.groupTools(g);
        return '<a class="use-card" href="#/g/' + g + '" style="--g-hue:' + G.hue + '">' +
          '<div class="uc-top"><span class="chip" style="' + chipStyle(G.hue) + '">' + icon(G.icon, 22) + '</span>' +
            '<h3>' + esc(G.name) + '</h3><b>' + list.length + '</b></div>' +
          '<p>' + esc(G.desc) + '</p>' +
          '<div class="uc-cats">' + list.map((t) => '<span>' + esc(t.name) + '</span>').join('') + '</div>' +
          '<span class="uc-go">进入这个板块 ' + icon('arrowRight', 13) + '</span></a>';
      }).join('') +
      '</div></section>';
  }

  function featuredSectionHtml(tools) {
    return '<section class="section wrap">' +
      '<div class="section-head"><div><h2>用得最多的几个</h2>' +
        '<p>点进去就能用，不需要注册</p></div>' +
        '<a class="more" href="#/tools">看全部 ' + icon('arrowRight', 15) + '</a></div>' +
      '<div class="tool-grid">' + tools.map(toolCard).join('') + '</div></section>';
  }

  function featureBlock(n, title, text) {
    return '<div class="tool-card" style="cursor:default">' +
      '<div class="chip" style="' + chipStyle(12) + ';font-weight:800;font-size:15px">' + n + '</div>' +
      '<h3>' + esc(title) + '</h3><p>' + esc(text) + '</p></div>';
  }

  /* 首页拖拽：按文件类型带去合适的工具 */
  function bindHero() {
    const drop = $('#heroDrop');
    if (!drop) return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.docx,.xlsx,.pptx,.csv,.txt,image/*';
    input.multiple = true;

    const go = (files) => {
      if (!files || !files.length) return;
      const k = window.UNI.kindOf(files[0]);
      const target = k === 'img' ? 'image2pdf' : k === 'pdf' ? 'merge' : 'convert';
      window.__pendingFiles = files;
      location.hash = '#/tool/' + target;
    };

    input.onchange = () => go(input.files);
    drop.addEventListener('click', (e) => {
      if (e.target.closest('button')) input.click();
    });
    $('#heroPick').addEventListener('click', (e) => { e.stopPropagation(); input.click(); });

    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => {
      e.preventDefault(); drop.classList.add('over');
    }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => {
      e.preventDefault(); if (ev === 'dragleave' && drop.contains(e.relatedTarget)) return;
      drop.classList.remove('over');
    }));
    drop.addEventListener('drop', (e) => go(e.dataTransfer.files));
  }

  /* ---------------- 全部工具（按板块分组） ---------------- */
  function renderAll(main, query) {
    const q = (query || '').trim().toLowerCase();
    let list = window.TOOLS;
    if (q) {
      list = list.filter((t) => {
        const G = window.GROUPS[t.group] || {};
        return (t.name + t.short + t.desc + t.id + ' ' + (G.name || ''))
          .toLowerCase().includes(q);
      });
    }

    let html = '<section class="section wrap" style="padding-top:34px">' +
      '<div class="section-head"><div><h2>' + (q ? '搜索结果：' + esc(q) : '全部工具') + '</h2>' +
      '<p>' + (q
        ? list.length + ' 个匹配的工具 · 每个都支持 PDF / Word / Excel / PPT'
        : list.length + ' 个工具，分三个板块 · 每个都支持 PDF / Word / Excel / PPT') +
      '</p></div></div>' +
      groupTabs(q ? '' : 'all');

    if (!list.length) {
      html += '<div class="dropzone" style="cursor:default;margin-top:26px"><h3>没有找到相关工具</h3>' +
        '<p>换个关键词试试，比如「合并」「水印」「转换」「摘要」「Word」</p></div>';
    } else {
      html += window.GROUP_ORDER.map((g) => {
        const items = list.filter((t) => t.group === g);
        if (!items.length) return '';
        const G = window.GROUPS[g];
        return '<div class="gblock">' +
          '<div class="gblock-head">' +
            '<span class="g-ic" style="' + chipStyle(G.hue) + '">' + icon(G.icon, 20) + '</span>' +
            '<div class="g-txt"><h2><a href="#/g/' + g + '">' + esc(G.name) + '</a></h2>' +
              '<p>' + esc(G.desc) + '</p></div>' +
            '<a class="g-more" href="#/g/' + g + '">' + items.length + ' 个工具 ' + icon('arrowRight', 13) + '</a>' +
          '</div>' +
          '<div class="tool-grid">' + items.map(toolCard).join('') + '</div></div>';
      }).join('');
    }
    html += '</section>';
    main.innerHTML = html;
  }

  /* ---------------- 板块页 ---------------- */
  function renderGroup(main, key) {
    const G = window.GROUPS[key];
    if (!G) { location.hash = '#/tools'; return; }
    const list = window.groupTools(key);

    let body = '<section class="cat-hero" style="--cat-hue:' + G.hue + '"><div class="wrap">' +
      '<div class="crumbs"><a href="#/">首页</a><span class="sep">/</span>' +
        '<a href="#/tools">全部工具</a><span class="sep">/</span><span>' + esc(G.name) + '</span></div>' +
      '<div class="cat-head">' +
        '<div class="cat-icon" style="' + chipStyle(G.hue) + '">' + icon(G.icon, 30) + '</div>' +
        '<div><h1>' + esc(G.name) + '</h1><p>' + esc(G.lead || G.desc) + '</p></div>' +
      '</div>' + groupTabs(key) + '</div></section>';

    body += '<section class="section wrap" style="padding-top:30px">';
    body += '<div class="tool-grid">' + list.map(toolCard).join('') + '</div>';

    body += '<div class="cat-tip" style="margin-top:30px"><div class="fic">' + icon('bolt', 18) + '</div>' +
      '<div><b>四种格式都能直接拖进来。</b> 非 PDF 的文件会先按原样排成 PDF 再处理，页面尺寸、' +
      '文字位置和表格结构都保持原样；需要别的格式时再去「<a href="#/g/convert">格式转换</a>」转一次即可。</div></div>';

    body += '<div class="cat-tip cross"><div class="fic">' + icon('shield', 18) + '</div>' +
      '<div><b>全部在浏览器里完成。</b> 除了 OCR 首次需要下载识别模型，其余处理都在你的设备上跑完；' +
      '断网、内网、飞机上一样能用，关掉页面文件就消失了。</div></div>';

    body += '</section>';
    main.innerHTML = body;
  }

  /* ===========================================================
     每个工具的参数表单（声明式）
     type: text | password | number | select | seg | range | switch | color, image | note
     =========================================================== */
  const PAPER = [['A4', 'A4（210 × 297）'], ['A3', 'A3（297 × 420）'], ['Letter', 'Letter']];

  /* 可选输出格式的显示名与一句话代价说明 */
  const OUT_LABEL = {
    pdf:  'PDF 文档（.pdf）',
    docx: 'Word 文档（.docx）',
    xlsx: 'Excel 工作簿（.xlsx）',
    pptx: 'PPT 演示文稿（.pptx）',
    jpg:  'JPG 图片（逐页）',
    png:  'PNG 图片（逐页）',
    txt:  '纯文本（.txt）',
    md:   'Markdown（.md）',
    csv:  'CSV 表格（.csv）',
    same: '与原文件相同（最保真）'
  };
  const OUT_TAG = {
    pdf: 'PDF', docx: 'Word', xlsx: 'Excel', pptx: 'PPT',
    jpg: 'JPG', png: 'PNG', txt: 'TXT', md: 'Markdown', csv: 'CSV'
  };

  /* 有多个可选输出时，自动在选项区最前面加一个「输出格式」
     默认值：优先「与原文件相同」，其次工具声明的 output，最后第一个 */
  function outField(t) {
    const list = t.outputs || [];
    if (list.length < 2) return null;
    let def = list[0];
    if (list.indexOf('same') >= 0) def = 'same';
    else if (list.indexOf(t.output) >= 0) def = t.output;
    return {
      k: 'out', type: 'select', label: '输出格式', def: def,
      options: list.map((k) => [k, OUT_LABEL[k] || k]),
      hint: '处理过程本身在 PDF 上完成，完成后按你选的格式再转一次；非 PDF 目标要重新排版，复杂版式可能略有出入'
    };
  }

  /* 工具有效的表单字段 = 自动补的「输出格式」+ 自己声明的选项 */
  function specOf(t) {
    const own = SPEC[t.id] || [];
    if (!t) return own;
    const f = outField(t);
    return f ? [f].concat(own) : own;
  }

  const POS9 = [
    ['top-left', '左上'], ['top-center', '顶部居中'], ['top-right', '右上'],
    ['middle-left', '左侧居中'], ['middle-center', '正中'], ['middle-right', '右侧居中'],
    ['bottom-left', '左下'], ['bottom-center', '底部居中'], ['bottom-right', '右下']
  ];

  const SPEC = {
    /* ==================== 整理与优化 ==================== */
    merge: [
      { k: 'note', type: 'note', text: '按列表里的顺序拼接。Word / Excel / PPT 会先各自排成 PDF 再拼进来，每份文件的页面尺寸保持原样。' }
    ],
    split: [
      { k: 'mode', type: 'seg', label: '拆分方式', def: 'each', options: [['each', '每一页一个文件'], ['ranges', '按页码范围']] },
      { k: 'ranges', type: 'text', label: '页码范围', def: '1-3', placeholder: '例如 1-3,5,8-10', hint: '用逗号分隔多段，短横线表示连续范围', show: (o) => o.mode === 'ranges' },
      { k: 'note', type: 'note', text: 'Word / Excel / PPT 会先排成 PDF 再按页拆，拆出来的都是单页 PDF。' }
    ],
    organize: [],
    rotate: [
      { k: 'angle', type: 'seg', label: '旋转角度', def: '90', options: [['90', '顺时针 90°'], ['180', '180°'], ['270', '逆时针 90°']] },
      { k: 'pages', type: 'text', label: '作用页码范围', placeholder: '留空表示全部页面，例如 1,3-5', hint: '留空 = 所有页面' }
    ],
    compress: [
      { k: 'mode', type: 'select', label: '压缩方式', def: 'lossless', options: [['lossless', '结构优化（推荐 · 文字仍可选中）'], ['raster', '强力压缩（重新栅格化，体积最小）']], hint: '强力压缩会把页面转成图片，文字将无法选中' },
      { k: 'quality', type: 'select', label: '图片质量', def: '0.6', options: [['0.45', '较小（45%）'], ['0.6', '均衡（60%）'], ['0.78', '较清晰（78%）']], hint: '仅对强力压缩有效' },
      { k: 'dpi', type: 'select', label: '渲染分辨率', def: '120', options: [['96', '96 DPI（屏幕）'], ['120', '120 DPI（推荐）'], ['150', '150 DPI（打印）']] },
      { k: 'note', type: 'note', text: 'Word / Excel / PPT 只会重新整理内部的压缩包（结构优化），不需要也不会把页面栅格化，输出仍是原格式。' }
    ],
    repair: [
      { k: 'note', type: 'note', text: 'PDF 先按原结构逐页重建，文字仍可选中；结构损坏严重时改为逐页高清图像重建，体积会变大但内容还在。Word / Excel / PPT 会跳过损坏的内部条目重新打包。' }
    ],

    /* ==================== 格式转换 ==================== */
    convert: [
      { k: 'target', type: 'select', label: '转换成', def: 'docx', options: [
        ['docx', 'Word 文档（.docx）'], ['pdf', 'PDF 文档'], ['xlsx', 'Excel 工作簿（.xlsx）'],
        ['pptx', 'PPT 演示文稿（.pptx）'], ['jpg', 'JPG 图片（逐页）'], ['png', 'PNG 图片（逐页）'],
        ['txt', '纯文本（.txt）'], ['csv', 'CSV 表格（.csv）']
      ], hint: '源文件是什么格式都行，这里只决定输出成什么' },
      { k: 'page', type: 'select', label: '纸张', def: 'A4', options: PAPER, show: (o) => o.target === 'pdf' || o.target === 'docx' },
      { k: 'orientation', type: 'select', label: '方向', def: 'portrait', options: [['portrait', '纵向'], ['landscape', '横向']], show: (o) => o.target === 'pdf' },
      { k: 'keepPages', type: 'switch', label: '按原分页断开', def: true, hint: '每页另起一页，方便对照', show: (o) => o.target === 'docx' },
      { k: 'header', type: 'switch', label: '首行作为标题行', def: false, show: (o) => o.target === 'xlsx' || o.target === 'csv' },
      { k: 'dpi', type: 'select', label: '图片清晰度', def: '150', options: [['96', '96 DPI（网页）'], ['150', '150 DPI（常用）'], ['300', '300 DPI（印刷级，较慢）']], show: (o) => o.target === 'jpg' || o.target === 'png' },
      { k: 'note', type: 'note', text: 'PDF 转 Word / Excel 是按文字坐标重建的，版式越规整还原越准；扫描件请先用 OCR 识别。' }
    ],
    'to-image': [
      { k: 'format', type: 'seg', label: '图片格式', def: 'jpg', options: [['jpg', 'JPG'], ['png', 'PNG']] },
      { k: 'dpi', type: 'select', label: '清晰度', def: '150', options: [['96', '96 DPI（网页）'], ['150', '150 DPI（常用）'], ['300', '300 DPI（印刷级，较慢）']] },
      { k: 'quality', type: 'select', label: 'JPG 质量', def: '0.92', options: [['0.8', '80%'], ['0.92', '92%（推荐）'], ['1', '100%']] },
      { k: 'note', type: 'note', text: '每一页导出一张图，多页自动打包成 ZIP。Word / Excel / PPT 会先排成 PDF 再逐页渲染。' }
    ],
    'to-text': [
      { k: 'format', type: 'seg', label: '导出格式', def: 'txt', options: [['txt', 'TXT 纯文本'], ['md', 'Markdown']] },
      { k: 'pageMark', type: 'switch', label: '保留分页标记', def: true, hint: '在每页开头写上「第 N 页」' },
      { k: 'note', type: 'note', text: 'Word 保留段落结构，Excel 按行列用制表符分隔，PPT 按页分段。扫描件读不到文字时用「文字识别」。' }
    ],
    'table-csv': [
      { k: 'delim', type: 'select', label: '分隔符', def: 'comma', options: [['comma', '逗号 ,'], ['semicolon', '分号 ;'], ['tab', '制表符']] },
      { k: 'sheets', type: 'seg', label: '导出范围', def: 'first', options: [['first', '仅第一个工作表'], ['all', '所有工作表（打包 ZIP）']], hint: 'Excel 有多张表时生效' },
      { k: 'bom', type: 'switch', label: '带 UTF-8 BOM', def: true, hint: '关掉后 Excel 可能显示乱码' },
      { k: 'note', type: 'note', text: 'PDF 会先按文字坐标还原成表格再导出；版式越规整还原越准，扫描件请先用 OCR。' }
    ],
    image2pdf: [
      { k: 'pageSize', type: 'select', label: '页面尺寸', def: 'fit', options: [['fit', '跟随图片尺寸'], ['a4', '统一 A4']] },
      { k: 'orientation', type: 'select', label: '方向', def: 'auto', options: [['auto', '自动'], ['portrait', '纵向'], ['landscape', '横向']], hint: '选 A4 时生效' },
      { k: 'margin', type: 'range', label: '页边距', def: 24, min: 0, max: 72, step: 4, unit: 'pt', hint: '留白越多，图片越小' }
    ],

    /* ==================== 编辑与增强 ==================== */
    watermark: [
      { k: 'text', type: 'text', label: '水印文字', def: '内部资料 请勿外传', hint: '支持中文，最长 40 字', wide: true },
      { k: 'size', type: 'range', label: '字号', def: 34, min: 10, max: 90, step: 2, unit: 'pt' },
      { k: 'opacity', type: 'range', label: '不透明度', def: 18, min: 4, max: 100, step: 2, unit: '%' },
      { k: 'angle', type: 'range', label: '旋转角度', def: 45, min: -90, max: 90, step: 5, unit: '°' },
      { k: 'color', type: 'color', label: '颜色', def: '#d92d20' },
      { k: 'position', type: 'select', label: '位置', def: 'center', options: [['center', '居中'], ['top', '顶部'], ['bottom', '底部'], ['left', '左侧'], ['right', '右侧']], hint: '平铺开启时忽略' },
      { k: 'tile', type: 'switch', label: '平铺成防伪底纹', def: true },
      { k: 'note', type: 'note', text: 'Word / Excel / PPT 会先按原样排成 PDF 再加，版式不走样，输出为 PDF。' }
    ],
    dewatermark: [
      { k: 'text', type: 'text', label: '水印文字', def: '', placeholder: '留空 = 自动检测重复文字', hint: '只记得几个字也行，包含即匹配', wide: true },
      { k: 'sample', type: 'switch', label: '自动取页面底色', def: true },
      { k: 'color', type: 'color', label: '遮盖颜色', def: '#ffffff' },
      { k: 'pad', type: 'range', label: '覆盖外扩', def: 1.2, min: 0, max: 8, step: 0.4, unit: 'pt', hint: '字被切一半就把它调大一点' }
    ],
    number: [
      { k: 'format', type: 'select', label: '页码格式', def: 'n-of-total', options: [['n', '1'], ['n-of-total', '1 / N'], ['page-n', '第 1 页'], ['page-n-of-total', '第 1 页 / 共 N 页'], ['dash', '- 1 -']] },
      { k: 'position', type: 'select', label: '位置', def: 'bottom-center', options: [['bottom-center', '底部居中'], ['bottom-right', '底部右侧'], ['bottom-left', '底部左侧'], ['top-center', '顶部居中'], ['top-right', '顶部右侧'], ['top-left', '顶部左侧']] },
      { k: 'start', type: 'number', label: '起始页码', def: 1, min: 1, hint: '会从这一页开始编号' },
      { k: 'size', type: 'range', label: '字号', def: 11, min: 7, max: 24, step: 1, unit: 'pt' },
      { k: 'margin', type: 'range', label: '距边距', def: 28, min: 10, max: 72, step: 2, unit: 'pt' },
      { k: 'color', type: 'color', label: '颜色', def: '#4b5563' },
      { k: 'skipFirst', type: 'switch', label: '第一页不显示页码', def: false }
    ],
    editdoc: [
      { k: 'kind', type: 'seg', label: '叠加什么', def: 'text', options: [['text', '文字'], ['image', '图片'], ['box', '遮盖色块']] },
      { k: 'text', type: 'text', label: '文字内容', def: '', placeholder: '要写在页面上的字', wide: true, show: (o) => o.kind === 'text' },
      { k: 'size', type: 'range', label: '字号', def: 16, min: 8, max: 60, step: 1, unit: 'pt', show: (o) => o.kind === 'text' },
      { k: 'image', type: 'image', label: '选择图片', show: (o) => o.kind === 'image' },
      { k: 'color', type: 'color', label: '颜色', def: '#111827', show: (o) => o.kind !== 'image' },
      { k: 'widthPct', type: 'range', label: '宽度', def: 30, min: 5, max: 100, step: 1, unit: '%', hint: '占页面宽度的比例', show: (o) => o.kind !== 'text' },
      { k: 'heightPct', type: 'range', label: '高度', def: 8, min: 2, max: 60, step: 1, unit: '%', show: (o) => o.kind === 'box' },
      { k: 'pages', type: 'select', label: '加到哪一页', def: 'first', options: [['first', '第一页'], ['last', '最后一页'], ['custom', '指定页'], ['all', '所有页']] },
      { k: 'pageNo', type: 'number', label: '页码', def: 1, min: 1, show: (o) => o.pages === 'custom' },
      { k: 'position', type: 'select', label: '位置', def: 'top-left', options: POS9 },
      { k: 'note', type: 'note', text: '叠加层写在新文件里，原文档内容不会被改写。想加多处内容，重复执行几次即可；非 PDF 输入会先排成 PDF。' }
    ],
    ocr: [
      { k: 'lang', type: 'select', label: '识别语言', def: 'chi_sim+eng', options: [['chi_sim+eng', '中文 + 英文（推荐）'], ['chi_sim', '仅中文'], ['eng', '仅英文']] },
      { k: 'pages', type: 'text', label: '识别页码', def: '', placeholder: '留空 = 全部页面，例如 1-3,5', hint: '页数多时可以先试一页看看效果' },
      { k: 'note', type: 'note', text: '识别引擎在本机运行，只有语言模型第一次会从 CDN 下载（约 10–20 MB），之后可离线使用。图片可以直接拖进来识别。' }
    ],
    summary: [
      { k: 'len', type: 'seg', label: '摘要长度', def: 'medium', options: [['short', '简短'], ['medium', '适中'], ['long', '详细']] },
      { k: 'note', type: 'note', text: '抽取式摘要：只挑原文里最重要的句子，不改写也不编造，每一句都能回到原文核对。四种格式都能直接摘要。' }
    ],
    translate: [
      { k: 'dir', type: 'seg', label: '翻译方向', def: 'zh2en', options: [['zh2en', '中文 → 英文'], ['en2zh', '英文 → 中文']] },
      { k: 'engine', type: 'select', label: '翻译引擎', def: 'auto', options: [['auto', '在线优先，失败自动用本地词库'], ['online', '只用在线接口'], ['offline', '只用本地词库（完全离线）']] },
      { k: 'note', type: 'note', text: '译文按原来的字号、位置与段落样式重排，原文会被同色块覆盖。在线引擎只发送待翻译的文字，文件本身不上传。' }
    ],
    compare: [
      { k: 'note', type: 'note', text: '按你选的顺序两两对比（第 1 份对第 2 份，第 2 份对第 3 份），两份文件的格式可以不同。段落对齐后再做词级比对，同时列出字号、加粗、对齐与缩进的变化。' }
    ]
  };

  /* ---------------- 表单渲染 ---------------- */
  function fieldHtml(f) {
    const id = 'f_' + f.k;
    let inner = '';
    if (f.type === 'seg') {
      inner = '<div class="seg" data-k="' + f.k + '">' + f.options.map((o) =>
        '<button type="button" data-val="' + o[0] + '"' + (o[0] === f.def ? ' class="on"' : '') + '>' + o[1] + '</button>').join('') + '</div>';
    } else if (f.type === 'select') {
      inner = '<select class="select" id="' + id + '">' + f.options.map((o) =>
        '<option value="' + o[0] + '"' + (String(o[0]) === String(f.def) ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>';
    } else if (f.type === 'text' || f.type === 'password' || f.type === 'number') {
      const t = f.type === 'number' ? 'number' : f.type === 'password' ? 'password' : 'text';
      inner = '<input class="input" id="' + id + '" type="' + t + '" value="' + esc(f.def == null ? '' : f.def) + '"' +
        (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : '') +
        (f.min != null ? ' min="' + f.min + '"' : '') + (f.max != null ? ' max="' + f.max + '"' : '') + '>';
    } else if (f.type === 'range') {
      inner = '<div class="range-row"><input type="range" id="' + id + '" min="' + f.min + '" max="' + f.max +
        '" step="' + (f.step || 1) + '" value="' + f.def + '">' +
        '<span class="range-val" id="' + id + '_v">' + f.def + (f.unit || '') + '</span></div>';
    } else if (f.type === 'switch') {
      inner = '<label class="switch"><input type="checkbox" id="' + id + '"' + (f.def ? ' checked' : '') +
        '><span class="track"></span><span>' + esc(f.label) + '</span></label>';
    } else if (f.type === 'color') {
      inner = '<input class="input" type="color" id="' + id + '" value="' + esc(f.def || '#000000') + '">';
    } else if (f.type === 'image') {
      inner = '<div class="img-pick"><button type="button" class="btn btn-ghost btn-sm" data-img-pick>选择图片</button>' +
        '<div class="img-prev" data-img-prev>未选择</div></div>';
    } else if (f.type === 'note') {
      return '<div class="field note" data-field="' + f.k + '">' + icon('shield', 15) + '<span>' + esc(f.text) + '</span></div>';
    }

    const isSwitch = f.type === 'switch';
    return '<div class="field' + (f.wide ? ' wide' : '') + (isSwitch ? ' field-switch' : '') +
      '" data-field="' + f.k + '"' + (f.show ? ' hidden' : '') + '>' +
      (isSwitch ? '' : '<label' + (f.type === 'seg' ? ' style="margin-bottom:8px"' : '') + '>' + esc(f.label) +
        (f.unit && f.type === 'range' ? '' : '') + '</label>') +
      inner +
      (f.hint ? '<div class="hintline">' + esc(f.hint) + '</div>' : '') + '</div>';
  }

  function optionsHtml(t) {
    const spec = specOf(t);
    if (!spec.length) return '';
    return '<div class="options"><div class="options-title">选项</div><div class="opt-grid">' +
      spec.map(fieldHtml).join('') + '</div></div>';
  }

  /* ===========================================================
     工具页
     =========================================================== */
  function renderTool(main, id) {
    const t = window.findTool(id);
    if (!t) { location.hash = '#/tools'; return; }
    const G = window.GROUPS[t.group] || {};

    main.innerHTML =
      '<section class="tool-page wrap">' +
        '<div class="crumbs"><a href="#/">首页</a><span class="sep">/</span>' +
          '<a href="#/g/' + t.group + '">' + esc(G.name || '工具') + '</a><span class="sep">/</span>' +
          '<span>' + esc(t.name) + '</span></div>' +
        '<div class="tool-head">' +
          '<div class="chip" style="' + chipStyle(t.hue) + '">' + icon(t.icon, 26) + '</div>' +
          '<div><h1>' + esc(t.name) + '</h1><p>' + esc(t.desc || t.short) + '</p>' + fmtBadges(t) + '</div>' +
        '</div>' +
        '<div class="workspace" id="ws">' +
          '<div class="ws-body" id="wsBody"></div>' +
          '<div class="ws-foot" id="wsFoot" style="display:none">' +
            '<div class="summary" id="wsSummary"></div>' +
            '<div class="foot-actions"><button class="btn btn-ghost" id="wsReset">清空</button>' +
            '<button class="btn btn-primary" id="wsRun">' + esc(t.actionLabel || '开始') + '</button></div>' +
          '</div>' +
        '</div>' +
        '<div class="section" style="padding:38px 0 0">' +
          '<div class="section-head"><div><h2 style="font-size:19px">相关工具</h2>' +
          '<p>这些也能帮上忙</p></div></div>' +
          '<div class="tool-grid">' + related(t).map(toolCard).join('') + '</div>' +
        '</div>' +
      '</section>';

    new ToolSession(t).start();
  }

  /* 相关工具：同板块优先，再补同板块之外的，保证四个 */
  function related(t) {
    const same = window.TOOLS.filter((x) => x.id !== t.id && x.group === t.group);
    const other = window.TOOLS.filter((x) => x.id !== t.id && x.group !== t.group);
    const pick = same.concat(other);
    /* 把「进 → 出」相近的排前面：输出格式相同的优先 */
    pick.sort((a, b) => (b.output === t.output ? 1 : 0) - (a.output === t.output ? 1 : 0));
    return pick.slice(0, 4);
  }

  /* ===========================================================
     工具会话
     —— 输入格式统一交给 UNI 判断，非 PDF 先转 PDF 再处理
     =========================================================== */
  const KIND_LABEL = {
    pdf:  'PDF 文件',
    docx: 'Word 文档（.docx）',
    xlsx: 'Excel 工作簿（.xlsx）',
    pptx: 'PowerPoint 演示文稿（.pptx）',
    csv:  'CSV / 文本文件',
    txt:  '文本文件（.txt）',
    img:  '图片（JPG / PNG / WebP）'
  };
  const KIND_BADGE = { pdf: 'PDF', docx: 'DOC', xlsx: 'XLS', pptx: 'PPT', csv: 'CSV', txt: 'TXT', img: 'IMG' };
  const KIND_HINT = {
    pdf:  '文件只在本地处理，不会上传',
    docx: '支持 .docx；老的 .doc 请先另存为 .docx',
    xlsx: '支持 .xlsx；老的 .xls 请先另存为 .xlsx',
    pptx: '支持 .pptx；老的 .ppt 请先另存为 .pptx',
    csv:  '自动识别分隔符，支持 UTF-8',
    txt:  'UTF-8 编码最稳，GBK 也能读',
    img:  '多张图片会按顺序合成'
  };

  /* 该工具收哪几种格式 */
  /* allKinds：所有能识别的格式都收（格式转换这类「源文件是什么都行」的工具）。
     以前 convert 只按默认 MAIN4 放行，文案写着支持图片/文本/CSV，传进去却被拒。 */
  function inputKinds(t) {
    if (t && t.allKinds) return ['pdf', 'docx', 'xlsx', 'pptx', 'csv', 'txt', 'img'];
    return (t && t.inputs) || window.UNI.MAIN;
  }

  /* 一个描述「这个工具收什么」的文案 */
  function inputLabel(t) {
    if (t && t.allKinds) return 'PDF / Word / Excel / PPT / CSV / 文本 / 图片 文件';
    const ks = inputKinds(t);
    if (ks.length >= 4) return 'PDF / Word / Excel / PPT 文件';
    return ks.map((k) => window.UNI.label(k)).join(' / ') + ' 文件';
  }

  function ToolSession(tool) {
    this.t = tool;
    this.kinds = inputKinds(tool);
    this.files = [];
    this.fileKinds = [];
    this.pageCounts = [];
    this.state = {};
    this.extra = {};
    this.body = $('#wsBody');
    this.foot = $('#wsFoot');
    this.summary = $('#wsSummary');
    this.runBtn = $('#wsRun');
    this.resetBtn = $('#wsReset');
  }

  ToolSession.prototype.start = function () {
    const self = this;
    this.runBtn.onclick = () => self.run();
    this.resetBtn.onclick = () => self.reset();

    if (window.__pendingFiles && window.__pendingFiles.length && this.accepted(window.__pendingFiles[0])) {
      const pf = window.__pendingFiles;
      window.__pendingFiles = null;
      this.addFiles(pf);
      return;
    }
    window.__pendingFiles = null;
    this.renderUpload();
  };

  ToolSession.prototype.reset = function () {
    this.files = [];
    this.fileKinds = [];
    this.pageCounts = [];
    this.state = {};
    this.extra = {};
    this.foot.style.display = 'none';
    this.renderUpload();
  };

  ToolSession.prototype.renderUpload = function () {
    const self = this;
    const multiple = !!this.t.multi;
    const label = inputLabel(this.t);
    const hint = multiple
      ? '可以一次选多个文件，之后还能拖动调整顺序'
      : '四种格式都能直接传；不是 PDF 的会先按原样排成 PDF 再处理';

    this.body.innerHTML =
      '<div class="dropzone" id="dz">' +
        '<div class="dz-icon">' + icon('upload', 24) + '</div>' +
        '<h3>选择 ' + esc(label) + '，或拖到这里</h3>' +
        '<p>' + esc(hint) + '</p>' +
        '<span class="or">— 或者 —</span>' +
        '<div style="margin-top:14px"><button class="btn btn-primary" id="pickBtn">选择文件</button></div>' +
      '</div>';

    const dz = $('#dz');
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = window.UNI.acceptOf(this.kinds) + ',.csv,.txt,.tsv,image/*';
    input.multiple = multiple;
    input.style.display = 'none';
    document.querySelectorAll('input[data-picker]').forEach((n) => n.remove());
    input.dataset.picker = '1';
    document.body.appendChild(input);

    $('#pickBtn').onclick = (e) => { e.stopPropagation(); input.click(); };
    dz.addEventListener('click', () => input.click());
    input.onchange = () => { self.addFiles(Array.from(input.files || [])); input.value = ''; input.remove(); };

    ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => {
      e.preventDefault(); dz.classList.add('dragover');
    }));
    ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => {
      e.preventDefault(); dz.classList.remove('dragover');
    }));
    dz.addEventListener('drop', (e) => {
      const fs = Array.from(e.dataTransfer.files || []);
      if (fs.length) self.addFiles(fs);
    });
    this.dz = dz;
  };

  /* 能不能收：看 UNI 判出来的格式在不在 tool.inputs 里 */
  ToolSession.prototype.accepted = function (file) {
    const k = window.UNI.kindOf(file);
    if (!k) return false;
    const allow = !!this.t.allKinds;
    return allow || this.kinds.indexOf(k) !== -1;
  };

  ToolSession.prototype.addFiles = async function (files) {
    const self = this;
    const ok = files.filter((f) => self.accepted(f));
    if (!ok.length) {
      const bad = files[0];
      toast('这个工具收 ' + inputLabel(this.t) + '，' + (bad ? bad.name + ' 不是' : '换一个试试'), 'error');
      return;
    }
    if (!this.t.multi) { this.files = [ok[0]]; }
    else { this.files = this.files.concat(ok); }
    this.fileKinds = this.files.map((f) => window.UNI.kindOf(f) || 'pdf');

    this.body.innerHTML = '<div class="progress-wrap"><div class="spinner"></div><p>正在读取文件…</p></div>';
    this.pageCounts = [];
    this.errMsg = null;

    const allowBroken = this.t.id === 'repair';
    for (let i = 0; i < this.files.length; i++) {
      try {
        this.pageCounts[i] = await window.UNI.pagesOf(this.files[i]);
      } catch (e) {
        this.pageCounts[i] = 0;
        this.errMsg = e && e.message;
      }
    }

    if (!allowBroken) {
      const bad = this.files.filter((f, i) => !this.pageCounts[i]);
      if (bad.length) {
        toast(this.errMsg || (bad[0].name + ' 无法读取，可能已损坏或被加密'), 'error');
        const keep = this.files.map((f, i) => i).filter((i) => this.pageCounts[i]);
        this.files = keep.map((i) => this.files[i]);
        this.fileKinds = keep.map((i) => this.fileKinds[i]);
        this.pageCounts = keep.map((i) => this.pageCounts[i]);
        if (!this.files.length) { this.renderUpload(); return; }
      }
    }

    if (this.t.id === 'organize') this.renderOrganize();
    else this.renderReady();
  };

  ToolSession.prototype.renderReady = function () {
    const self = this;
    const t = this.t;
    const totalPages = this.pageCounts.reduce((a, b) => a + b, 0);
    const totalSize = this.files.reduce((a, f) => a + f.size, 0);
    const sortable = !!t.multi && this.files.length > 1;
    const showPreview = this.files.length === 1;

    this.body.innerHTML =
      '<div class="file-list" id="fileList">' +
        this.files.map((f, i) => {
          const k = this.fileKinds[i] || 'pdf';
          const unit = k === 'pptx' ? ' 张幻灯片 · ' : ' 页 · ';
          return '<div class="file-row" data-sortable data-i="' + i + '" draggable="' + (sortable ? 'true' : 'false') + '">' +
            (sortable ? '<span class="grip">' + icon('grip', 16) + '</span>' : '') +
            '<div class="fi fi-' + k + '">' + (KIND_BADGE[k] || 'DOC') + '</div>' +
            '<div class="fmeta"><div class="fname" data-no-i18n>' + esc(f.name) + '</div>' +
              '<div class="fsub">' + (this.pageCounts[i] ? this.pageCounts[i] + unit : '') +
              fmtSize(f.size) + '</div></div>' +
            '<div class="fops"><button class="icon-btn danger" data-del="' + i + '" title="移除">' + icon('close', 16) + '</button></div>' +
          '</div>';
        }).join('') +
      '</div>' +
      (t.multi ? '<div style="margin-top:12px"><button class="btn btn-ghost btn-sm" id="addMore">+ 继续添加</button>' +
        (sortable ? '<span style="font-size:12px;color:#9aa1ad;margin-left:10px">拖动左侧把手可以调整顺序</span>' : '') +
        '</div>' : '') +
      (showPreview ? '<div id="previewSlot" class="preview-slot" data-no-i18n></div>' : '') +
      optionsHtml(t);

    this.foot.style.display = 'flex';
    /* 原来数字夹在 <b> 里，文本节点被切成「共」「个文件 ·」「页 · 190.5 KB」，
       键跟着后缀一起跑，英文下永远对不上。整句走 T()，再把数字包回 <b>。 */
    const footLine = window.T
      ? window.T(totalPages ? '共 {n} 个文件 · {n} 页' : '共 {n} 个文件', this.files.length, totalPages)
      : (totalPages ? '共 ' + this.files.length + ' 个文件 · ' + totalPages + ' 页' : '共 ' + this.files.length + ' 个文件');
    this.summary.innerHTML = footLine.replace(/\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?/g, '<b>$&</b>') +
      ' · ' + fmtSize(totalSize);
    this.runBtn.disabled = false;

    $$('[data-del]', this.body).forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        const i = +b.dataset.del;
        self.files.splice(i, 1);
        self.fileKinds.splice(i, 1);
        self.pageCounts.splice(i, 1);
        if (!self.files.length) self.reset(); else self.renderReady();
      };
    });

    const addBtn = $('#addMore', this.body);
    if (addBtn) addBtn.onclick = () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = window.UNI.acceptOf(this.kinds) + ',.csv,.txt,.tsv,image/*';
      input.multiple = true;
      input.dataset.picker = '1';
      input.style.display = 'none';
      input.onchange = () => {
        const picked = Array.from(input.files || []);
        input.remove();
        if (picked.length) self.addFiles(picked);
      };
      document.querySelectorAll('input[data-picker]').forEach((n) => n.remove());
      document.body.appendChild(input);
      input.click();
    };

    if (sortable) {
      U.sortable($('#fileList', this.body), () => {
        const order = $$('[data-sortable]', this.body).map((r) => +r.dataset.i);
        self.files = order.map((i) => self.files[i]);
        self.fileKinds = order.map((i) => self.fileKinds[i]);
        self.pageCounts = order.map((i) => self.pageCounts[i]);
        self.renderReady();
      });
    }

    this.bindOptions();
    if (showPreview) this.renderPreview();
  };

  /* 上传后给一张「这文件到底是什么 + 还能干什么」的预览卡
     不再按文件类型查表，直接问 UNI 这种格式能输出成什么 */
  const OUT_ACTIONS = {
    pdf:  [['convert', '转成其他格式'], ['to-image', '导成图片'], ['compress', '压缩'], ['split', '拆分']],
    docx: [['convert', '转成其他格式'], ['to-text', '提取文字'], ['summary', '智能摘要'], ['translate', '翻译']],
    xlsx: [['table-csv', '导出 CSV'], ['convert', '转成其他格式'], ['to-text', '提取文字'], ['compress', '压缩']],
    pptx: [['convert', '转成其他格式'], ['to-image', '导成图片'], ['summary', '智能摘要'], ['translate', '翻译']],
    csv:  [['convert', '转成其他格式'], ['table-csv', '整理成 CSV'], ['summary', '智能摘要']],
    txt:  [['convert', '转成其他格式'], ['summary', '智能摘要'], ['translate', '翻译']],
    img:  [['image2pdf', '合成 PDF'], ['ocr', '识别文字'], ['convert', '转成其他格式']]
  };

  ToolSession.prototype.renderPreview = async function () {
    const slot = $('#previewSlot', this.body);
    if (!slot) return;
    const self = this;
    const f = this.files[0];
    const k = this.fileKinds[0] || 'pdf';
    const pages = this.pageCounts[0] || 0;

    try {
      let thumb = '';
      let line1 = '';
      let line2 = '';

      /* 缩略图：统一借 PDF 第一页渲染，四种格式都能出图 */
      if (k === 'pdf' || k === 'pptx' || k === 'docx' || k === 'xlsx') {
        try {
          const mid = await window.UNI.toPdf(f);
          const bytes = new Uint8Array(await mid.blob.arrayBuffer());
          const pdf = await ENGINE.openPdfJs(bytes);
          const page = await pdf.getPage(1);
          const vp0 = page.getViewport({ scale: 1 });
          const scale = Math.min(1.4, 132 / Math.max(1, vp0.width));
          const vp = page.getViewport({ scale: scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.floor(vp.width));
          canvas.height = Math.max(1, Math.floor(vp.height));
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
          thumb = canvas.toDataURL('image/jpeg', 0.8);
          canvas.width = canvas.height = 0;

          if (k === 'pdf') {
            let textLen = 0;
            try {
              const tc = await page.getTextContent();
              textLen = tc.items.reduce((a, it) => a + String(it.str || '').length, 0);
            } catch (e) { textLen = 0; }
            page.cleanup();
            const mmW = Math.round((vp0.width / 72) * 25.4);
            const mmH = Math.round((vp0.height / 72) * 25.4);
            line1 = pdf.numPages + ' 页 · ' + mmW + ' × ' + mmH + ' mm · ' + fmtSize(f.size);
            line2 = textLen > 20
              ? '有可选中文字（约 ' + textLen + ' 字），可以直接转成 Word / Excel / 文本'
              : '几乎读不到文字，可能是扫描件 —— 用「文字识别」或「转成图片」';
          } else {
            page.cleanup();
          }
          try { pdf.destroy(); } catch (e) {}
        } catch (e) { /* 缩略图失败不影响主流程 */ }
      }

      if (k === 'pptx') {
        try {
          const info = await window.PPT.info(f);
          const inW = info.width / 72;
          const inH = info.height / 72;
          const ratio = Math.abs(inW / inH - 16 / 9) < 0.05 ? '16:9' :
            Math.abs(inW / inH - 4 / 3) < 0.05 ? '4:3' : (inW / inH).toFixed(2) + ':1';
          line1 = info.slides + ' 张幻灯片 · ' + ratio + ' · ' + fmtSize(f.size);
          line2 = '可以排成 PDF 发给别人，也可以导出成逐页图片';
        } catch (e) {}
      }

      if (!line1) {
        line1 = window.UNI.label(k) + ' · ' + (pages ? pages + ' 页 · ' : '') + fmtSize(f.size);
        line2 = k === 'img'
          ? '可以合成一份 PDF，也可以直接识别里面的文字'
          : '先按原样排成 PDF 再处理，页面尺寸与文字位置都保持原样';
      }

      const acts = (OUT_ACTIONS[k] || [])
        .map((p) => ({ t: window.findTool(p[0]), label: p[1] }))
        .filter((x) => x.t && x.t.id !== self.t.id)
        .slice(0, 4);

      slot.innerHTML =
        '<div class="pv-card">' +
          (thumb ? '<div class="pv-thumb"><img src="' + thumb + '" alt=""></div>' : '') +
          '<div class="pv-body">' +
            '<div class="pv-line1">' + esc(line1) + '</div>' +
            (line2 ? '<div class="pv-line2">' + esc(line2) + '</div>' : '') +
            (acts.length
              ? '<div class="pv-chips"><span>还能用它做</span>' + acts.map((x) =>
                  '<button class="pv-chip" data-goto="' + x.t.id + '">' + esc(x.label) + '</button>').join('') + '</div>'
              : '') +
          '</div>' +
        '</div>';

      $$('[data-goto]', slot).forEach((b) => {
        b.onclick = () => {
          window.__pendingFiles = self.files.slice();
          location.hash = '#/tool/' + b.dataset.goto;
        };
      });
    } catch (e) {
      slot.innerHTML = '';
    }
  };

  ToolSession.prototype.bindOptions = function () {
    const self = this;
    const root = this.body;
    const spec = specOf(this.t);

    const values = () => {
      const o = {};
      spec.forEach((f) => {
        if (f.type === 'seg') {
          const on = $('.seg[data-k="' + f.k + '"] button.on', root);
          o[f.k] = on ? on.dataset.val : f.def;
        } else if (f.k !== 'image' && f.k !== 'note') {
          const el = $('#f_' + f.k, root);
          o[f.k] = el ? el.value : f.def;
        }
      });
      return o;
    };

    const toggle = () => {
      const o = values();
      spec.forEach((f) => {
        if (!f.show) return;
        const box = $('[data-field="' + f.k + '"]', root);
        if (box) box.hidden = !f.show(o);
      });
    };

    $$('.seg', root).forEach((seg) => {
      seg.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        $$('button', seg).forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        toggle();
      });
    });

    $$('select', root).forEach((s) => s.addEventListener('change', toggle));

    $$('input[type=range]', root).forEach((inp) => {
      const out = $('#' + inp.id + '_v', root);
      if (!out) return;
      const unit = (out.textContent || '').replace(/[\d.]+/, '');
      const update = () => { out.textContent = inp.value + unit; };
      inp.addEventListener('input', update);
      update();
    });

    toggle();

    /* 图片选择 */
    const pick = $('[data-img-pick]', root);
    if (pick) {
      pick.onclick = () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.style.display = 'none';
        input.onchange = async () => {
          const f = input.files[0];
          input.remove();
          if (!f) return;
          try {
            const url = await toPngDataUrl(f);
            self.extra.image = url;
            const prev = $('[data-img-prev]', root);
            if (prev) { prev.innerHTML = '<img src="' + url + '">'; prev.classList.add('has'); }
          } catch (e) { toast('这张图片读不了，换一张试试', 'error'); }
        };
        document.body.appendChild(input);
        input.click();
      };
    }
  };

  async function toPngDataUrl(file) {
    if (/^image\/png$/i.test(file.type)) return U.readDataUrl(file);
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = () => rej(new Error('bad image'));
        i.src = url;
      });
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0);
      return c.toDataURL('image/png');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  ToolSession.prototype.opt = function () {
    const root = this.body;
    const spec = specOf(this.t);
    const o = {};
    spec.forEach((f) => {
      if (f.type === 'seg') {
        const on = $('.seg[data-k="' + f.k + '"] button.on', root);
        o[f.k] = on ? on.dataset.val : f.def;
      } else if (f.type === 'switch') {
        const el = $('#f_' + f.k, root);
        o[f.k] = el ? el.checked : !!f.def;
      } else if (f.type === 'range' || f.type === 'number') {
        const el = $('#f_' + f.k, root);
        const v = el ? parseFloat(el.value) : f.def;
        o[f.k] = isNaN(v) ? f.def : v;
      } else if (f.type === 'image' || f.type === 'note') {
        o[f.k] = null;
      } else {
        const el = $('#f_' + f.k, root);
        o[f.k] = el ? el.value : f.def;
      }
    });
    return o;
  };

  /* 只有纯译文、没有原文的产物：直接按段落排成 txt / md / docx。
     翻译是在 PDF 上「盖原文 + 写译文」，从 PDF 反抽会把被盖住的原句一起抽出来，
     出现「日期Date / 产品 Product」这种双份，所以文本类目标走这里。 */
  function textOnly(result, target, stem) {
    const lines = (result.plain || []).map((s) => String(s == null ? '' : s));
    let blob, name;
    if (target === 'docx') {
      blob = window.OFFICE.buildDocxRich(
        lines.map((l) => ({ runs: [{ text: l, size: 11 }], align: 'left' })), {});
      name = stem + '.docx';
    } else if (target === 'md') {
      blob = new Blob([lines.join('\n\n')], { type: 'text/markdown;charset=utf-8' });
      name = stem + '.md';
    } else {
      blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
      name = stem + '.txt';
    }
    let note = result.note || '';
    note += (note ? ' · ' : '') + '另存为 ' + (OUT_TAG[target] || target) +
      '（按 ' + lines.length + ' 段译文重排，不含原文）';
    return { blob: blob, name: name, note: note, previewHtml: result.previewHtml };
  }

  /* 把产物再转成用户选的格式。
     产物可能是 PDF（水印 / 页码 / 叠加 / 去水印 / 翻译），也可能是 txt 或 docx
     （OCR / 摘要 / 对比）—— 统一先归到 PDF，再走 UNI.pdfTo 落到目标格式。 */
  async function retarget(result, target, onProgress) {
    const stem = U.stripExt(result.name || 'output');

    if (result.plain && result.plain.length &&
        (target === 'txt' || target === 'md' || target === 'docx')) {
      return textOnly(result, target, stem);
    }

    const srcFile = window.UNI.asFile(result.blob, result.name || (stem + '.pdf'));
    const srcKind = window.UNI.kindOf(srcFile);
    let pdfFile = srcFile;
    if (srcKind !== 'pdf') {
      const mid = await window.UNI.toPdf(srcFile, onProgress);
      pdfFile = window.UNI.asFile(mid.blob, stem + '.pdf');
    }
    const out = await window.UNI.pdfTo(pdfFile, target, { dpi: 150 }, onProgress);
    const tag = OUT_TAG[target] || String(target).toUpperCase();
    let note = result.note || '';
    note += (note ? ' · ' : '') + '另存为 ' + tag +
      (out.parts ? '（' + out.parts + ' 页，已打包成 ZIP）' : '');
    return { blob: out.blob, name: out.name, note: note, previewHtml: result.previewHtml };
  }

  /* ---------- 执行 ---------- */
  ToolSession.prototype.run = async function () {
    const self = this;
    const t = this.t;
    const opt = this.opt();

    const fail = (msg) => { toast(msg, 'error'); return null; };

    if (t.id === 'organize' && !(this.items && this.items.length)) return fail('至少要保留一页');
    if (t.id === 'merge' && this.files.length < 2) return fail('合并至少要选 2 个文件，再点一次「继续添加」可以继续加');
    if (t.id === 'editdoc') {
      if (opt.kind === 'text' && !String(opt.text || '').trim()) return fail('请输入要叠加的文字');
      if (opt.kind === 'image' && !this.extra.image) return fail('请先选择要插入的图片');
    }
    if (t.id === 'watermark' && !String(opt.text || '').trim()) return fail('请先填写水印文字');
    if (t.id === 'compare' && this.files.length < 2) return fail('文档对比需要两份（或更多）文件，点「+ 继续添加」再选一个');

    this.foot.style.display = 'none';

    const ui = {
      progress: (pct, label) => {
        const bar = $('#bar i', self.body);
        if (bar && pct != null) bar.style.width = pct + '%';
        const lab = $('#progressLabel', self.body);
        if (lab && label) lab.textContent = label;
      }
    };

    this.body.innerHTML =
      '<div class="progress-wrap fade-in">' +
        '<h3>正在处理…</h3><p id="progressLabel">准备中</p>' +
        '<div class="bar" id="bar"><i></i></div>' +
      '</div>';

    try {
      await U.sleep(60);
      const file = this.files[0];
      const base = file ? U.stripExt(file.name) : 'output';
      let result;

      /* 非 PDF 输入先统一排成 PDF —— 「所有工具兼容四种格式」就落在这里 */
      const prep = async (src) => {
        const m = await window.UNI.toPdf(src, ui.progress, opt);
        return { file: window.UNI.asFile(m.blob, m.name), pages: m.pages, from: m.from };
      };
      const sameExt = '.' + (window.UNI.extOf(file.name) || 'pdf');
      const kind = window.UNI.kindOf(file);

      switch (t.id) {
        case 'merge': {
          const list = [];
          for (let i = 0; i < this.files.length; i++) {
            ui.progress(Math.round((i / this.files.length) * 45),
              '正在准备第 ' + (i + 1) + ' / ' + this.files.length + ' 个文件');
            const m = await window.UNI.toPdf(this.files[i], null, opt);
            list.push(window.UNI.asFile(m.blob, m.name));
          }
          const r = await ENGINE.merge(list, ui.progress);
          result = {
            blob: r.blob, name: base + '_已合并.pdf',
            note: '合并了 ' + this.files.length + ' 个文件，共 ' + r.pages + ' 页'
          };
          break;
        }

        case 'split': {
          const m = await prep(file);
          const parts = await ENGINE.split(m.file, opt.mode, opt.ranges, ui.progress);
          result = await this.pack(parts, base + '_拆分.zip');
          result.note = '共 ' + parts.length + ' 个文件' +
            (m.from !== 'pdf' ? '（' + window.UNI.label(m.from) + ' 已先排成 PDF 再拆）' : '');
          break;
        }

        case 'rotate': {
          const m = await prep(file);
          const r = await ENGINE.rotate(m.file, parseInt(opt.angle, 10) || 90, opt.pages, ui.progress);
          result = { blob: r.blob, name: base + '_旋转' + opt.angle + '.pdf', note: '已旋转 ' + r.pages + ' 页' };
          break;
        }

        case 'organize': {
          const r = await ENGINE.organize(this.pdfFile,
            this.items.map((it) => ({ index: it.index, rotate: it.rotate })), ui.progress);
          result = { blob: r.blob, name: base + '_已整理.pdf', note: '输出 ' + r.pages + ' 页' };
          break;
        }

        case 'compress': {
          /* 非 PDF：OOXML 重新打包，格式不变 */
          if (kind !== 'pdf') {
            const bytes = new Uint8Array(await ENGINE.readBuf(file));
            const rp = window.UNI.repack(bytes, { level: 9 });
            const smaller = rp.data.length < file.size;
            const blob = smaller ? new Blob([rp.data], { type: file.type || 'application/octet-stream' }) : file;
            const saved = file.size - blob.size;
            const pct = file.size ? Math.round((saved / file.size) * 100) : 0;
            result = {
              blob: blob,
              name: base + '_压缩' + sameExt,
              note: smaller
                ? fmtSize(file.size) + ' → ' + fmtSize(blob.size) + '，省下 ' + pct + '%（结构优化，格式不变）'
                : fmtSize(file.size) + ' 已经是高压缩比，重新打包也压不下去，原样还给你'
            };
            break;
          }
          const r = await ENGINE.compress(file, {
            mode: opt.mode, quality: parseFloat(opt.quality), dpi: parseInt(opt.dpi, 10)
          }, ui.progress);
          const saved = r.before - r.after;
          const pct = Math.round((saved / r.before) * 100);
          result = {
            blob: r.blob,
            name: base + '_压缩.pdf',
            note: r.kept
              ? fmtSize(r.before) + ' 已经足够精简，压不下去就原样还给你'
              : fmtSize(r.before) + ' → ' + fmtSize(r.after) + '，省下 ' + pct + '%'
          };
          break;
        }

        case 'repair': {
          if (kind === 'pdf') {
            const r = await ENGINE.repair(file, ui.progress);
            result = {
              blob: r.blob,
              name: base + '_已修复.pdf',
              note: (r.mode === 'struct' ? '按原结构重建 ' : '逐页图像重建 ') + r.pages + ' 页 · ' +
                fmtSize(r.before) + ' → ' + fmtSize(r.after)
            };
            break;
          }
          const bytes = new Uint8Array(await ENGINE.readBuf(file));
          const rp = window.UNI.repack(bytes, { level: 6, repair: true });
          result = {
            blob: new Blob([rp.data], { type: file.type || 'application/octet-stream' }),
            name: base + '_已修复' + sameExt,
            note: '重新打包 ' + rp.entries + ' 个内部条目' +
              (rp.dropped ? '，跳过 ' + rp.dropped + ' 个损坏条目' : '') +
              ' · ' + fmtSize(file.size) + ' → ' + fmtSize(rp.data.length)
          };
          break;
        }

        case 'convert': {
          /* 两条无损捷径：Excel → CSV、CSV → Excel 不必绕 PDF */
          if (opt.target === 'csv' && kind === 'xlsx') {
            const r = await CONV.excelToCsv(file, {
              sheets: 'all', delim: 'comma', bom: true
            }, ui.progress);
            result = { blob: r.blob, name: r.name, note: r.note };
            break;
          }
          if (opt.target === 'xlsx' && kind === 'csv') {
            const r = await CONV.csvToExcel(file, { delim: 'auto', header: !!opt.header }, ui.progress);
            result = { blob: r.blob, name: r.name, note: r.note };
            break;
          }
          const r = await window.UNI.convert(file, opt.target, {
            dpi: parseInt(opt.dpi, 10) || 150,
            page: opt.page, orientation: opt.orientation,
            keepPages: !!opt.keepPages, header: !!opt.header
          }, ui.progress);
          const outExt = window.UNI.extOf(r.name).toUpperCase();
          let note = window.UNI.label(kind) + ' → ' + (outExt === 'ZIP' ? '多页图片（ZIP）' : outExt);
          if (r.pages) note += ' · ' + r.pages + (outExt === 'PPTX' ? ' 张幻灯片' : ' 页');
          if (r.from && r.from !== 'pdf' && opt.target !== 'pdf' && outExt !== 'ZIP') note += ' · 经 PDF 中转';
          if (r.skipped && r.skipped.length) {
            const badPages = Array.from(new Set(r.skipped.map((x) => x.slide))).sort((a, b) => a - b);
            const exts = Array.from(new Set(r.skipped.map((x) => String(x.src).split('.').pop().toUpperCase())));
            note += ' · 注意：第 ' + badPages.join('、') + ' 页有 ' + r.skipped.length +
              ' 张矢量图（' + exts.join('/') + '）浏览器无法渲染，已跳过，建议改用 PowerPoint 导出';
          }
          result = { blob: r.blob, name: r.name, note: note };
          break;
        }

        case 'to-image': {
          const m = await prep(file);
          const parts = await ENGINE.pdfToImages(m.file, {
            format: opt.format, dpi: parseInt(opt.dpi, 10), quality: parseFloat(opt.quality)
          }, ui.progress);
          if (parts.length === 1) {
            result = { blob: new Blob([parts[0].data]), name: parts[0].name, note: '已导出 1 张图片' };
          } else {
            result = await this.pack(parts, base + '_图片.zip');
            result.note = '已导出 ' + parts.length + ' 张图片' +
              (m.from !== 'pdf' ? '（' + window.UNI.label(m.from) + ' 先排成 PDF）' : '');
          }
          break;
        }

        case 'to-text': {
          if (kind === 'pdf') {
            const r = await ENGINE.extractText(file, { format: opt.format, pageMark: !!opt.pageMark }, ui.progress);
            if (!r.chars) throw new Error('这份文件里没有可选中的文字，可能是扫描件（可以用「文字识别」）');
            result = {
              blob: r.blob,
              name: base + (opt.format === 'md' ? '.md' : '.txt'),
              note: '共 ' + r.pages + ' 页 · ' + r.chars + ' 个字符'
            };
            break;
          }
          const doc = await window.UNI.textOf(file, ui.progress);
          const out = [];
          let chars = 0;
          doc.blocks.forEach((b) => {
            const txt = String(b.text == null ? '' : b.text).replace(/[ \t]+$/, '');
            if (!txt.trim()) return;
            if (b.sheet || b.slide) {
              out.push('');
              out.push((opt.format === 'md' ? '## ' : '■ ') + txt);
              return;
            }
            out.push(txt);
            chars += txt.length;
          });
          if (!chars) throw new Error('这份文件里读不到文字（扫描件请用「文字识别」）');
          const text = out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
          result = {
            blob: new Blob([text], { type: 'text/plain;charset=utf-8' }),
            name: base + (opt.format === 'md' ? '.md' : '.txt'),
            note: window.UNI.label(kind) + ' · ' + chars + ' 个字符' + (doc.pages > 1 ? ' · ' + doc.pages + ' 页' : '')
          };
          break;
        }

        case 'table-csv': {
          let src = file;
          if (kind === 'csv') {
            const xl = await CONV.csvToExcel(file, { delim: 'auto', header: false }, ui.progress);
            src = window.UNI.asFile(xl.blob, base + '.xlsx');
          } else if (kind !== 'xlsx') {
            const m = await prep(file);
            const xl = await CONV.pdfToExcel(m.file, { header: false }, ui.progress);
            src = window.UNI.asFile(xl.blob, base + '.xlsx');
          }
          const r = await CONV.excelToCsv(src, {
            sheets: opt.sheets, delim: opt.delim, bom: !!opt.bom
          }, ui.progress);
          result = { blob: r.blob, name: r.name, note: r.note };
          break;
        }

        case 'image2pdf': {
          const r = await ENGINE.imagesToPdf(this.files, {
            pageSize: opt.pageSize, orientation: opt.orientation, margin: opt.margin
          }, ui.progress);
          result = {
            blob: r.blob,
            name: '图片合成_' + this.files.length + '页.pdf',
            note: '由 ' + this.files.length + ' 张图片生成'
          };
          break;
        }

        case 'watermark': {
          const m = await prep(file);
          const r = await ENGINE.watermark(m.file, {
            text: opt.text, size: opt.size, opacity: opt.opacity / 100,
            angle: opt.angle, color: opt.color, tile: !!opt.tile, position: opt.position
          }, ui.progress);
          result = {
            blob: r.blob, name: base + '_水印.pdf',
            note: '已为 ' + r.pages + ' 页添加水印' +
              (m.from !== 'pdf' ? ' · ' + window.UNI.label(m.from) + ' 先排成 PDF' : '')
          };
          break;
        }

        case 'number': {
          const m = await prep(file);
          const r = await ENGINE.pageNumber(m.file, {
            format: opt.format, position: opt.position, start: opt.start,
            size: opt.size, margin: opt.margin, color: opt.color, skipFirst: !!opt.skipFirst
          }, ui.progress);
          result = { blob: r.blob, name: base + '_页码.pdf', note: '已为 ' + r.pages + ' 页写入页码' };
          break;
        }

        case 'editdoc': {
          const m = await prep(file);
          const r = await ENGINE.overlay(m.file, {
            kind: opt.kind, text: opt.text, size: opt.size, color: opt.color,
            dataUrl: this.extra.image, widthPct: opt.widthPct, heightPct: opt.heightPct,
            pages: opt.pages, pageNo: opt.pageNo, position: opt.position, margin: 40
          }, ui.progress);
          result = { blob: r.blob, name: base + '_已编辑.pdf', note: '已在 ' + r.pages + ' 页写入叠加内容' };
          break;
        }

        case 'dewatermark': {
          const m = await prep(file);
          const r = await ENGINE.dewatermark(m.file, {
            text: opt.text, color: opt.color, sample: !!opt.sample, pad: opt.pad
          }, ui.progress);
          result = {
            blob: r.blob,
            name: base + '_去水印.pdf',
            note: '清理 ' + r.pages + ' 页 · 盖掉 ' + r.marks + ' 处' +
              (r.words.length ? ' · 识别到「' + r.words.slice(0, 3).join('、') + '」' : '')
          };
          break;
        }

        case 'ocr': {
          let src = file;
          let via = '';
          if (kind !== 'pdf' && kind !== 'img') {
            const m = await prep(file);
            src = m.file;
            via = ' · ' + window.UNI.label(kind) + ' 已先排成 PDF';
          }
          /* 能原生出 txt / docx 就别绕一圈，其它目标交给收尾层转 */
          const fmt = opt.out === 'docx' ? 'docx' : 'txt';
          result = await CONV.ocr(src, { lang: opt.lang, format: fmt, pages: opt.pages }, ui.progress);
          if (via) result.note = (result.note || '') + via;
          break;
        }

        case 'summary': {
          const fmt = ['txt', 'md', 'docx'].indexOf(opt.out) >= 0 ? opt.out : 'txt';
          result = await AI.summary(file, { len: opt.len, format: fmt }, ui.progress);
          break;
        }

        case 'translate': {
          let src = file;
          let via = '';
          if (kind !== 'pdf' && kind !== 'docx' && kind !== 'txt' && kind !== 'csv') {
            const m = await prep(file);
            src = m.file;
            via = window.UNI.label(kind) + ' 已先排成 PDF 再翻译';
          }
          result = await AI.translate(src, { dir: opt.dir, engine: opt.engine }, ui.progress);
          if (via) result.note = (result.note || '') + ' · ' + via;
          break;
        }

        case 'compare': {
          result = await DIFF.compare(this.files, {}, ui.progress);
          break;
        }
      }
      if (!result) throw new Error('这个工具还没有实现');

      /* 收尾：用户选的输出格式和产物不一致时再转一次
         （「与原文件相同」= 保持上面那条管线的天然结果，不动） */
      if (result.blob && opt.out && opt.out !== 'same' && !result.parts) {
        const have = window.UNI.extOf(result.name || '').toLowerCase();
        const haveKind = have === 'jpeg' ? 'jpg' : have;
        if (have !== 'zip' && haveKind !== opt.out) {
          result = await retarget(result, opt.out, ui.progress);
        }
      }

      this.showResult(result);
    } catch (err) {
      console.error(err);
      this.showError(err.message || '未知错误');
    }
  };

  ToolSession.prototype.backToEdit = function () {
    if (this.t.id === 'organize') this.drawThumbs();
    else this.renderReady();
  };

  ToolSession.prototype.showError = function (msg) {
    this.body.innerHTML =
      '<div class="result-card fade-in"><div class="ok bad">' + icon('close', 26) + '</div>' +
        '<h3>处理没有完成</h3><p class="stat">' + esc(msg) + '</p>' +
        '<div class="actions"><button class="btn btn-ghost" id="backBtn">返回重试</button></div></div>';
    $('#backBtn').onclick = () => this.reset();
    this.foot.style.display = 'none';
  };

  ToolSession.prototype.pack = async function (items, zipName, note) {
    const blob = U.zip(items.map((it) => ({ name: it.name, data: it.data })));
    return { blob: blob, name: zipName, note: note || ('共 ' + items.length + ' 个文件，已打包为 ZIP') };
  };

  ToolSession.prototype.showResult = function (r) {
    const self = this;
    const ext = String(r.name).split('.').pop().toUpperCase();
    this.body.innerHTML =
      '<div class="result-card fade-in' + (r.previewHtml ? ' wide' : '') + '">' +
        '<div class="ok">' + icon('check', 28) + '</div>' +
        '<h3>处理完成</h3>' +
        /* note 单独成节点：原来它和「· 文件大小」黏在一起，字典键要带着尾巴一起对，
           任何一处措辞变化就整条失配。拆开后键只由 note 本身决定，稳得多。 */
        '<p class="stat"><span>' + esc(r.note || '') + '</span> · 文件大小 <b>' + fmtSize(r.blob.size) + '</b></p>' +
        (r.previewHtml ? '<div class="result-preview">' + r.previewHtml + '</div>' : '') +
        '<div class="actions">' +
          '<button class="btn btn-primary btn-lg" id="dlBtn">下载 ' + esc(ext) + '</button>' +
          '<button class="btn btn-ghost" id="againBtn">再处理一个</button>' +
        '</div>' +
        '<p class="result-file"><span data-no-i18n>' + esc(r.name) + '</span> · <span>文件由你的浏览器直接生成</span></p>' +
      '</div>';

    $('#dlBtn').onclick = () => {
      download(r.blob, r.name);
      toast('已开始下载', 'ok');
    };
    $('#againBtn').onclick = () => self.reset();
  };

  /* ===========================================================
     排列页面（缩略图）
     =========================================================== */
  ToolSession.prototype.renderOrganize = async function () {
    const self = this;
    const file = this.files[0];
    const total = this.pageCounts[0] || 0;

    this.body.innerHTML = '<div class="progress-wrap fade-in"><h3>正在生成缩略图…</h3>' +
      '<p id="progressLabel">共 ' + total + ' 页</p><div class="bar" id="bar"><i></i></div></div>';

    let pdf;
    try {
      /* 非 PDF 先排成 PDF，再逐页出缩略图 */
      const m = await window.UNI.toPdf(file, null, {});
      this.pdfFile = window.UNI.asFile(m.blob, m.name);
      const bytes = new Uint8Array(await m.blob.arrayBuffer());
      pdf = await ENGINE.openPdfJs(bytes);
    } catch (e) {
      toast('无法预览这个文件：' + (e && e.message ? e.message : '格式不支持'), 'error');
      this.renderUpload();
      return;
    }

    const items = [];
    const maxThumb = 120;
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const vp0 = page.getViewport({ scale: 1 });
      const scale = Math.min(maxThumb / vp0.width, 170 / vp0.height);
      const viewport = page.getViewport({ scale: scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: viewport }).promise;
      items.push({ index: i - 1, rotate: 0, src: canvas.toDataURL('image/jpeg', 0.72) });
      page.cleanup();
      const pct = Math.round((i / pdf.numPages) * 100);
      const bar = $('#bar i', self.body); if (bar) bar.style.width = pct + '%';
      const lab = $('#progressLabel', self.body);
      if (lab) lab.textContent = '已渲染 ' + i + ' / ' + pdf.numPages + ' 页';
    }
    this.items = items;
    this.drawThumbs();
  };

  ToolSession.prototype.drawThumbs = function () {
    const self = this;
    this.body.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">' +
        '<div><div style="font-size:14px;font-weight:700">' + esc(this.files[0].name) + '</div>' +
        '<div style="font-size:12px;color:var(--muted)">拖动缩略图调整顺序 · 悬停可旋转或删除</div></div>' +
        '<div style="display:flex;gap:8px"><button class="btn btn-ghost btn-sm" id="allReset">恢复原顺序</button></div>' +
      '</div>' +
      '<div class="thumb-grid" id="thumbGrid">' +
        this.items.map((it, i) =>
          '<div class="thumb" data-sortable data-k="' + i + '" draggable="true">' +
            '<span class="no">' + (i + 1) + '</span>' +
            '<div class="tops">' +
              '<button data-rot="' + i + '" title="旋转 90°">' + icon('rotate', 13) + '</button>' +
              '<button class="del" data-rm="' + i + '" title="删除这一页">' + icon('close', 13) + '</button>' +
            '</div>' +
            '<img src="' + it.src + '" style="transform:rotate(' + it.rotate + 'deg)">' +
          '</div>').join('') +
      '</div>';

    this.foot.style.display = 'flex';
    /* 同上：整句构建，数字再包 <b>，避免「保留」「页」「（原有」「页）」这类碎片键 */
    const keepLine = window.T
      ? window.T(this.items.length !== this.pageCounts[0] ? '保留 {n} 页（原有 {n} 页）' : '保留 {n} 页',
          this.items.length, this.pageCounts[0])
      : ('保留 ' + this.items.length + ' 页' + (this.items.length !== this.pageCounts[0] ? '（原有 ' + this.pageCounts[0] + ' 页）' : ''));
    this.summary.innerHTML = keepLine.replace(/\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?/g, '<b>$&</b>');
    this.runBtn.disabled = !this.items.length;

    $$('[data-rot]', this.body).forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      const it = self.items[+b.dataset.rot];
      it.rotate = (it.rotate + 90) % 360;
      self.drawThumbs();
    });
    $$('[data-rm]', this.body).forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      self.items.splice(+b.dataset.rm, 1);
      self.drawThumbs();
    });
    $('#allReset').onclick = () => {
      self.items = self.items.slice().sort((a, b) => a.index - b.index)
        .map((it) => ({ index: it.index, rotate: 0, src: it.src }));
      self.drawThumbs();
    };

    U.sortable($('#thumbGrid', this.body), () => {
      const order = $$('[data-sortable]', this.body).map((r) => +r.dataset.k);
      self.items = order.map((k) => self.items[k]);
      self.drawThumbs();
    });
  };

  window.PAGES = { renderHome, renderAll, renderGroup, renderTool };
})();
