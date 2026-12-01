/* ===========================================================
   智能摘要 & 文档翻译
   - 摘要：抽取式（词频 + 位置 + 长度）打分，全程本地
   - 翻译：在线接口优先，失败自动降级到内置词库；译文按原来的
     字号 / 位置 / 段落样式重新排版，尽量保持版式
   =========================================================== */
(function () {
  const AI = {};
  const CJK = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u303f]/;

  /* 产物正文也要跟着界面语言走：英文用户导出的摘要不该是中文标题。
     i18n.js 还没加载时退化成原文，不影响任何流程。 */
  const T = (s, ...a) => (window.T ? window.T(s, ...a) : s);

  const STOP_CN = '的 了 和 与 及 或 是 在 有 为 对 就 也 都 而 及其 以及 并且 但是 因为 所以 如果 可以 我们 你们 他们 这个 那个 这些 那些 一个 一种 以上 以下 通过 进行 用于 由于 根据 关于 对于 其中 已经 需要 应该 可能 非常 十分 比较 同时 然后 因此 目前 例如 比如 包括 不 没 无 很 更 最 其 之 此 该 各 每 等 将 被 把 让 从 到 并 且 则 即 又 还 再 才 只'.split(/\s+/);
  const STOP_EN = ('the a an and or of to in for on with as by at from is are was were be been being this that these those it its ' +
    'we you they he she i my our your their not no but if then than so such can could will would should may might must ' +
    'has have had do does did which who whom whose what when where how all any both each more most other some only own same ' +
    'very just about into over under between during before after above below up down out off again further once here there').split(/\s+/);

  const stopSet = new Set(STOP_CN.concat(STOP_EN));

  function stripExt(name) {
    return String(name || 'output').replace(/\.[^.]+$/, '');
  }

  /* ---------------- 取文本 ---------------- */
  /* 统一成「段落数组」，PDF 按行、Word 按段、TXT 按行 */
  AI.extract = async function (file, onProgress) {
    const model = await window.DIFF.model(file, onProgress);
    return model;
  };

  /* ---------------- 句子切分 ---------------- */
  function splitSentences(text) {
    const out = [];
    let buf = '';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      buf += ch;
      if (/[。！？；!?;]/.test(ch)) {
        /* 英文句点后接空格再大写才算断句，避免 3.5 / Mr. 被切开 */
        const rest = text.slice(i + 1, i + 3);
        if (!/[”"’')）]/.test(rest[0] || '') || /[。！？!?；;]/.test(ch)) {
          if (buf.trim().length > 1) out.push(buf.trim());
          buf = '';
        }
      } else if (ch === '.' && /\s/.test(text[i + 1] || '') && /[A-Z0-9]/.test(text[i + 2] || '')) {
        if (buf.trim().length > 1) out.push(buf.trim());
        buf = '';
      } else if (ch === '\n') {
        if (buf.trim().length > 1) out.push(buf.trim());
        buf = '';
      }
    }
    if (buf.trim().length > 1) out.push(buf.trim());
    return out;
  }

  /* ---------------- 词条切分（中文按 2-gram） ---------------- */
  function termsOf(text) {
    const out = [];
    const lower = String(text).toLowerCase();
    const latin = lower.match(/[a-z][a-z0-9-]{1,}/g) || [];
    latin.forEach((w) => { if (!stopSet.has(w)) out.push(w); });
    const cjkRuns = lower.match(/[\u4e00-\u9fff]+/g) || [];
    cjkRuns.forEach((run) => {
      for (let i = 0; i < run.length - 1; i++) {
        const t = run.slice(i, i + 2);
        if (!stopSet.has(t)) out.push(t);
      }
      if (run.length === 1) out.push(run);
    });
    return out;
  }

  /* ---------------- 智能摘要 ---------------- */
  AI.summary = async function (file, opt, onProgress) {
    const model = await AI.extract(file, onProgress);
    if (onProgress) onProgress(40, '正在分析段落');

    const paragraphs = model.blocks.map((b) => String(b.text || '')).filter((t) => t.length > 1);
    const fullText = paragraphs.join('\n');
    if (fullText.replace(/\s/g, '').length < 40) {
      throw new Error('这份文件里没有足够的文字可以摘要（可能是扫描件，先用 OCR 识别）');
    }

    /* 句子池：保留来源段落序号，便于按原文顺序输出 */
    const sentences = [];
    paragraphs.forEach((p, pi) => {
      splitSentences(p).forEach((s) => {
        if (s.replace(/\s/g, '').length >= 6) sentences.push({ text: s, pi: pi, idx: sentences.length });
      });
    });
    if (!sentences.length) throw new Error('没有切出可用的句子');

    /* 全局词频 */
    const freq = new Map();
    sentences.forEach((s) => termsOf(s.text).forEach((t) => freq.set(t, (freq.get(t) || 0) + 1)));
    const maxFreq = Math.max.apply(null, Array.from(freq.values()).concat([1]));

    const total = sentences.length;
    sentences.forEach((s) => {
      const terms = termsOf(s.text);
      let score = 0;
      terms.forEach((t) => { score += (freq.get(t) || 0) / maxFreq; });
      score = terms.length ? score / Math.sqrt(terms.length) : 0;
      /* 位置加权：开头与结尾更容易是结论 */
      const pos = s.idx / Math.max(1, total - 1);
      const posW = pos < 0.18 ? 1.35 : pos > 0.85 ? 1.12 : 1;
      /* 太短像标题碎片，太长像废话，都给点惩罚 */
      const len = s.text.length;
      const lenW = len < 12 ? 0.72 : len > 110 ? 0.82 : 1;
      /* 带数字、百分比、结论词的句子更值得留 */
      const kwW = /(\d+(\.\d+)?%?|第[一二三四五六七八九十]|结论|因此|综上|建议|风险|合计|总计|重点)/.test(s.text) ? 1.18 : 1;
      s.score = score * posW * lenW * kwW;
    });

    const ratio = opt.len === 'short' ? 0.12 : opt.len === 'long' ? 0.3 : 0.2;
    const want = Math.max(3, Math.min(14, Math.round(total * ratio)));
    const picked = sentences.slice().sort((a, b) => b.score - a.score).slice(0, want)
      .sort((a, b) => a.idx - b.idx);

    /* 关键要点：把选中句子按来源段落归并 */
    const points = [];
    picked.forEach((s) => {
      const last = points[points.length - 1];
      if (last && last.pi === s.pi && (last.text + s.text).length < 96) last.text += s.text;
      else points.push({ pi: s.pi, text: s.text });
    });

    const keywords = Array.from(freq.entries())
      .filter(([t]) => t.length >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 30)
      .map((x) => x[0])
      .filter((t, i, arr) => !arr.slice(0, i).some((p) => p.indexOf(t) >= 0));

    const stats = {
      paragraphs: paragraphs.length,
      sentences: total,
      chars: fullText.length,
      picked: picked.length
    };

    /* ---- 组织输出 ---- */
    const title = stripExt(file.name);
    const mdLines = [];
    mdLines.push('# ' + title + T(' · 摘要'));
    mdLines.push('');
    mdLines.push(T('> 原文 {n} 字 / {n} 段 / {n} 句，以下 {n} 句是按重要性挑出来的（抽取式摘要，句子均为原文）。',
      stats.chars, stats.paragraphs, stats.sentences, stats.picked));
    mdLines.push('');
    mdLines.push(T('## 关键要点'));
    points.forEach((p, i) => mdLines.push((i + 1) + '. ' + p.text));
    mdLines.push('');
    mdLines.push(T('## 关键词'));
    mdLines.push(keywords.slice(0, 12).join(' · '));
    mdLines.push('');
    mdLines.push(T('## 完整摘要'));
    picked.forEach((s) => mdLines.push('- ' + s.text));

    let blob, name;
    if (opt.format === 'docx') {
      const paras = [];
      paras.push({ runs: [{ text: title + T(' · 摘要'), bold: true, size: 16 }], spaceAfter: 6 });
      paras.push({ runs: [{ text: T('原文 {n} 字 / {n} 段 / {n} 句 · 抽取式摘要，句子均为原文',
        stats.chars, stats.paragraphs, stats.sentences), size: 9, color: '#6B7280' }], spaceAfter: 12 });
      paras.push({ runs: [{ text: T('关键要点'), bold: true, size: 12 }], spaceAfter: 4 });
      points.forEach((p, i) => paras.push({
        runs: [{ text: (i + 1) + '. ' + p.text, size: 10.5 }], spaceAfter: 3
      }));
      paras.push({ runs: [{ text: T('关键词'), bold: true, size: 12 }], spaceBefore: 8, spaceAfter: 4 });
      paras.push({ runs: [{ text: keywords.slice(0, 12).join(' · '), size: 10, color: '#4B5563' }], spaceAfter: 10 });
      paras.push({ runs: [{ text: T('完整摘要'), bold: true, size: 12 }], spaceAfter: 4 });
      picked.forEach((s) => paras.push({ runs: [{ text: '· ' + s.text, size: 10.5 }], spaceAfter: 3 }));
      blob = window.OFFICE.buildDocxRich(paras, {});
      name = title + T('_摘要') + '.docx';
    } else {
      const text = mdLines.join('\n') + '\n';
      blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      name = title + T('_摘要') + (opt.format === 'md' ? '.md' : '.txt');
    }

    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    /* 原来这一行把数字夹在 <b> 之间，文本节点被切成「原文」「字 ·」「段 · 选出」「句」四个碎片。
       碎片在英文、印地语里语序完全不同，根本拼不回通顺的句子，所以整句走一次 T()，
       再把数字包回 <b>（数字在各语言里都是阿拉伯数字，位置由译文决定，不会错位）。 */
    const NUMRE = /\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?/g;
    const meta = T('原文 {n} 字 · {n} 段 · 选出 {n} 句', stats.chars, stats.paragraphs, stats.picked)
      .replace(NUMRE, '<b>$&</b>');
    /* 预览里的句子与关键词是用户原文，标 data-no-i18n 免得被当成界面文案翻掉 */
    const previewHtml =
      '<div class="sum-card">' +
        /* meta 已经在构建时翻译过了，而且为了保留数字加粗必须插 <b>，
           DOM 阶段会被拆成「原文」「字 ·」等碎片再翻一次，反而翻坏 —— 整块排除 */
        '<div class="sum-meta" data-no-i18n>' + meta + '</div>' +
        '<ol class="sum-points">' + points.map((p) => '<li data-no-i18n>' + esc(p.text) + '</li>').join('') + '</ol>' +
        '<div class="sum-keys">' + keywords.slice(0, 10).map((k) => '<span data-no-i18n>' + esc(k) + '</span>').join('') + '</div>' +
      '</div>';

    return {
      blob: blob,
      name: name,
      note: stats.chars + ' 字压成 ' + stats.picked + ' 句要点 · 关键词 ' + Math.min(12, keywords.length) + ' 个',
      previewHtml: previewHtml
    };
  };

  /* ===========================================================
     翻译
     =========================================================== */
  /* 本地词库：词级替换，完全离线。适合术语、标题、短句。 */
  const DICT_CN_EN = ('报告=report;文件=file;文档=document;目录=contents;摘要=summary;结论=conclusion;建议=suggestion;' +
    '问题=issue;原因=cause;分析=analysis;数据=data;表格=table;图=figure;结果=result;方法=method;步骤=step;' +
    '项目=project;计划=plan;目标=goal;任务=task;进度=progress;完成=complete;开始=start;结束=end;时间=time;' +
    '日期=date;版本=version;修订=revision;作者=author;部门=department;公司=company;客户=client;用户=user;' +
    '产品=product;服务=service;系统=system;功能=function;需求=requirement;设计=design;开发=development;测试=test;' +
    '上线=launch;维护=maintenance;质量=quality;成本=cost;价格=price;金额=amount;收入=revenue;利润=profit;' +
    '预算=budget;费用=expense;合同=contract;协议=agreement;条款=term;风险=risk;安全=security;权限=permission;' +
    '账号=account;密码=password;登录=login;注册=register;管理=management;管理员=administrator;操作=operation;' +
    '说明=description;注意=note;警告=warning;错误=error;成功=success;失败=failure;确认=confirm;取消=cancel;' +
    '提交=submit;保存=save;删除=delete;修改=modify;查询=query;搜索=search;导入=import;导出=export;上传=upload;' +
    '下载=download;打印=print;发送=send;接收=receive;消息=message;通知=notification;邮件=email;附件=attachment;' +
    '会议=meeting;记录=record;参与=attend;讨论=discussion;决定=decision;负责人=owner;联系=contact;电话=phone;' +
    '地址=address;姓名=name;编号=number;数量=quantity;单位=unit;总计=total;合计=sum;平均=average;最大=maximum;' +
    '最小=minimum;增加=increase;减少=decrease;变化=change;对比=comparison;差异=difference;原因=reason;影响=impact;' +
    '方案=solution;策略=strategy;流程=process;标准=standard;规范=specification;要求=requirement;检查=check;' +
    '审核=review;批准=approve;签字=signature;日期=date;季度=quarter;年度=annual;月份=month;本周=this week;' +
    '明年=next year;去年=last year;同比=year on year;环比=month on month;增长=growth;下降=decline;占比=share;' +
    '销售额=sales;产量=output;库存=inventory;订单=order;供应商=supplier;采购=procurement;物流=logistics;' +
    '生产=production;质量检验=quality inspection;不良率=defect rate;返工=rework;交付=delivery;验收=acceptance;' +
    '技术=technology;研发=research and development;专利=patent;合规=compliance;审计=audit;财务=finance;' +
    '人力资源=human resources;培训=training;招聘=recruitment;绩效=performance;考核=assessment;薪酬=compensation;' +
    '薪酬福利=benefits;员工=employee;经理=manager;主管=supervisor;工程师=engineer;团队=team;协作=collaboration;' +
    '沟通=communication;目标=objective;指标=metric;关键=key;重要=important;必须=must;可以=can;需要=need;' +
    '包括=including;例如=for example;以及=and;但是=but;因此=therefore;所以=so;如果=if;然后=then;目前=currently;' +
    '同时=meanwhile;此外=in addition;总之=in summary;首先=first;其次=second;最后=finally').split(';').map((pair) => pair.split('=')).filter((p) => p.length === 2);

  const DICT_EN_CN = (function () {
    const map = {};
    DICT_CN_EN.forEach(([cn, en]) => {
      const k = en.toLowerCase();
      if (!map[k]) map[k] = cn;
    });
    ('report=报告;file=文件;document=文档;contents=目录;summary=摘要;conclusion=结论;suggestion=建议;issue=问题;' +
     'cause=原因;analysis=分析;data=数据;table=表格;figure=图;result=结果;method=方法;step=步骤;project=项目;' +
     'plan=计划;goal=目标;task=任务;progress=进度;complete=完成;start=开始;end=结束;time=时间;date=日期;' +
     'version=版本;revision=修订;author=作者;department=部门;company=公司;client=客户;user=用户;product=产品;' +
     'service=服务;system=系统;function=功能;requirement=需求;design=设计;development=开发;test=测试;launch=上线;' +
     'maintenance=维护;quality=质量;cost=成本;price=价格;amount=金额;revenue=收入;profit=利润;budget=预算;' +
     'expense=费用;contract=合同;agreement=协议;term=条款;risk=风险;security=安全;permission=权限;account=账号;' +
     'password=密码;login=登录;register=注册;management=管理;administrator=管理员;operation=操作;description=说明;' +
     'note=注意;warning=警告;error=错误;success=成功;failure=失败;confirm=确认;cancel=取消;submit=提交;save=保存;' +
     'delete=删除;modify=修改;query=查询;search=搜索;import=导入;export=导出;upload=上传;download=下载;print=打印;' +
     'send=发送;receive=接收;message=消息;notification=通知;email=邮件;attachment=附件;meeting=会议;record=记录;' +
     'discussion=讨论;decision=决定;owner=负责人;contact=联系;phone=电话;address=地址;name=姓名;number=编号;' +
     'quantity=数量;unit=单位;total=总计;sum=合计;average=平均;increase=增加;decrease=减少;change=变化;' +
     'comparison=对比;difference=差异;impact=影响;solution=方案;strategy=策略;process=流程;standard=标准;' +
     'check=检查;review=审核;approve=批准;signature=签字;quarter=季度;annual=年度;month=月份;growth=增长;' +
     'sales=销售额;output=产量;inventory=库存;order=订单;supplier=供应商;procurement=采购;logistics=物流;' +
     'production=生产;delivery=交付;acceptance=验收;technology=技术;patent=专利;compliance=合规;audit=审计;' +
     'finance=财务;training=培训;performance=绩效;assessment=考核;employee=员工;manager=经理;supervisor=主管;' +
     'engineer=工程师;team=团队;communication=沟通;objective=目标;metric=指标;key=关键;important=重要;' +
     'must=必须;can=可以;need=需要;including=包括;therefore=因此;however=但是;if=如果;then=然后;currently=目前;' +
     'meanwhile=同时;finally=最后;first=首先;second=其次').split(';').map((p) => p.split('=')).forEach(([en, cn]) => {
      if (en && cn && !map[en]) map[en] = cn;
    });
    return map;
  })();

  const CN_KEYS = DICT_CN_EN.map((p) => p[0]).sort((a, b) => b.length - a.length);
  const CN_MAP = {};
  DICT_CN_EN.forEach(([cn, en]) => { CN_MAP[cn] = en; });

  /* 本地词库翻译：最长匹配替换，保持原文顺序 */
  function offlineTranslate(text, dir) {
    if (dir === 'en2zh') {
      let out = String(text);
      const words = Object.keys(DICT_EN_CN).sort((a, b) => b.length - a.length);
      words.forEach((w) => {
        const re = new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi');
        out = out.replace(re, DICT_EN_CN[w]);
      });
      return out;
    }
    let out = '';
    let i = 0;
    const s = String(text);
    while (i < s.length) {
      let hit = null;
      for (let k = 0; k < CN_KEYS.length; k++) {
        const key = CN_KEYS[k];
        if (s.startsWith(key, i)) { hit = key; break; }
      }
      if (hit) {
        out += (out && /[A-Za-z]$/.test(out) ? ' ' : '') + CN_MAP[hit] + ' ';
        i += hit.length;
      } else {
        const ch = s[i];
        out += CJK.test(ch) ? ch : ch;
        i++;
      }
    }
    return out.replace(/\s+/g, ' ').trim();
  }

  const LANG = { zh2en: ['zh-CN', 'en'], en2zh: ['en', 'zh-CN'] };

  async function viaMyMemory(text, dir) {
    const pair = LANG[dir].join('|');
    const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text.slice(0, 480)) +
      '&langpair=' + encodeURIComponent(pair);
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    const t = json && json.responseData && json.responseData.translatedText;
    if (!t) throw new Error('没有返回译文');
    if (/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(t)) throw new Error('接口额度已满');
    return t;
  }

  async function viaGoogle(text, dir) {
    const [from, to] = LANG[dir];
    const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + from + '&tl=' + to +
      '&dt=t&q=' + encodeURIComponent(text.slice(0, 1600));
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    if (!Array.isArray(json) || !Array.isArray(json[0])) throw new Error('返回格式不对');
    return json[0].map((seg) => (seg && seg[0]) || '').join('');
  }

  const cache = new Map();
  /* 记录本次翻译到底走了在线接口还是本地词库，用于结果说明 */
  const tally = { online: 0, offline: 0 };

  async function translateText(text, dir, engine) {
    const src = String(text || '');
    if (!src.trim()) return src;
    const key = dir + '|' + engine + '|' + src;
    if (cache.has(key)) return cache.get(key);

    let out = null;
    if (engine !== 'offline') {
      const providers = [viaMyMemory, viaGoogle];
      for (let i = 0; i < providers.length; i++) {
        try {
          out = await providers[i](src, dir);
          break;
        } catch (e) { /* 换下一个 */ }
      }
      if (out == null && engine === 'online') {
        throw new Error('在线翻译接口暂时不可用（可能是网络或额度问题），可以把引擎改成「本地词库」继续');
      }
    }
    if (out == null) { out = offlineTranslate(src, dir); tally.offline++; }
    else tally.online++;
    cache.set(key, out);
    return out;
  }

  /* ---------------- 保持版式的排版输出 ---------------- */
  async function translatePdf(file, opt, onProgress) {
    const bytes = await window.ENGINE.readBuf(file);
    const pages = await window.ENGINE.pageText(file, (p, l) => {
      if (onProgress) onProgress(Math.min(30, 4 + p * 0.3), l);
    });
    const doc = await window.ENGINE.loadDoc(bytes);
    const fonts = await window.COMPOSE.loadFontBytes(onProgress);
    doc.registerFontkit(window.fontkit);
    const font = await doc.embedFont(fonts.regular, { subset: true });

    /* 先把译文全部算出来，再统一「先盖后写」，否则白块会盖住译文 */
    const jobs = [];       // { pageNo, cover, lines:[], size, mode }
    const preview = [];
    /* 纯译文（只要 translated，不带原文）——导出成 Word / 文本时用这份，
       否则从 PDF 反抽会把被盖住的原文也一起抽出来，出现中英双份 */
    const plain = [];
    let segCount = 0;
    let charCount = 0;

    for (let pi = 0; pi < pages.length; pi++) {
      const p = pages[pi];
      const lines = window.ENGINE.groupLines(p);
      if (!lines.length) continue;

      const CHUNK = 8;
      for (let start = 0; start < lines.length; start += CHUNK) {
        const group = lines.slice(start, start + CHUNK);
        const joined = group.map((l) => l.text).join('\n');
        const translated = await translateText(joined, opt.dir, opt.engine);
        const parts = String(translated).split('\n').map((s) => s.trim());

        if (parts.length !== group.length) {
          /* 行数对不上就整块重排：盖住整块区域，再按行写回去 */
          const first = group[0], last = group[group.length - 1];
          const topY = first.y + first.size * 0.9;
          const botY = last.y - last.size * 0.4;
          const x0 = Math.min.apply(null, group.map((l) => (l.segs.length ? l.segs[0].x : 0)));
          const x1 = Math.max.apply(null, group.map((l) => {
            const s = l.segs[l.segs.length - 1];
            return s ? s.x + s.w : 0;
          }));
          const size = Math.max(7, Math.min.apply(null, group.map((l) => l.size)) || 10);
          const text = parts.join(' ').replace(/\s+/g, ' ').trim();
          const wrapped = wrapText(font, text, size, Math.max(20, x1 - x0));
          jobs.push({
            pageNo: pi, mode: 'block',
            cover: { x: x0 - 2, y: botY, w: x1 - x0 + 4, h: topY - botY },
            x: x0, topY: topY, size: size, lines: wrapped.slice(0, group.length)
          });
          if (preview.length < 14) preview.push({ a: group.map((l) => l.text).join(' '), b: text });
          plain.push(text);
          charCount += text.length;
          segCount += group.length;
        } else {
          group.forEach((l, k) => {
            const txt = (parts[k] || '').trim();
            if (!txt) return;
            const firstSeg = l.segs[0];
            const lastSeg = l.segs[l.segs.length - 1];
            const x0 = firstSeg ? firstSeg.x : 0;
            const x1 = lastSeg ? lastSeg.x + lastSeg.w : x0 + l.text.length * l.size * 0.5;
            jobs.push({
              pageNo: pi, mode: 'line',
              cover: { x: x0 - 1.5, y: l.y - l.size * 0.34, w: (x1 - x0) + 3, h: l.size * 1.34 },
              x: x0, baseline: l.y, size: l.size, text: txt,
              maxW: Math.max(10, (x1 - x0) + 2)
            });
            if (preview.length < 14) preview.push({ a: l.text, b: txt });
            plain.push(txt);
            charCount += txt.length;
            segCount++;
          });
        }
      }
      if (onProgress) onProgress(30 + Math.round(((pi + 1) / pages.length) * 45),
        '正在译制第 ' + (pi + 1) + ' / ' + pages.length + ' 页');
    }

    /* 1) 先盖：把原文所在位置涂成背景色 */
    const pageObjs = doc.getPages();
    const white = window.ENGINE.hexToRgb('#ffffff');
    jobs.forEach((j) => {
      const page = pageObjs[j.pageNo];
      if (!page) return;
      page.drawRectangle({
        x: j.cover.x, y: j.cover.y, width: Math.max(1, j.cover.w), height: Math.max(1, j.cover.h),
        color: white, borderWidth: 0
      });
    });

    /* 2) 再写：同一位置的译文 */
    jobs.forEach((j) => {
      const page = pageObjs[j.pageNo];
      if (!page) return;
      const ink = window.ENGINE.hexToRgb('#111111');
      if (j.mode === 'line') {
        page.drawText(j.text, { x: j.x, y: j.baseline - j.size * 0.02, size: j.size, font: font,
          color: ink, maxWidth: j.maxW });
      } else {
        j.lines.forEach((line, k) => {
          page.drawText(line, {
            x: j.x, y: j.topY - (k + 1) * j.size * 1.28 + j.size * 0.32,
            size: j.size, font: font, color: ink, maxWidth: j.cover.w
          });
        });
      }
    });

    if (onProgress) onProgress(84, '正在生成新文件');
    const data = await doc.save({ useObjectStreams: true });
    return {
      blob: new Blob([data], { type: 'application/pdf' }),
      note: '译制 ' + pages.length + ' 页 · 处理 ' + segCount + ' 行 · 约 ' + charCount +
        ' 字，字号与位置沿用原文（原文已被同色块覆盖）',
      preview: preview,
      plain: plain
    };
  }

  function wrapText(font, text, size, maxW) {
    const out = [];
    let cur = '';
    let w = 0;
    for (const ch of String(text)) {
      let cw;
      try { cw = font.widthOfTextAtSize(ch, size); } catch (e) { cw = size * 0.55; }
      if (w + cw > maxW && cur) {
        out.push(cur);
        cur = '';
        w = 0;
      }
      cur += ch;
      w += cw;
    }
    if (cur) out.push(cur);
    return out;
  }

  /* ---------------- DOCX 保持格式翻译 ---------------- */
  async function translateDocx(file, opt, onProgress) {
    const bytes = await window.ENGINE.readBuf(file);
    const parsed = window.OFFICE.parseDocx(bytes);
    const paras = [];
    const preview = [];
    let blocks = 0, chars = 0;

    for (let i = 0; i < parsed.blocks.length; i++) {
      const b = parsed.blocks[i];
      if (b.type === 'tbl') {
        paras.push({ runs: [{ text: '［表格：' + (b.rows || []).length + ' 行 × ' +
          ((b.rows && b.rows[0] && b.rows[0].cells.length) || 0) + ' 列，内容保留原文］', size: 9, color: '#6B7280', italic: true }] });
        (b.rows || []).forEach((row) => {
          paras.push({
            runs: (row.cells || []).map((c, ci) => ({
              text: (ci ? ' | ' : '') + (c.blocks || []).map((x) => (x.runs || []).map((r) => r.text || '').join('')).join(' '),
              size: 9.5
            })), spaceAfter: 2
          });
        });
        continue;
      }
      const runs = (b.runs || []).filter((r) => r.type === 'text');
      const text = runs.map((r) => r.text).join('');
      if (!text.trim()) { paras.push({ runs: [{ text: '' }] }); continue; }
      const firstFmt = (runs[0] && runs[0].fmt) || {};
      let translated;
      try { translated = await translateText(text, opt.dir, opt.engine); }
      catch (e) { throw e; }
      if (preview.length < 14) preview.push({ a: text, b: translated });
      paras.push({
        align: b.align,
        indent: (b.indentL || 0) + (b.firstLine || 0) || null,
        spaceAfter: 3,
        runs: [{
          text: translated,
          bold: !!firstFmt.bold,
          italic: !!firstFmt.italic,
          size: (firstFmt.size || b.styleSize || 10.5),
          color: firstFmt.color || null
        }]
      });
      blocks++;
      chars += translated.length;
      if (onProgress && i % 5 === 0) {
        onProgress(10 + Math.round((i / parsed.blocks.length) * 85), '正在翻译第 ' + (i + 1) + ' / ' + parsed.blocks.length + ' 段');
      }
    }

    const blob = window.OFFICE.buildDocxRich(paras, {});
    return {
      blob: blob,
      note: '翻译 ' + blocks + ' 段 · 约 ' + chars + ' 字，保留原有段落、字号与加粗',
      preview: preview,
      plain: paras.map((q) => (q.runs || []).map((r) => r.text || '').join('')).filter((s) => s.trim())
    };
  }

  async function translateTxt(file, opt, onProgress) {
    const buf = await window.ENGINE.readBuf(file);
    const text = new TextDecoder('utf-8').decode(buf).replace(/^\uFEFF/, '');
    const lines = text.split(/\r?\n/);
    const out = [];
    const preview = [];
    let chars = 0;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) { out.push(''); continue; }
      const t = await translateText(line, opt.dir, opt.engine);
      if (preview.length < 14) preview.push({ a: line, b: t });
      out.push(t);
      chars += t.length;
      if (onProgress && i % 4 === 0) {
        onProgress(10 + Math.round((i / Math.max(1, lines.length)) * 85), '正在翻译第 ' + (i + 1) + ' / ' + lines.length + ' 行');
      }
    }
    return {
      blob: new Blob([out.join('\n')], { type: 'text/plain;charset=utf-8' }),
      note: '翻译 ' + lines.filter((l) => l.trim()).length + ' 行 · 约 ' + chars + ' 字',
      preview: preview,
      plain: out
    };
  }

  AI.translate = async function (file, opt, onProgress) {
    tally.online = 0; tally.offline = 0;
    const ext = (String(file.name).toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || '';
    const base = stripExt(file.name);
    const suffix = opt.dir === 'en2zh' ? '_中文' : '_英文';
    let r;
    if (ext === 'pdf') {
      r = await translatePdf(file, opt, onProgress);
      r.name = base + suffix + '.pdf';
    } else if (ext === 'docx') {
      r = await translateDocx(file, opt, onProgress);
      r.name = base + suffix + '.docx';
    } else {
      r = await translateTxt(file, opt, onProgress);
      r.name = base + suffix + '.txt';
    }
    const escH = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const allOffline = tally.online === 0 && tally.offline > 0;
    if (tally.offline > 0) {
      /* 这里保持中文原文：note 整个是一条文本节点，交给 DOM 阶段整句翻译。
         若在构建期把尾巴翻成英文，中文主干 + 英文尾巴就再也匹配不上任何键了。 */
      r.note += allOffline ? ' · 本地词库' : ' · 在线 + 本地词库 ' + tally.offline + ' 段';
    } else if (tally.online > 0) {
      r.note += ' · 在线引擎';
    }
    /* 原文与译文都是用户内容，各自标 data-no-i18n；说明文字才是界面文案，走 T() */
    r.previewHtml = '<div class="tr-list">' + (r.preview || []).map((p) =>
      '<div class="tr-row"><div class="tr-a" data-no-i18n>' + escH(p.a) + '</div>' +
      '<div class="tr-b" data-no-i18n>' + escH(p.b) + '</div></div>').join('') +
      '</div>' + (tally.offline > 0
        ? '<p class="tr-note">' + (allOffline
          ? T('这次用的是本地词库，只做词级替换，专有名词与长句可能不够通顺；联网后把引擎换成「在线」质量会好很多。')
          : T('有 {n} 段在线接口没返回，改用本地词库逐词替换，这几段需要人工再看一眼。', tally.offline)) + '</p>'
        : '<p class="tr-note">' + T('译文由在线翻译接口生成，只发送了选中的文字，文件本身没有上传。') + '</p>');
    delete r.preview;
    return r;
  };

  window.AI = AI;
})();
