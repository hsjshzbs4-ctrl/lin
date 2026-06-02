# CODE_REVIEW.md — 2026-06-02 审查报告

## 审查范围
`git diff 38e362b..HEAD` — 65 files, +8472/-791

## 审查方法
4 角度并行审查：逐行扫描、移除行为审计、跨文件调用追踪、JS陷阱专家

---

## 🔴 严重 Bug（必须修复）

### 1. 断点续播失效 — savePlayPosition 只调用一次，始终保存 position=0
- **文件**: `pages/play.js:508`
- **置信度**: 95%
- **原因**: 注释写"每5秒保存"但实际只在 playUrl() 末尾调用一次，此时 currentTime 永远是 0
- **影响**: "继续观看"功能完全失效，永远不休眠

### 2. 闭包陷阱 — r.title 在循环中未捕获
- **文件**: `pages/play.js:689-698`
- **置信度**: 100%
- **原因**: `for var i` + IIFE 只捕获了 url，r.title 引用最后一个迭代值
- **影响**: 搜索源按钮标题全部显示最后一个结果的标题

### 3. ensurePosterDir() 模块加载时崩溃风险
- **文件**: `shared/poster-fetcher.js:83`
- **置信度**: 80%
- **原因**: mkdirSync 在模块顶层调用，无 try-catch，磁盘权限错误会让整个 app 崩溃

---

## 🟡 重要问题

### 4. setTimeout async 回调无 .catch()
- **文件**: `main.js:127-152`
- **影响**: async 回调中异常变成 unhandled rejection，后台任务静默失败

### 5. get-catalog-with-posters IPC 死代码
- **文件**: `shared/ipc/poster-ipc.js:70-76`
- **影响**: 注册了但 preload.js 无对应桥接，永远不会被调用

### 6. res.headers.location 无 null guard
- **文件**: `shared/poster-fetcher.js:129`
- **影响**: 如果服务器返回 3xx 但无 Location 头，url.resolve 生成无效 URL

### 7. library.js 过期提示文本
- **文件**: `pages/library.js:35`
- **影响**: 提示"点击下载按钮"但下载功能已关闭

---

## ✅ 已验证安全

- `mergeLocalAndOnline` 三页面重写 — 正确，无竞态
- `downloadToLocal` 重写 — 错误处理完备
- `config.js` 模块导出 — 所有消费方引用正确
- 下载功能移除 — 意图明确，测试覆盖
- 跨文件调用链 — 无断裂，签名一致

---

## 结论
**审查结果**: ⚠️ 有条件通过 — 需修复 3 个严重 Bug 后合入
