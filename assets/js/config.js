/* ===========================================================
   站点配置 —— 想改品牌名 / 文案 / 颜色，只改这一个文件
   =========================================================== */
window.SITE = {
  name: '轻页工具箱',
  nameEn: 'QingYe Tools',
  domain: 'qingye.tools',
  slogan: 'PDF、Word、Excel、PPT，一个工具全都能处理',
  desc: '完全免费、无需注册的在线文档工具箱：合并拆分、压缩修复、加水印去水印、格式互转、文档对比、智能摘要与保持版式的翻译。PDF / Word / Excel / PPT 四种格式随便传，全部在你的设备上本地完成，文件不上传服务器。',
  email: 'hi@qingye.tools',
  year: 2026
};

/* 四种主打格式 —— 站点每个工具都同时支持
   label 用于界面显示，hue / icon 用于徽标配色 */
window.FORMATS = {
  pdf:  { key: 'pdf',  label: 'PDF',   full: 'PDF',        icon: 'pdf',   hue: 8 },
  docx: { key: 'docx', label: 'Word',  full: 'Word .docx', icon: 'word',  hue: 224 },
  xlsx: { key: 'xlsx', label: 'Excel', full: 'Excel .xlsx', icon: 'excel', hue: 146 },
  pptx: { key: 'pptx', label: 'PPT',   full: 'PPT .pptx',  icon: 'ppt',   hue: 26 },
  csv:  { key: 'csv',  label: 'CSV',   full: 'CSV',        icon: 'csv',   hue: 158 },
  txt:  { key: 'txt',  label: '文本',  full: '纯文本',     icon: 'text',  hue: 145 },
  img:  { key: 'img',  label: '图片',  full: '图片',       icon: 'image', hue: 330 }
};

/* 三个板块 —— 导航、首页、全部工具页都按这个顺序
   每个板块下的工具都支持 PDF / Word / Excel / PPT 四种输入 */
window.GROUPS = {
  organize: {
    name: '整理与优化', short: '整理', icon: 'organize', hue: 205,
    desc: '合并、拆分、排序、压缩与修复，把文件整理成你要的样子',
    lead: '先把文件本身收拾利索：几个文件拼成一个、把不要的页拿掉、把顺序调对、把体积压小、把打不开的修好。四种格式随便传，混着来也行。'
  },
  convert: {
    name: '格式转换', short: '转换', icon: 'layers', hue: 152,
    desc: 'PDF、Word、Excel、PPT、图片之间任意互转',
    lead: '同一份内容换一种格式交付。选一个目标格式就行，源文件是什么不用管 —— PDF 转 Word、Excel 转 PPT、Word 转图片，都在这一个工具里。'
  },
  edit: {
    name: '编辑与增强', short: '编辑', icon: 'edit', hue: 26,
    desc: '水印、页码、叠加内容，以及识别、摘要、翻译与对比',
    lead: '在成品上继续加工：盖水印、加页码、写文字层、抹掉别人盖的水印，以及把里面的内容读出来、摘出来、翻成另一种语言、跟另一份比出来。'
  }
};
window.GROUP_ORDER = ['organize', 'convert', 'edit'];

/* 工具清单
   inputs: 能接收哪些格式（默认四大格式全支持）
   output: 输出什么。'auto' = 由选项决定；'same' = 尽量保持原格式
   multi:  是否支持多文件
*/
const MAIN4 = ['pdf', 'docx', 'xlsx', 'pptx'];

window.TOOLS = [
  /* ==================== 整理与优化 ==================== */
  {
    id: 'merge', name: '合并文件', group: 'organize',
    icon: 'merge', hue: 8, output: 'pdf', multi: true,
    short: '多个文件按顺序拼成一个，四种格式可以混着来。',
    desc: '把 PDF、Word、Excel、PPT 拖进来说顺序，一键合并成一份 PDF。非 PDF 的会先按原样排成 PDF 再拼起来，页序就是你在列表里排的顺序。',
    actionLabel: '开始合并'
  },
  {
    id: 'split', name: '拆分文件', group: 'organize',
    icon: 'split', hue: 200, output: 'pdf',
    short: '按页拆成多个文件，或只取其中几页。',
    desc: '每一页拆成一个 PDF 打包下载，也可以按「1-3,5,8-10」这样的范围只取出你要的那几页。Word / Excel / PPT 会先排成 PDF 再拆。',
    actionLabel: '开始拆分'
  },
  {
    id: 'organize', name: '排列页面', group: 'organize',
    icon: 'organize', hue: 268, output: 'pdf',
    short: '拖动排序、旋转或删掉任意页面。',
    desc: '以缩略图预览每一页，拖拽调整顺序，单页旋转或删除，然后导出新的 PDF。适合把扫描件里多余的空白页清掉。',
    actionLabel: '导出新 PDF'
  },
  {
    id: 'rotate', name: '旋转页面', group: 'organize',
    icon: 'rotate', hue: 160, output: 'pdf',
    short: '整份或指定页面统一旋转 90° / 180° / 270°。',
    desc: '扫描件方向不对？选好角度和页码范围，批量把页面转正或横置。',
    actionLabel: '开始旋转'
  },
  {
    id: 'compress', name: '压缩文件', group: 'organize',
    icon: 'compress', hue: 40, output: 'same',
    short: '在尽量保持清晰的前提下减小体积，原格式输出。',
    desc: 'PDF 提供两级压缩：结构无损优化（保留可选中文字）或重新栅格化。Word / Excel / PPT 会重新打包内部的 XML 与图片，输出仍是原来的格式。',
    actionLabel: '开始压缩'
  },
  {
    id: 'repair', name: '修复文件', group: 'organize',
    icon: 'repair', hue: 12, output: 'same',
    short: '打不开、报错的文件，重新生成一份能用的。',
    desc: 'PDF 会绕过损坏的交叉引用表逐页重建；Word / Excel / PPT 会重新整理内部的 zip 结构，把能读出来的内容尽量救回来。',
    actionLabel: '开始修复'
  },

  /* ==================== 格式转换 ==================== */
  {
    id: 'convert', name: '格式转换', group: 'convert',
    icon: 'layers', hue: 152, output: 'auto', allKinds: true,
    short: 'PDF、Word、Excel、PPT、图片、文本，任选目标格式。',
    desc: '不用先想「我要从什么转成什么」，把文件拖进来、选一个目标格式就行。PDF → Word 会重建可编辑段落，Word / Excel / PPT → PDF 会保留原来的排版。',
    actionLabel: '开始转换'
  },
  {
    id: 'to-image', name: '转成图片', group: 'convert',
    icon: 'image', hue: 330, output: 'img',
    short: '每一页导出一张 JPG / PNG，多页自动打包。',
    desc: '把文件的每一页渲染成图片，可选 96 / 150 / 300 DPI 与 JPG、PNG 两种格式。发微信、贴到文档里、做预览图都合适。',
    actionLabel: '导出图片'
  },
  {
    id: 'to-text', name: '提取文字', group: 'convert',
    icon: 'text', hue: 145, output: 'txt',
    short: '把文件里的文字抽出来，导出 TXT 或 Markdown。',
    desc: '按原有段落重新分行，导出为 TXT 或 Markdown。Word 保留段落结构，Excel 按行列用制表符分隔，PPT 按页分段。',
    actionLabel: '提取文字'
  },
  {
    id: 'table-csv', name: '表格转 CSV', group: 'convert',
    icon: 'csv', hue: 168, output: 'csv', inputs: ['pdf', 'docx', 'xlsx', 'pptx', 'csv'],
    short: 'Excel / CSV / 带表格的 PDF 都能导出成 CSV。',
    desc: '选择工作表导出为 CSV，可选逗号 / 分号 / 制表符分隔，并带上 UTF-8 BOM 让 Excel 正确识别中文。',
    actionLabel: '导出 CSV'
  },
  {
    id: 'image2pdf', name: '图片转 PDF', group: 'convert',
    icon: 'img2pdf', hue: 190, output: 'pdf', multi: true, inputs: ['img'],
    short: 'JPG、PNG 合成一份 PDF，可调页面与留白。',
    desc: '把多张图片按顺序合成 PDF，支持「图片原始尺寸」或「统一 A4 页面」，可设置页边距与横竖方向。',
    actionLabel: '合成 PDF'
  },

  /* ==================== 编辑与增强 ==================== */
  {
    id: 'watermark', name: '添加水印', group: 'edit',
    icon: 'watermark', hue: 20, output: 'pdf',
    outputs: ['pdf', 'docx', 'xlsx', 'pptx', 'jpg'],
    short: '文字水印，可调透明度、角度与平铺密度。',
    desc: '支持中文水印文字，可设置字号、颜色、透明度、旋转角度，也能平铺满整页做防伪底纹。Word / Excel / PPT 会先排成 PDF 再加，版式不走样。',
    actionLabel: '添加水印'
  },
  {
    id: 'dewatermark', name: '去除水印', group: 'edit',
    icon: 'eraser', hue: 196, output: 'pdf',
    outputs: ['pdf', 'docx', 'xlsx', 'pptx', 'jpg'],
    short: '自动找出反复出现的文字水印并擦掉。',
    desc: '扫描各页文字，把「每页同一位置重复出现」的字样认作水印并擦除；擦不干净的图章水印可以改用遮盖模式，用背景色块盖住。',
    actionLabel: '开始去水印'
  },
  {
    id: 'number', name: '添加页码', group: 'edit',
    icon: 'number', hue: 240, output: 'pdf',
    outputs: ['pdf', 'docx', 'xlsx', 'pptx', 'jpg'],
    short: '位置、起始页、格式都能自己定。',
    desc: '批量插入页码，支持「第 X 页 / 共 Y 页」等格式，可设置起始编号与九宫格位置。',
    actionLabel: '添加页码'
  },
  {
    id: 'editdoc', name: '编辑内容', group: 'edit',
    icon: 'edit', hue: 288, output: 'pdf',
    outputs: ['pdf', 'docx', 'xlsx', 'pptx', 'jpg'],
    short: '在页面上叠加文字、图片或遮盖色块。',
    desc: '在指定页面叠加文字、插入图片、用色块遮住敏感信息。原内容不会被改写，叠加层会写进新文件。',
    actionLabel: '写入叠加内容'
  },
  {
    id: 'ocr', name: '文字识别', group: 'edit',
    icon: 'ocr', hue: 178, output: 'txt',
    outputs: ['txt', 'docx', 'md', 'pdf'], inputs: ['pdf', 'docx', 'xlsx', 'pptx', 'img'],
    short: '扫描件、截图也能变成可复制的文字。',
    desc: '识别扫描版 PDF 或图片里的中英文，结果可导出 TXT 或 Word。识别引擎在本机运行，只有语言模型首次使用时需要下载。',
    actionLabel: '开始识别'
  },
  {
    id: 'summary', name: '智能摘要', group: 'edit',
    icon: 'summary', hue: 265, output: 'txt',
    outputs: ['txt', 'md', 'docx', 'pdf'],
    short: '几页的长文压成几行要点，不用逐字读。',
    desc: '按句子重要性打分（词频 + 位置权重）挑出核心段落，生成要点清单。PDF、Word、Excel、PPT 都能直接摘要，长报告与合同可以先看摘要再决定读不读。',
    actionLabel: '生成摘要'
  },
  {
    id: 'translate', name: '文档翻译', group: 'edit',
    icon: 'translate', hue: 210, output: 'same', multi: false,
    outputs: ['same', 'pdf', 'docx', 'txt'], inputs: ['pdf', 'docx', 'xlsx', 'pptx', 'txt', 'csv'],
    short: '中英互译，字体、字号与段落样式照旧。',
    desc: '逐段翻译，按原来的字号、加粗、对齐与表格结构重新排版。PDF 与 Word 输出同格式的新文件；Excel、PPT 等先排成 PDF 再翻译，版式不走样。',
    actionLabel: '开始翻译'
  },
  {
    id: 'compare', name: '文档对比', group: 'edit',
    icon: 'compare', hue: 275, output: 'docx', multi: true,
    outputs: ['docx', 'pdf', 'txt'],
    short: '两份文件差在哪：段落增删、字词改动一目了然。',
    desc: '同时选两份文件（格式可以不同），逐段对齐后做词级比对，用颜色标出新增、删除与替换，并给出字号、加粗、对齐、缩进的变化清单。',
    actionLabel: '开始对比'
  }
];

/* 默认四大格式全支持；没写 inputs 的按四种算 */
window.TOOLS.forEach((t) => { if (!t.inputs) t.inputs = MAIN4.slice(); });

/* 每个工具的「进 → 出」概览，用在卡片与预览里。
   由 inputs / output 自动生成，不用手写两份。 */
(function () {
  const L = { pdf: 'PDF', docx: 'Word', xlsx: 'Excel', pptx: 'PPT', csv: 'CSV', txt: '文本', img: '图片' };
  const OUT = {
    pdf: 'PDF', docx: 'Word', xlsx: 'Excel', pptx: 'PPT', csv: 'CSV',
    txt: 'TXT', md: 'MD', jpg: 'JPG', png: 'PNG', img: 'JPG', same: '原格式', auto: '任选'
  };
  window.TOOL_IO = {};
  window.TOOLS.forEach((t) => {
    const ins = t.inputs.map((k) => L[k] || k);
    const inLabel = ins.length > 2 ? '4 种格式' : ins.join('·');
    const multiOut = t.outputs && t.outputs.length > 1;
    window.TOOL_IO[t.id] = [inLabel, multiOut ? '任选' : (OUT[t.output] || 'PDF')];
  });
})();

/* 旧链接兼容：老的工具 id 指到新工具上 */
window.TOOL_ALIAS = {
  pdf2word: 'convert', pdf2excel: 'convert', pdf2img: 'convert', pdf2ppt: 'convert',
  word2pdf: 'convert', word2img: 'convert', excel2pdf: 'convert', excel2csv: 'table-csv',
  csv2excel: 'convert', ppt2pdf: 'convert', ppt2img: 'convert',
  'extract-text': 'to-text', editpdf: 'editdoc'
};

window.toolsOf = function (group) {
  return window.TOOLS.filter((t) => !group || t.group === group);
};
window.groupTools = window.toolsOf;
window.groupCats = function () { return []; };
window.findTool = function (id) {
  const key = window.TOOL_ALIAS[id] || id;
  return window.TOOLS.find((t) => t.id === key);
};
