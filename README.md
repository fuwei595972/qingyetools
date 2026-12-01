# 轻页工具箱 · Qingye Tools

PDF / Word / Excel / PPT 共 19 个工具，全部在浏览器本地处理，文件不上传服务器。

## 线上地址

- **https://qytb.pages.dev**  （14 个字符，短域名）

由 Cloudflare Pages 托管，源仓库为本仓库 `main` 分支。向 `main` 推送代码后会自动构建并部署。

## 本地预览

纯静态站点，直接双击 `index.html` 即可，无需构建、无需服务器。

## 技术说明

- 纯 HTML + CSS + 原生 JS，无框架、无构建步骤
- PDF 处理：pdf-lib、pdf.js
- 压缩打包：fflate
- 多语言：中文 / English / हिन्दी / Filipino

## 目录

```
index.html          单页入口
assets/css/         样式
assets/js/          业务模块（19 个工具的实现）
assets/js/lang/     语言包
assets/vendor/      第三方库
```

## 部署

推送到 `main` 分支即自动部署：

```bash
git push origin main
```

Cloudflare Pages 构建配置：

| 项 | 值 |
| --- | --- |
| Framework preset | None |
| Build command | （留空） |
| Build output directory | `/` |
