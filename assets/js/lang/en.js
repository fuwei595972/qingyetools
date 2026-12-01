/* English dictionary —— 键是中文原文（数字已归一化成 {n}） */
window.I18N_DICT = window.I18N_DICT || {};
window.I18N_DICT.en = {
  /* ==================== 站点 / 首页长文 ==================== */
  '三大板块十九个工具，每个都同时支持 PDF、Word、Excel、PPT：整理与优化（合并拆分、排列旋转、压缩修复）、格式转换（任意互转、转图片、提取文字、表格转 CSV）、编辑与增强（水印、去水印、页码、叠加内容、OCR、智能摘要、保持版式的翻译、文档对比）。全部在浏览器本地完成，文件不上传服务器，无需注册。':
    'Three sections, nineteen tools, and every one of them takes PDF, Word, Excel and PPT: Organize (merge, split, arrange, rotate, compress, repair), Convert (any-to-any, to images, extract text, tables to CSV) and Edit (watermark, remove watermark, page numbers, overlay content, OCR, summaries, layout-preserving translation, document comparison). Everything runs locally in your browser — no uploads, no sign-up.',

  '完全免费、无需注册的在线文档工具箱：合并拆分、压缩修复、加水印去水印、格式互转、文档对比、智能摘要与保持版式的翻译。PDF / Word / Excel / PPT 四种格式随便传，全部在你的设备上本地完成，文件不上传服务器。':
    'A free document toolbox with no sign-up: merge and split, compress and repair, add or remove watermarks, convert between formats, compare documents, summarise and translate while keeping the layout. Drop in PDF, Word, Excel or PPT — everything runs locally on your device and nothing is uploaded.',

  '不再是「PDF 只能合并、Word 只能转换」—— {n} 个工具，四种格式随便传，还能混着传。合并、拆分、压缩、修复、水印、格式互转、文档对比、智能摘要、保持版式的翻译，全部在你自己浏览器的本地完成，文件不出本机。':
    'No more "PDF tools only merge, Word tools only convert" — {n} tools that take all four formats, even mixed together. Merge, split, compress, repair, watermark, convert, compare, summarise and translate while keeping the layout, all inside your own browser. Your files never leave this machine.',

  '不用先想「我要从什么转成什么」，把文件拖进来、选一个目标格式就行。PDF → Word 会重建可编辑段落，Word / Excel / PPT → PDF 会保留原来的排版。':
    'You do not have to decide "convert from what to what" first: drop the file in and pick a target format. PDF to Word rebuilds editable paragraphs; Word, Excel and PPT to PDF keeps the original layout.',

  '按你选的顺序两两对比（第 {n} 份对第 {n} 份，第 {n} 份对第 {n} 份），两份文件的格式可以不同。段落对齐后再做词级比对，同时列出字号、加粗、对齐与缩进的变化。':
    'Files are compared pairwise in the order you pick (file {n} against file {n}, file {n} against file {n}), and the two formats can differ. Paragraphs are aligned first, then compared word by word, with a list of changes in font size, bold, alignment and indents.',

  '每一页拆成一个 PDF 打包下载，也可以按「{n}-{n},{n},{n}-{n}」这样的范围只取出你要的那几页。Word / Excel / PPT 会先排成 PDF 再拆。':
    'Every page becomes its own PDF in a ZIP, or take only the pages you need with a range like "{n}-{n},{n},{n}-{n}". Word, Excel and PPT are laid out as PDF first, then split.',

  'PDF 先按原结构逐页重建，文字仍可选中；结构损坏严重时改为逐页高清图像重建，体积会变大但内容还在。Word / Excel / PPT 会跳过损坏的内部条目重新打包。':
    'PDFs are rebuilt page by page from the original structure, so text stays selectable. If the structure is badly damaged, each page is rebuilt as a high-resolution image: bigger file, content intact. Word, Excel and PPT skip corrupted internal entries and repack.',

  'PDF 提供两级压缩：结构无损优化（保留可选中文字）或重新栅格化。Word / Excel / PPT 会重新打包内部的 XML 与图片，输出仍是原来的格式。':
    'PDF gets two levels: lossless structural optimisation (text stays selectable) or full re-rasterising. Word, Excel and PPT are repacked internally — XML and images — and stay in their original format.',

  '把 PDF、Word、Excel、PPT 拖进来说顺序，一键合并成一份 PDF。非 PDF 的会先按原样排成 PDF 再拼起来，页序就是你在列表里排的顺序。':
    'Drop in PDF, Word, Excel and PPT, set the order, and merge them into one PDF. Non-PDF files are laid out as PDF first, exactly as they look, and the page order follows your list.',

  '按句子重要性打分（词频 + 位置权重）挑出核心段落，生成要点清单。PDF、Word、Excel、PPT 都能直接摘要，长报告与合同可以先看摘要再决定读不读。':
    'Sentences are scored by importance (word frequency plus position) to pick the key passages and build a bullet list. PDF, Word, Excel and PPT all work, so you can skim a long report or contract before reading it.',

  '同一份内容换一种格式交付。选一个目标格式就行，源文件是什么不用管 —— PDF 转 Word、Excel 转 PPT、Word 转图片，都在这一个工具里。':
    'Same content, different container. Just pick a target format and stop worrying about the source — PDF to Word, Excel to PPT, Word to images, all in this one tool.',

  '支持中文水印文字，可设置字号、颜色、透明度、旋转角度，也能平铺满整页做防伪底纹。Word / Excel / PPT 会先排成 PDF 再加，版式不走样。':
    'Watermark text in any language, with control over size, colour, opacity and angle, or tiled across the page as an anti-copy pattern. Word, Excel and PPT are laid out as PDF first, so the layout stays exact.',

  '逐段翻译，按原来的字号、加粗、对齐与表格结构重新排版。PDF 与 Word 输出同格式的新文件；Excel、PPT 等先排成 PDF 再翻译，版式不走样。':
    'Translated paragraph by paragraph and re-laid out with the original size, bold, alignment and table structure. PDF and Word come back in the same format; Excel and PPT are laid out as PDF first, so the layout stays exact.',

  'PDF 会绕过损坏的交叉引用表逐页重建；Word / Excel / PPT 会重新整理内部的 zip 结构，把能读出来的内容尽量救回来。':
    'PDFs are rebuilt page by page, bypassing a broken cross-reference table. Word, Excel and PPT get their internal zip structure rebuilt so as much content as possible is rescued.',

  '把文件的每一页渲染成图片，可选 {n} / {n} / {n} DPI 与 JPG、PNG 两种格式。发微信、贴到文档里、做预览图都合适。':
    'Render every page as an image at {n}, {n} or {n} DPI, in JPG or PNG. Good for chat apps, pasting into documents, or thumbnails.',

  '按原有段落重新分行，导出为 TXT 或 Markdown。Word 保留段落结构，Excel 按行列用制表符分隔，PPT 按页分段。':
    'Text is re-flowed by paragraph and exported as TXT or Markdown. Word keeps its paragraph structure, Excel uses tab-separated rows, PPT is split page by page.',

  '在成品上继续加工：盖水印、加页码、写文字层、抹掉别人盖的水印，以及把里面的内容读出来、摘出来、翻成另一种语言、跟另一份比出来。':
    'Keep working on the finished file: stamp a watermark, number the pages, write a text layer, erase someone else\'s watermark — or pull the content out, summarise it, translate it, or diff it against another file.',

  '识别引擎在本机运行，只有语言模型第一次会从 CDN 下载（约 {n}–{n} MB），之后可离线使用。图片可以直接拖进来识别。':
    'The OCR engine runs on this machine. Only the language model is downloaded from a CDN the first time (about {n}–{n} MB), and it works offline afterwards. Images can be dropped straight in.',

  '先把文件本身收拾利索：几个文件拼成一个、把不要的页拿掉、把顺序调对、把体积压小、把打不开的修好。四种格式随便传，混着来也行。':
    'Get the file itself in shape first: join several into one, drop pages you do not need, fix the order, shrink it, repair one that will not open. Any of the four formats, mixed if you like.',

  '选择工作表导出为 CSV，可选逗号 / 分号 / 制表符分隔，并带上 UTF-{n} BOM 让 Excel 正确识别中文。':
    'Pick a sheet and export it as CSV with comma, semicolon or tab separators, plus a UTF-{n} BOM so Excel reads non-Latin text correctly.',

  '识别扫描版 PDF 或图片里的中英文，结果可导出 TXT 或 Word。识别引擎在本机运行，只有语言模型首次使用时需要下载。':
    'Read Chinese and English out of scanned PDFs or images and export as TXT or Word. The engine runs on this machine; only the language model is downloaded once.',

  '同时选两份文件（格式可以不同），逐段对齐后做词级比对，用颜色标出新增、删除与替换，并给出字号、加粗、对齐、缩进的变化清单。':
    'Pick two files, in any format. Paragraphs are aligned, compared word by word, and additions, deletions and replacements are colour-coded, with a list of font size, bold, alignment and indent changes.',

  '按列表里的顺序拼接。Word / Excel / PPT 会先各自排成 PDF 再拼进来，每份文件的页面尺寸保持原样。':
    'Joined in the order shown in the list. Word, Excel and PPT are each laid out as PDF first, and every file keeps its original page size.',

  'Word / Excel / PPT 只会重新整理内部的压缩包（结构优化），不需要也不会把页面栅格化，输出仍是原格式。':
    'Word, Excel and PPT only get their internal package reorganised (structural optimisation). Pages are never rasterised and the output keeps the original format.',

  '整套站点是纯静态的，一个目录丢到任何静态托管上就能用。企业内网、离线环境同样适合 —— 文档永远不会离开你们的网络。':
    'The whole site is static: drop the folder on any static host and it works. That also suits corporate intranets and offline environments — documents never leave your network.',

  '除了 OCR 首次需要下载识别模型，其余处理都在你的设备上跑完；断网、内网、飞机上一样能用，关掉页面文件就消失了。':
    'Apart from the one-time OCR model download, everything runs on your device. It works offline, on an intranet, on a plane — close the tab and the files are gone.',

  '扫描各页文字，把「每页同一位置重复出现」的字样认作水印并擦除；擦不干净的图章水印可以改用遮盖模式，用背景色块盖住。':
    'Every page is scanned and text repeating in the same spot on each page is treated as a watermark and erased. Stubborn stamp watermarks can be covered with background-coloured blocks instead.',

  '非 PDF 的文件会先按原样排成 PDF 再处理，页面尺寸、文字位置和表格结构都保持原样；需要别的格式时再去「':
    'Non-PDF files are laid out as PDF first, keeping page size, text positions and table structure. When you need another format, go to "',

  '每一页导出一张图，多页自动打包成 ZIP。Word / Excel / PPT 会先排成 PDF 再逐页渲染。':
    'One image per page, bundled into a ZIP when there are several. Word, Excel and PPT are laid out as PDF first, then rendered page by page.',

  'Word 保留段落结构，Excel 按行列用制表符分隔，PPT 按页分段。扫描件读不到文字时用「文字识别」。':
    'Word keeps paragraph structure, Excel becomes tab-separated rows, PPT is split by page. If a scan yields no text, use "Text recognition".',

  '处理过程本身在 PDF 上完成，完成后按你选的格式再转一次；非 PDF 目标要重新排版，复杂版式可能略有出入':
    'The work itself is done on a PDF, then converted once to the format you picked. Targets other than PDF have to be re-laid out, so complex layouts may shift slightly',

  '叠加层写在新文件里，原文档内容不会被改写。想加多处内容，重复执行几次即可；非 PDF 输入会先排成 PDF。':
    'The overlay goes into a new file; the original content is never rewritten. Run it a few times to add more items. Non-PDF input is laid out as PDF first.',

  'PDF 转 Word / Excel 是按文字坐标重建的，版式越规整还原越准；扫描件请先用 OCR 识别。':
    'PDF to Word and Excel rebuilds from text coordinates, so the tidier the layout the closer the result. For scans, run OCR first.',

  '以缩略图预览每一页，拖拽调整顺序，单页旋转或删除，然后导出新的 PDF。适合把扫描件里多余的空白页清掉。':
    'Preview every page as a thumbnail, drag to reorder, rotate or delete individual pages, then export a new PDF. Handy for clearing blank pages out of scans.',

  '把多张图片按顺序合成 PDF，支持「图片原始尺寸」或「统一 A{n} 页面」，可设置页边距与横竖方向。':
    'Combine several images into one PDF in order, either at the original image size or on uniform A{n} pages, with adjustable margins and orientation.',

  '译文按原来的字号、位置与段落样式重排，原文会被同色块覆盖。在线引擎只发送待翻译的文字，文件本身不上传。':
    'The translation is re-laid out with the original size, position and paragraph style, and the source text is covered by a matching block. The online engine only receives the text to translate, never the file.',

  '抽取式摘要：只挑原文里最重要的句子，不改写也不编造，每一句都能回到原文核对。四种格式都能直接摘要。':
    'Extractive summary: only the most important sentences are picked, never rewritten or invented, and every sentence can be checked against the source. All four formats work directly.',

  '支持 PDF / DOCX / XLSX / PPTX / CSV / 图片 · 不上传、不留存':
    'Works with PDF / DOCX / XLSX / PPTX / CSV / images · no upload, no retention',

  'Word / Excel / PPT 会先按原样排成 PDF 再加，版式不走样，输出为 PDF。':
    'Word, Excel and PPT are laid out as PDF first and then stamped, so the layout stays exact. Output is PDF.',

  '每个板块里的工具都能吃 PDF、Word、Excel、PPT —— 不用先找「我是哪种文件」':
    'Every tool in every section takes PDF, Word, Excel and PPT — you never have to ask "what kind of file am I"',

  '{n} 个工具，分三个板块 · 每个都支持 PDF / Word / Excel / PPT':
    '{n} tools across three sections · every one takes PDF / Word / Excel / PPT',

  'Word / Excel / PPT 会先排成 PDF 再按页拆，拆出来的都是单页 PDF。':
    'Word, Excel and PPT are laid out as PDF first, then split; every output is a single-page PDF.',

  '在指定页面叠加文字、插入图片、用色块遮住敏感信息。原内容不会被改写，叠加层会写进新文件。':
    'Add text, insert images or cover sensitive areas with blocks on chosen pages. The original content is never rewritten; the overlay goes into a new file.',

  '批量插入页码，支持「第 X 页 / 共 Y 页」等格式，可设置起始编号与九宫格位置。':
    'Number pages in bulk with formats like "Page X of Y", a custom starting number and a nine-position anchor.',

  'PDF 会先按文字坐标还原成表格再导出；版式越规整还原越准，扫描件请先用 OCR。':
    'PDFs are rebuilt into a table from text coordinates before export — the tidier the layout the closer the result. For scans, run OCR first.',

  '有可选中文字（约 {n} 字），可以直接转成 Word / Excel / 文本':
    'Has selectable text (about {n} characters), so it can go straight to Word / Excel / text',

  'PDF / Word / Excel / PPT 都行，会自动带你去合适的工具':
    'PDF / Word / Excel / PPT all fine — we will take you to the right tool',

  '合同、病历、身份证、财务报表 —— 一旦离开本机，你就失去了对它的控制。':
    'Contracts, medical records, ID cards, financial statements — once they leave this machine you have lost control of them.',

  '轻页工具箱 · PDF、Word、Excel、PPT，一个工具全都能处理':
    'QingYe Tools · PDF, Word, Excel and PPT, all handled by one toolbox',

  '选择 PDF / Word / Excel / PPT 文件，或拖到这里':
    'Choose a PDF / Word / Excel / PPT file, or drop it here',

  'Excel / CSV / 带表格的 PDF 都能导出成 CSV。':
    'Excel, CSV and PDFs with tables can all be exported as CSV.',

  '四种格式都能直接传；不是 PDF 的会先按原样排成 PDF 再处理':
    'All four formats can be dropped in. Anything that is not a PDF is laid out as PDF first',

  'PDF、Word、Excel、PPT、图片、文本，任选目标格式。':
    'PDF, Word, Excel, PPT, images or text — pick any target format.',

  '整份或指定页面统一旋转 {n}° / {n}° / {n}°。':
    'Rotate the whole file or selected pages by {n}° / {n}° / {n}°.',

  '免费额度、文件大小上限、每日次数，还有处理到一半的广告中断。':
    'Free quotas, file size caps, daily limits — and ads interrupting you halfway through.',

  '© {n} 轻页工具箱 · 所有文档处理均在浏览器本地完成':
    '© {n} QingYe Tools · all document processing happens locally in your browser',

  '本页面为个人仿制练习作品，与 iLovePDF 官方无关。':
    'This is a personal practice project and is not affiliated with iLovePDF.',

  '把文件里的文字抽出来，导出 TXT 或 Markdown。':
    'Pull the text out of a file and export it as TXT or Markdown.',

  '{n} 页 · {n} × {n} mm · {n} KB':
    '{n} pages · {n} × {n} mm · {n} KB',

  '扫描件方向不对？选好角度和页码范围，批量把页面转正或横置。':
    'Scan sideways? Pick the angle and the page range, and straighten or rotate pages in bulk.',

  /* ---------- 结果态：处理完成后才出现的文案 ---------- */
  '没有检测到重复出现的水印。这份文件的水印可能是图片或整页背景图，试试「编辑 PDF」的遮盖色块手动处理':
    'No repeating watermark found. This file\'s watermark may be an image or a full-page background — try the cover blocks in "Edit content" instead',
  '文件由你的浏览器直接生成':
    'Generated directly by your browser',
  '下载 DOCX':
    'Download DOCX',
  '下载 ZIP':
    'Download ZIP',
  '下载 PDF':
    'Download PDF',
  '下载 TXT':
    'Download TXT',
  '下载 CSV':
    'Download CSV',
  '处理没有完成':
    'Processing did not finish',
  '再处理一个':
    'Process another',
  '处理完成':
    'Done',
  '返回重试':
    'Go back and retry',

  /* ---------- 结果态：处理完成后才出现的文案 ---------- */
  '演示站点：所有工具都可以直接使用，不需要注册或登录。':
    'Demo site: every tool works straight away, no sign-up or sign-in needed.',
  '这张图片读不了，换一张试试':
    'This image could not be read — try another one',
  '无法预览这个文件：':
    'Could not preview this file:',
  '已开始下载':
    'Download started',

  /* ---------- 导出产物：摘要与对比报告里的标题/统计/差异描述 ---------- */
  '> 原文 {n} 字 / {n} 段 / {n} 句，以下 {n} 句是按重要性挑出来的（抽取式摘要，句子均为原文）。':
    '> Source: {n} characters / {n} paragraphs / {n} sentences. The {n} sentences below were picked for importance (extractive summary — the wording is unchanged).',
  '相似度 {n}% · 新增 {n} 段 · 删除 {n} 段 · 改写 {n} 段 · 仅格式变化 {n} 段':
    'Similarity {n}% · {n} added · {n} removed · {n} rewritten · {n} formatting-only',
  '原文 {n} 字 / {n} 段 / {n} 句 · 抽取式摘要，句子均为原文':
    'Source {n} characters / {n} paragraphs / {n} sentences · Extractive summary, sentences are verbatim',
  '字号 {n} → {n} pt':
    'Font size {n} → {n} pt',
  '缩进 {n} → {n} pt':
    'Indent {n} → {n} pt',
  '· 由轻页工具箱在本地生成':
    ' · made in your browser by QingYe Tools',
  '第 {n} 组对比':
    'Comparison {n}',
  '## 关键要点':
    '## Key points',
  '## 完整摘要':
    '## Full summary',
  '## 关键词':
    '## Keywords',
  '文档对比报告':
    'Document comparison report',
  '生成时间：':
    'Generated: ',
  '· 摘要':
    ' · Summary',
  '关键要点':
    'Key points',
  '完整摘要':
    'Full summary',
  '（格式：':
    '(format: ',
  '改为加粗':
    'bold on',
  '取消加粗':
    'bold off',
  '两端对齐':
    'justify',
  '关键词':
    'Keywords',
  '_摘要':
    '_summary',
  '左对齐':
    'left',
  '右对齐':
    'right',
  '对齐':
    'align',
  '）':
    ')',
  '，':
    ', ',
  '无':
    'None',

  /* ---------- 结果卡拆分：note 与文件大小分开后的键 ---------- */
  '翻译 {n} 段 · 约 {n} 字，保留原有段落、字号与加粗 · 在线引擎':
    'Translated {n} paragraphs · about {n} characters, keeping paragraphs, font size and bold · online engine',
  '按原结构重建 {n} 页 · {n} KB → {n} KB':
    'Rebuilt {n} pages from the original structure · {n} KB → {n} KB',
  'Word → DOCX · {n} 页 · 经 PDF 中转':
    'Word → DOCX · {n} pages · via PDF',
  '{n} 字压成 {n} 句要点 · 关键词 {n} 个':
    '{n} characters reduced to {n} key sentences · {n} keywords',
  '{n} KB 已经足够精简，压不下去就原样还给你':
    '{n} KB is already lean enough — nothing more to squeeze, so it comes back as is',
  '共识别 {n} 个字符 · {n} 页':
    '{n} characters recognised · {n} pages',
  '共 {n} 行 · 分隔符 逗号':
    '{n} rows · comma delimiter',
  'Word · {n} 个字符':
    'Word · {n} characters',
  '已为 {n} 页添加水印':
    'Watermark added to {n} pages',
  '已为 {n} 页写入页码':
    'Page numbers written on {n} pages',
  '已导出 {n} 张图片':
    '{n} images exported',
  '由 {n} 张图片生成':
    'Built from {n} images',
  '共 {n} 个文件':
    '{n} files',
  '已旋转 {n} 页':
    '{n} pages rotated',
  '输出 {n} 页':
    '{n} pages output',
  '· 文件大小':
    '· file size',
  '共 {n} 个文件 · {n} 页':
    '{n} files · {n} pages',
  '保留 {n} 页':
    'Keeping {n} pages',
  '保留 {n} 页（原有 {n} 页）':
    'Keeping {n} pages (was {n})',
  '合并了 {n} 个文件，共 {n} 页':
    'Merged {n} files into {n} pages',
  '对比了 {n} 组 · 内容差异 {n} 处 · 格式差异 {n} 处':
    'Compared {n} pairs · {n} content differences · {n} formatting differences',
  '拖动左侧把手可以调整顺序':
    'Drag the handle on the left to reorder',
  '翻译 {n} 段 · 约 {n} 字，保留原有段落、字号与加粗 · 本地词库':
    'Translated {n} paragraphs · about {n} characters, keeping paragraphs, font size and bold · local dictionary',
  '翻译 {n} 段 · 约 {n} 字，保留原有段落、字号与加粗 · 在线 + 本地词库 {n} 段':
    'Translated {n} paragraphs · about {n} characters, keeping paragraphs, font size and bold · online + local dictionary for {n} paragraphs',
  '格式：':
    'Format: ',
  '_对比报告':
    '_comparison',

  /* ---------- 结果卡拆分：note 与文件大小分开后的键 ---------- */
  '译文由在线翻译接口生成，只发送了选中的文字，文件本身没有上传。':
    'The translation comes from an online translation service. Only the selected text was sent — the file itself was never uploaded.',

  /* ---------- 结果卡拆分：note 与文件大小分开后的键 ---------- */
  '两份文件的段落内容与格式完全一致。':
    'The two files are identical in both content and formatting.',

  /* ---------- 结果卡拆分：note 与文件大小分开后的键 ---------- */
  '结论：没有发现内容或格式差异。':
    'Conclusion: no content or formatting differences were found.',
  '结论：共发现 {n} 处内容差异、{n} 处格式差异。':
    'Conclusion: {n} content differences and {n} formatting differences were found.',

  /* ---------- 结果卡拆分：note 与文件大小分开后的键 ---------- */
  '原文 {n} 字 · {n} 段 · 选出 {n} 句':
    'Source {n} characters · {n} paragraphs · {n} sentences picked',
  '这次用的是本地词库，只做词级替换，专有名词与长句可能不够通顺；联网后把引擎换成「在线」质量会好很多。':
    'This run used the local dictionary only, so it is word-by-word replacement — proper nouns and long sentences may read awkwardly. With a connection, switch the engine to Online for much better quality.',
  '有 {n} 段在线接口没返回，改用本地词库逐词替换，这几段需要人工再看一眼。':
    '{n} paragraphs got no response from the online service, so they fell back to the local dictionary — please give those a second look.',
};

Object.assign(window.I18N_DICT.en, {
  /* ==================== 板块 / 卡片 ==================== */
  'PDF、Word、Excel、PPT、图片之间任意互转': 'Convert freely between PDF, Word, Excel, PPT and images',
  '所有处理都跑在浏览器里，没有上传，也就没有泄露和留存。': 'Everything runs in the browser. Nothing is uploaded, so nothing can leak or linger.',
  '大多数网站要先把文件传到别人的服务器上，处理完再还给你': 'Most sites make you upload the file to someone else\'s server first, then hand it back',
  '合并、拆分、排序、压缩与修复，把文件整理成你要的样子': 'Merge, split, reorder, compress and repair until the file looks the way you want',
  '本站所有操作都由浏览器内的引擎完成，断网也能继续用。': 'Every operation runs on an engine inside your browser — it even works offline.',
  '每一页导出一张 JPG / PNG，多页自动打包。': 'One JPG / PNG per page, bundled automatically when there are several.',
  'JPG、PNG 合成一份 PDF，可调页面与留白。': 'Combine JPG and PNG files into one PDF, with page size and margins you control.',
  '水印、页码、叠加内容，以及识别、摘要、翻译与对比': 'Watermarks, page numbers, overlays — plus recognition, summaries, translation and comparison',
  '可以合成一份 PDF，也可以直接识别里面的文字': 'You can combine them into one PDF, or read the text straight out of them',
  '多个文件按顺序拼成一个，四种格式可以混着来。': 'Several files joined into one in order — the four formats can be mixed.',
  '在尽量保持清晰的前提下减小体积，原格式输出。': 'Smaller files while staying legible, in the original format.',
  '两份文件差在哪：段落增删、字词改动一目了然。': 'See exactly where two files differ: added or removed paragraphs, changed words.',
  '大文件也不用排队，处理速度取决于你的电脑。': 'No queue even for big files — speed depends on your machine.',
  '反馈与建议：hi@qingye.tools': 'Feedback: hi@qingye.tools',
  '源文件是什么格式都行，这里只决定输出成什么': 'The source can be any format; this only decides the output',
  '打开就能用，没有试用期、没有设备数限制。': 'Open it and use it: no trial period, no device limit.',
  '打不开、报错的文件，重新生成一份能用的。': 'For files that will not open: rebuilds a usable copy.',
  '可以一次选多个文件，之后还能拖动调整顺序': 'Pick several files at once, then drag to reorder',
  '拖动缩略图调整顺序 · 悬停可旋转或删除': 'Drag thumbnails to reorder · hover to rotate or delete',
  '强力压缩会把页面转成图片，文字将无法选中': 'Strong compression turns pages into images, so text is no longer selectable',
  '留空 = 全部页面，例如 {n}-{n},{n}': 'Leave empty for all pages, e.g. {n}-{n},{n}',
  '文字水印，可调透明度、角度与平铺密度。': 'Text watermark with adjustable opacity, angle and tiling.',
  '留空表示全部页面，例如 {n},{n}-{n}': 'Leave empty for all pages, e.g. {n},{n}-{n}',
  '图片 · {n} 页 · {n} KB': 'Image · {n} pages · {n} KB',
  '几页的长文压成几行要点，不用逐字读。': 'A few pages reduced to a few bullets — no need to read every word.',
  '中英互译，字体、字号与段落样式照旧。': 'Translate between Chinese and English, keeping font, size and paragraph styles.',
  '例如 {n}-{n},{n},{n}-{n}': 'e.g. {n}-{n},{n},{n}-{n}',
  '查看整理与优化全部 {n} 个工具': 'See all {n} Organize tools',
  '查看编辑与增强全部 {n} 个工具': 'See all {n} Edit tools',
  '按页拆成多个文件，或只取其中几页。': 'Split into one file per page, or take only some pages.',
  '自动找出反复出现的文字水印并擦掉。': 'Finds text watermarks that repeat and erases them.',
  '在页面上叠加文字、图片或遮盖色块。': 'Add text, images or covering blocks on the page.',
  '扫描件、截图也能变成可复制的文字。': 'Scans and screenshots become copyable text.',
  '用逗号分隔多段，短横线表示连续范围': 'Separate ranges with commas; a hyphen means a continuous range',
  '结构优化（推荐 · 文字仍可选中）': 'Structural optimisation (recommended · text stays selectable)',
  '查看格式转换全部 {n} 个工具': 'See all {n} Convert tools',
  '强力压缩（重新栅格化，体积最小）': 'Strong compression (re-rasterised, smallest file)',
  'Excel 工作簿（.xlsx）': 'Excel workbook (.xlsx)',
  '关掉后 Excel 可能显示乱码': 'With this off, Excel may show garbled text',
  '把文件拖到这里，或点下面的按钮': 'Drop your file here, or use the button below',
  '把这套工具箱放在自己的服务器上': 'Host this toolbox on your own server',
  '拖动排序、旋转或删掉任意页面。': 'Drag to reorder, rotate or delete any page.',
  '位置、起始页、格式都能自己定。': 'Position, starting number and format are all yours to set.',
  'PPT 演示文稿（.pptx）': 'PPT presentation (.pptx)',
  '{n} DPI（印刷级，较慢）': '{n} DPI (print quality, slower)',
  '表格转 CSV · 轻页工具箱': 'Tables to CSV · QingYe Tools',
  '图片转 PDF · 轻页工具箱': 'Images to PDF · QingYe Tools',
  '第 {n} 页 / 共 N 页': 'Page {n} of N',
  '{n} 页 · {n} KB': '{n} pages · {n} KB',
  'Word 文档（.docx）': 'Word document (.docx)',
  '在每页开头写上「第 N 页」': 'Write "Page N" at the top of each page',
  '选择 图片 文件，或拖到这里': 'Choose an image, or drop it here',
  '只记得几个字也行，包含即匹配': 'A few characters are enough — any match counts',
  '页数多时可以先试一页看看效果': 'For long files, try a single page first',
  '在线优先，失败自动用本地词库': 'Online first, falling back to the local glossary',
  '整理与优化 · 轻页工具箱': 'Organize · QingYe Tools',
  '编辑与增强 · 轻页工具箱': 'Edit · QingYe Tools',
  '所有工作表（打包 ZIP）': 'All sheets (as a ZIP)',
  'Excel 有多张表时生效': 'Applies when the Excel file has several sheets',
  '带 UTF-{n} BOM': 'With UTF-{n} BOM',
  '支持中文，最长 {n} 字': 'Any language, up to {n} characters',
  '留空 = 自动检测重复文字': 'Leave empty to detect repeating text automatically',
  '{n} 个工具，无需注册': '{n} tools, no sign-up',
  '点进去就能用，不需要注册': 'Open and use it, no sign-up needed',
  '上传这一步，本身就是风险': 'The upload itself is the risk',
  '全部工具 · 轻页工具箱': 'All tools · QingYe Tools',
  '四种格式都能直接拖进来。': 'All four formats can be dropped straight in.',
  '格式转换 · 轻页工具箱': 'Convert · QingYe Tools',
  '合并文件 · 轻页工具箱': 'Merge files · QingYe Tools',
  '拆分文件 · 轻页工具箱': 'Split file · QingYe Tools',
  '排列页面 · 轻页工具箱': 'Arrange pages · QingYe Tools',
  '旋转页面 · 轻页工具箱': 'Rotate pages · QingYe Tools',
  '压缩文件 · 轻页工具箱': 'Compress file · QingYe Tools',
  '修复文件 · 轻页工具箱': 'Repair file · QingYe Tools',
  'CSV 表格（.csv）': 'CSV table (.csv)',
  '转成图片 · 轻页工具箱': 'To images · QingYe Tools',
  '提取文字 · 轻页工具箱': 'Extract text · QingYe Tools',
  '添加水印 · 轻页工具箱': 'Add watermark · QingYe Tools',
  'PDF 文档（.pdf）': 'PDF document (.pdf)',
  '去除水印 · 轻页工具箱': 'Remove watermark · QingYe Tools',
  '字被切一半就把它调大一点': 'If letters get clipped, increase this a little',
  '添加页码 · 轻页工具箱': 'Add page numbers · QingYe Tools',
  '编辑内容 · 轻页工具箱': 'Edit content · QingYe Tools',
  '文字识别 · 轻页工具箱': 'Text recognition · QingYe Tools',
  '智能摘要 · 轻页工具箱': 'Summary · QingYe Tools',
  '文档翻译 · 轻页工具箱': 'Translate document · QingYe Tools',
  '只用本地词库（完全离线）': 'Local glossary only (fully offline)',
  '文档对比 · 轻页工具箱': 'Compare documents · QingYe Tools',
  '全部在你的浏览器里完成': 'All done inside your browser',
  '三个板块，覆盖所有处理': 'Three sections that cover everything',
  '{n} DPI（屏幕）': '{n} DPI (screen)',
  '{n} DPI（推荐）': '{n} DPI (recommended)',
  '{n} DPI（打印）': '{n} DPI (print)',
  '每页另起一页，方便对照': 'Start a new page each time, easier to compare',
  '{n} DPI（网页）': '{n} DPI (web)',
  '{n} DPI（常用）': '{n} DPI (common)',
  '中文 + 英文（推荐）': 'Chinese + English (recommended)',
  '与原文件相同（最保真）': 'Same as the original (most faithful)',
  '全部 {n} 个工具': 'All {n} tools',
  '为什么不用在线转换站': 'Why not use an online converter',
  '其余 {n} 个 →': '{n} more →',
  '全部在浏览器里完成。': 'All done in the browser.',
  '页 · {n} KB': 'pages · {n} KB',
  'JPG 图片（逐页）': 'JPG images (one per page)',
  'PNG 图片（逐页）': 'PNG images (one per page)',
  '选 A{n} 时生效': 'Applies when A{n} is selected',
  '留空 = 所有页面': 'Leave empty for all pages',
  '较清晰（{n}%）': 'Sharper ({n}%)',
  '纯文本（.txt）': 'Plain text (.txt)',
  '留白越多，图片越小': 'More margin means a smaller image',
  '会从这一页开始编号': 'Numbering starts from this page',
  '四种格式全部支持': 'All four formats supported',
  '文件不上传服务器': 'Files are never uploaded',
  '文件只在你电脑上': 'Files stay on your machine',
  '顺时针 {n}°': 'Clockwise {n}°',
  '逆时针 {n}°': 'Counter-clockwise {n}°',
  '较小（{n}%）': 'Smaller ({n}%)',
  '均衡（{n}%）': 'Balanced ({n}%)',
  '仅对强力压缩有效': 'Only applies to strong compression',
  '{n}%（推荐）': '{n}% (recommended)',
  '第一页不显示页码': 'Hide the number on the first page',
  '占页面宽度的比例': 'Share of the page width',
  '要写在页面上的字': 'Text to place on the page',
  '表格转 CSV': 'Tables to CSV',
  '图片转 PDF': 'Images to PDF',
  '用得最多的几个': 'Most used tools',
  '{n} 种格式': '{n} formats',
  '这里没有服务器': 'There is no server here',
  '{n} 个工具': '{n} tools',
  '」转一次即可。': '" once to get it.',
  '都能直接拖进来': 'can all be dropped in',
  '这些也能帮上忙': 'These can help too',
  '每一页一个文件': 'One file per page',
  '导出新 PDF': 'Export new PDF',
  '旋转 {n}°': 'Rotate {n}°',
  '首行作为标题行': 'Use the first row as the header',
  'TXT 纯文本': 'TXT plain text',
  '仅第一个工作表': 'First sheet only',
  '统一 A{n}': 'Uniform A{n}',
  '平铺开启时忽略': 'Ignored while tiling is on',

  /* ==================== UI 小字 ==================== */
  '平铺成防伪底纹': 'Tile as an anti-copy pattern',
  '自动取页面底色': 'Sample the page background automatically',
  '第 {n} 页': 'Page {n}',
  '中文 → 英文': 'Chinese → English',
  '英文 → 中文': 'English → Chinese',
  '进入这个板块': 'Open this section',
  '没有等待队列': 'No queue',
  '本地处理方案': 'Local processing',
  '— 或者 —': '— or —',
  '+ 继续添加': '+ Add more',
  '转成其他格式': 'Convert to another format',
  '作用页码范围': 'Page range to apply to',
  'PDF 文档': 'PDF document',
  '按原分页断开': 'Break at original page breaks',
  'JPG 质量': 'JPG quality',
  '保留分页标记': 'Keep page markers',
  '导出 CSV': 'Export CSV',
  '合成 PDF': 'Build PDF',
  '跟随图片尺寸': 'Match image size',
  '写入叠加内容': 'Write overlay',
  '只用在线接口': 'Online engine only',
  '轻页工具箱': 'QingYe Tools',
  '整理与优化': 'Organize',
  '编辑与增强': 'Edit & Enhance',
  '全都能处理': 'handles them all',
  '排队与限额': 'Queues and quotas',
  '还能用它做': 'Also works for',
  '个文件 ·': 'files ·',
  '按页码范围': 'By page range',
  '恢复原顺序': 'Restore order',
  '删除这一页': 'Delete this page',
  '渲染分辨率': 'Render resolution',
  '图片清晰度': 'Image resolution',
  '开始去水印': 'Remove watermark',
  '加到哪一页': 'Apply to which pages',
  '合并文件': 'Merge files',
  '拆分文件': 'Split file',
  '排列页面': 'Arrange pages',
  '旋转页面': 'Rotate pages',
  '压缩文件': 'Compress file',
  '修复文件': 'Repair file',
  '格式转换': 'Convert',
  '转成图片': 'To images',
  '提取文字': 'Extract text',
  '添加水印': 'Add watermark',
  '去除水印': 'Remove watermark',
  '添加页码': 'Add page numbers',
  '编辑内容': 'Edit content',
  '文字识别': 'Text recognition',
  '智能摘要': 'Summary',
  '文档翻译': 'Translate document',
  '文档对比': 'Compare documents',
  '全部工具': 'All tools',
  '开始使用': 'Get started',
  '一个工具': 'one toolbox',
  '选择文件': 'Choose a file',
  '不要账号': 'No account',
  '先试试看': 'Try it out',
  '搜索工具': 'Search tools',
  '开始合并': 'Merge now',
  '相关工具': 'Related tools',
  '导成图片': 'Export as images',
  '开始拆分': 'Split now',
  '拆分方式': 'Split mode',
  '页码范围': 'Page range',
  '开始旋转': 'Rotate now',
  '旋转角度': 'Angle',
  '开始压缩': 'Compress now',
  '压缩方式': 'Compression mode',
  '图片质量': 'Image quality',
  '开始修复': 'Repair now',
  '开始转换': 'Convert now',
  '导出图片': 'Export images',
  '图片格式': 'Image format',
  '导出格式': 'Export format',
  '逗号 ,': 'Comma ,',
  '分号 ;': 'Semicolon ;',
  '导出范围': 'Export range',
  '识别文字': 'Recognise text',
  '页面尺寸': 'Page size',
  '输出格式': 'Output format',
  '水印文字': 'Watermark text',
  '不透明度': 'Opacity',
  '遮盖颜色': 'Cover colour',
  '覆盖外扩': 'Cover padding',
  '页码格式': 'Number format',
  '底部居中': 'Bottom centre',
  '底部右侧': 'Bottom right',
  '底部左侧': 'Bottom left',
  '顶部居中': 'Top centre',
  '顶部右侧': 'Top right',
  '顶部左侧': 'Top left',
  '起始页码': 'Start at',
  '叠加什么': 'What to add',
  '遮盖色块': 'Cover block',
  '文字内容': 'Text',
  '选择图片': 'Choose an image',
  '最后一页': 'Last page',
  '左侧居中': 'Middle left',
  '右侧居中': 'Middle right',
  '开始识别': 'Recognise now',
  '识别语言': 'OCR language',
  '识别页码': 'Pages to recognise',
  '生成摘要': 'Summarise',
  '摘要长度': 'Summary length',
  '开始翻译': 'Translate now',
  '翻译方向': 'Direction',
  '翻译引擎': 'Engine',
  '开始对比': 'Compare now',
  '看全部': 'See all',
  '原格式': 'Original',
  '转换成': 'Convert to',
  '清晰度': 'Resolution',
  '分隔符': 'Delimiter',
  '制表符': 'Tab',
  '页边距': 'Margin',
  '距边距': 'Edge distance',
  '未选择': 'None',
  '第一页': 'First page',
  '指定页': 'Specific page',
  '所有页': 'All pages',
  '仅中文': 'Chinese only',
  '仅英文': 'English only',
  '整理': 'Organize',
  '转换': 'Convert',
  '编辑': 'Edit',
  '全部': 'All',
  '登录': 'Sign in',
  '任选': 'Any',
  '隐私': 'Privacy',
  '条款': 'Terms',
  '图片': 'Image',
  '首页': 'Home',
  '清空': 'Clear',
  '压缩': 'Compress',
  '拆分': 'Split',
  '选项': 'Options',
  '移除': 'Remove',
  '保留': 'Keep',
  '纸张': 'Paper',
  '方向': 'Orientation',
  '纵向': 'Portrait',
  '横向': 'Landscape',
  '自动': 'Auto',
  '字号': 'Size',
  '颜色': 'Colour',
  '位置': 'Position',
  '居中': 'Centre',
  '顶部': 'Top',
  '底部': 'Bottom',
  '左侧': 'Left',
  '右侧': 'Right',
  '文字': 'Text',
  '宽度': 'Width',
  '高度': 'Height',
  '页码': 'Page number',
  '左上': 'Top left',
  '右上': 'Top right',
  '正中': 'Centre',
  '左下': 'Bottom left',
  '右下': 'Bottom right',
  '简短': 'Short',
  '适中': 'Medium',
  '详细': 'Detailed',
  '共': 'Total',
  '页': 'pages',
  'Markdown（.md）': 'Markdown (.md)',
  'A{n}（{n} × {n}）': 'A{n} ({n} × {n})',

  /* hero 标题是三个文本节点拼出来的，空格得写在译文里 */
  'PDF、Word、Excel、PPT，': 'PDF, Word, Excel and PPT — ',
  '一个工具': 'one toolbox',
  '全都能处理': ' handles them all'
});
