/* 通用工具：DOM、格式化、下载、ZIP 打包、图标、提示条 */
(function () {
  const U = {};

  U.$ = (sel, root) => (root || document).querySelector(sel);
  U.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  U.esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));

  U.fmtSize = function (bytes) {
    if (!bytes && bytes !== 0) return '—';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1024 / 1024).toFixed(2) + ' MB';
  };

  U.stripExt = (name) => String(name).replace(/\.[^.]+$/, '');

  U.download = function (blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  U.Uint8 = function (buf) {
    return buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  };

  /* ---------- 极简 ZIP（store 模式，无压缩，够用且零依赖） ---------- */
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(data) {
    let c = 0xffffffff;
    for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  /* entries: [{ name, data: Uint8Array }] */
  U.zip = function (entries) {
    const enc = new TextEncoder();
    const parts = [];
    const central = [];
    let offset = 0;
    const now = new Date();
    const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() / 2)) & 0xffff;
    const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;

    entries.forEach((e) => {
      const nameBytes = enc.encode(e.name);
      const data = U.Uint8(e.data);
      const crc = crc32(data);

      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8 文件名标记
      lv.setUint16(8, 0, true);      // store
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      parts.push(lh, data);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      central.push(ch);

      offset += lh.length + data.length;
    });

    const cdSize = central.reduce((a, b) => a + b.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);

    return new Blob([...parts, ...central, eocd], { type: 'application/zip' });
  };

  /* ---------- 文字转 PNG（用于水印 / 页码，天然支持中文） ---------- */
  U.textToPng = function (text, opt) {
    const o = Object.assign({ fontSize: 64, color: '#000000', bold: false, pad: 8 }, opt || {});
    const family = '"Microsoft YaHei","PingFang SC","Hiragino Sans GB",system-ui,sans-serif';
    const font = (o.bold ? '700 ' : '400 ') + o.fontSize + 'px ' + family;

    const measure = document.createElement('canvas').getContext('2d');
    measure.font = font;
    const w = Math.ceil(measure.measureText(text).width) + o.pad * 2;
    const h = Math.ceil(o.fontSize * 1.45) + o.pad * 2;

    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.font = font;
    ctx.fillStyle = o.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + o.fontSize * 0.04);
    return { dataUrl: c.toDataURL('image/png'), width: w, height: h };
  };

  /* ---------- 提示条 ---------- */
  U.toast = function (msg, type) {
    let box = document.getElementById('toastBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'toastBox';
      box.className = 'toast-box';
      document.body.appendChild(box);
    }
    const t = document.createElement('div');
    t.className = 'toast toast-' + (type || 'info');
    t.textContent = msg;
    box.appendChild(t);
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => {
      t.classList.remove('in');
      setTimeout(() => t.remove(), 260);
    }, 3200);
  };

  /* ---------- 图标 ---------- */
  const ICONS = {
    merge: '<path d="M4 4h6l3 3h7v13H4z" opacity=".35"/><path d="M9 15h6m-3-3v6" stroke-linecap="round"/>',
    split: '<path d="M3 4h7v16H3z"/><path d="M14 4h7v16h-7z" opacity=".35"/><path d="M12 4v16" stroke-dasharray="2 3"/>',
    organize: '<rect x="3" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="4" width="8" height="7" rx="1.5" opacity=".35"/><rect x="3" y="13" width="8" height="7" rx="1.5" opacity=".35"/><path d="M14 16.5h6m-2.5-2.5 2.5 2.5-2.5 2.5" stroke-linecap="round" stroke-linejoin="round"/>',
    rotate: '<path d="M20 12a8 8 0 1 1-2.6-5.9" stroke-linecap="round"/><path d="M20 4v4.5h-4.5" stroke-linecap="round" stroke-linejoin="round"/>',
    compress: '<path d="M12 3v6m0 0 3-3m-3 3L9 6" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 21v-6m0 0 3 3m-3-3-3 3" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 12h16" opacity=".35"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.8" opacity=".5"/><path d="M4 17l4.5-4.5 3.5 3.5 3-2.5L20 18" stroke-linejoin="round"/>',
    img2pdf: '<rect x="3" y="6" width="7" height="6" rx="1.4" opacity=".45"/><rect x="3" y="14" width="7" height="6" rx="1.4" opacity=".45"/><path d="M14 3h7v18h-7z"/><path d="M16.5 9h2M16.5 12h2M16.5 15h2" opacity=".6"/>',
    watermark: '<path d="M5 19 16 5" stroke-linecap="round" opacity=".35"/><path d="M8 20 19 6" stroke-linecap="round" opacity=".55"/><path d="M3 12c3-4 5 4 8 0s5 4 8 0" transform="translate(0 4)" opacity=".8"/><circle cx="17" cy="7" r="2.4"/>',
    number: '<path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h3" opacity=".5"/><path d="M14.5 20.5h5v-5" stroke-linecap="round" opacity="0"/>',
    word: '<path d="M5 3h9l5 5v13H5z"/><path d="M14 3v5h5" opacity=".5"/><path d="M8.5 12l1.2 5 1.8-3.4 1.8 3.4 1.2-5" stroke-linecap="round" stroke-linejoin="round"/>',
    office: '<path d="M4 5h9l7 4.5V19H4z"/><path d="M13 5v4.5h7" opacity=".5"/>',
    text: '<path d="M5 4h14v16H5z"/><path d="M8 9h8M8 13h8M8 17h4" opacity=".55"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8.5 10V8a3.5 3.5 0 0 1 7 0v2" opacity=".6"/><circle cx="12" cy="15" r="1.4"/>',
    unlock: '<rect x="5" y="10" width="14" height="10" rx="2" opacity=".55"/><path d="M8.5 10V8a3.5 3.5 0 0 1 6.6-1.6"/><circle cx="12" cy="15" r="1.4"/>',
    sign: '<path d="M4 17c3 0 4-9 6.5-9S13 15 15 15s3-4 5-4" stroke-linecap="round"/><path d="M3 20h18" opacity=".4"/>',
    edit: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3" opacity=".5"/>',
    ocr: '<path d="M4 8V5h4M20 8V5h-4M4 16v3h4M20 16v3h-4" stroke-linecap="round"/><path d="M8 14l2-5 2 5M8.6 12.4h2.8M14 9v5h1.6a2 2 0 0 0 0-5z"/>',
    upload: '<path d="M12 16V5m0 0-4 4m4-4 4 4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" stroke-linecap="round"/>',
    check: '<path d="M4 12.5 9 17.5 20 6.5" stroke-linecap="round" stroke-linejoin="round"/>',
    close: '<path d="M6 6l12 12M18 6 6 18" stroke-linecap="round"/>',
    grip: '<circle cx="9" cy="7" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="9" cy="17" r="1.4"/><circle cx="15" cy="7" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="15" cy="17" r="1.4"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-4.5" stroke-linecap="round" stroke-linejoin="round"/>',
    bolt: '<path d="M13 3 5 14h5l-1 7 8-11h-5z" stroke-linejoin="round"/>',
    heart: '<path d="M12 20s-7-4.3-7-9a3.9 3.9 0 0 1 7-2.4A3.9 3.9 0 0 1 19 11c0 4.7-7 9-7 9z" stroke-linejoin="round"/>',
    arrowRight: '<path d="M4 12h15m0 0-6-6m6 6-6 6" stroke-linecap="round" stroke-linejoin="round"/>',
    chevron: '<path d="M6 9.5l6 6 6-6" stroke-linecap="round" stroke-linejoin="round"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5" stroke-linecap="round"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17" opacity=".6"/><path d="M12 3.5c2.3 2.4 3.5 5.4 3.5 8.5s-1.2 6.1-3.5 8.5c-2.3-2.4-3.5-5.4-3.5-8.5S9.7 5.9 12 3.5z"/>',
    pdf: '<path d="M5 3h9l5 5v13H5z"/><path d="M14 3v5h5" opacity=".45"/>' +
      '<path d="M8.6 17.6v-4.4h1.5a1.4 1.4 0 0 1 0 2.8H8.6" stroke-linecap="round" stroke-linejoin="round"/>',
    excel: '<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M4 9h16M4 14.5h16M10 3.5v17M15.5 3.5v17" opacity=".55"/>',
    table: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 4.5v15M15 4.5v15" opacity=".5"/>',
    csv: '<path d="M5 3h9l5 5v13H5z"/><path d="M14 3v5h5" opacity=".45"/><path d="M8 13h8M8 16.5h5" opacity=".6"/>',
    layers: '<path d="M12 3.5 3.5 8l8.5 4.5L20.5 8z"/><path d="M3.5 12.5 12 17l8.5-4.5" opacity=".55"/><path d="M3.5 16.8 12 21.3l8.5-4.5" opacity=".3"/>',
    ppt: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v3m-3 0h6" stroke-linecap="round"/><path d="M8 12.5v-5h2a1.5 1.5 0 0 1 0 3H8" opacity=".75"/>',
    repair: '<path d="M14.5 4.5a4.5 4.5 0 0 0-5.8 5.8L4 15v5h5l4.7-4.7a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2.4-.6-.6-2.4z" stroke-linejoin="round"/>',
    eraser: '<path d="M8.5 19 4 14.5a2 2 0 0 1 0-2.8l7-7a2 2 0 0 1 2.8 0l4.7 4.7a2 2 0 0 1 0 2.8L13 19z" stroke-linejoin="round"/><path d="M8 19h12" stroke-linecap="round" opacity=".5"/><path d="M9 8l6 6" opacity=".45"/>',
    compare: '<path d="M12 3v18" stroke-dasharray="2 3" opacity=".5"/><path d="M9 6H5.5A1.5 1.5 0 0 0 4 7.5v9A1.5 1.5 0 0 0 5.5 18H9"/><path d="M15 6h3.5A1.5 1.5 0 0 1 20 7.5v9a1.5 1.5 0 0 1-1.5 1.5H15"/><path d="M6.5 11h2M6.5 14h2" opacity=".6"/>',
    summary: '<path d="M5 4h14v16H5z"/><path d="M8 8h8M8 11.5h5" opacity=".55"/><path d="M8 16l1.6 1.6L13 14" stroke-linecap="round" stroke-linejoin="round"/>',
    translate: '<path d="M3.5 6h9M8 4v2c0 3-1.6 5.4-4 6.6" stroke-linecap="round"/><path d="M5 9.5c1 1.8 2.6 2.9 4.6 3.5" stroke-linecap="round" opacity=".75"/><path d="M12.5 20l3.6-9 3.6 9" stroke-linecap="round" stroke-linejoin="round"/><path d="M13.8 16.6h4.6" stroke-linecap="round" opacity=".7"/>',
    download: '<path d="M12 4v10m0 0 4-4m-4 4-4-4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 17v1.5A2.5 2.5 0 0 0 6.5 21h11A2.5 2.5 0 0 0 20 18.5V17" stroke-linecap="round"/>',
    undo: '<path d="M4 9h9.5a5.5 5.5 0 0 1 0 11H8" stroke-linecap="round"/><path d="M8 5 4 9l4 4" stroke-linecap="round" stroke-linejoin="round"/>',
    plus: '<path d="M12 5v14M5 12h14" stroke-linecap="round"/>',
    stamp: '<path d="M9 4.5h6a2.5 2.5 0 0 1 2.4 3.2l-1 3.3h-8.8l-1-3.3A2.5 2.5 0 0 1 9 4.5z"/><path d="M5 20h14v-3.5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2z" opacity=".55"/>'
  };

  U.icon = function (name, size) {
    const p = ICONS[name] || ICONS.text;
    return '<svg class="ic" width="' + (size || 24) + '" height="' + (size || 24) +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">' + p + '</svg>';
  };

  /* 拖拽排序的极简实现 */
  U.sortable = function (container, onEnd) {
    let dragging = null;
    container.addEventListener('dragstart', (e) => {
      const item = e.target.closest('[data-sortable]');
      if (!item) return;
      dragging = item;
      item.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', ''); } catch (err) {}
    });
    container.addEventListener('dragover', (e) => {
      if (!dragging) return;
      e.preventDefault();
      const after = U.$$('[data-sortable]', container).filter(
        (el) => el !== dragging && e.clientY > el.getBoundingClientRect().top + el.offsetHeight / 2
      ).pop();
      if (after) after.after(dragging);
      else container.prepend(dragging);
    });
    container.addEventListener('dragend', () => {
      if (!dragging) return;
      dragging.classList.remove('dragging');
      dragging = null;
      if (onEnd) onEnd();
    });
  };

  U.sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------- 按需加载脚本（字体 / 识别模型等） ---------- */
  const loaded = {};
  U.loadScript = function (src) {
    if (loaded[src]) return loaded[src];
    loaded[src] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { delete loaded[src]; reject(new Error('无法加载 ' + src)); };
      document.head.appendChild(s);
    });
    return loaded[src];
  };

  /* base64 -> Uint8Array */
  U.b64ToBytes = function (b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };

  U.readText = (file) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('读取失败：' + file.name));
    r.readAsText(file, 'utf-8');
  });

  U.readArrayBuffer = (file) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(new Uint8Array(r.result));
    r.onerror = () => reject(new Error('读取失败：' + file.name));
    r.readAsArrayBuffer(file);
  });

  U.readDataUrl = (file) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('读取失败：' + file.name));
    r.readAsDataURL(file);
  });

  U.ext = (name) => {
    const m = String(name).match(/\.([^.]+)$/);
    return m ? m[1].toLowerCase() : '';
  };

  window.U = U;
})();
