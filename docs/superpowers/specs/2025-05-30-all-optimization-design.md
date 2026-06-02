# LH 影视 APP v1.1 全量优化设计

## 概述
对 v1.0 进行架构/性能/安全/代码质量/UX/打包/稳定性七大类 30 项优化。

## 七大优化类别

### 🔴 架构重构（4项）
1. HLS.js 引用路径改为 preload 统一暴露
2. main.js 拆分为 ipc/ 子模块
3. 提取 shared/http-client.js 统一 HTTP 请求层
4. preload.js JSDoc 标注 + 自动生成

### 🔴 性能优化（5项）
5. 全站点并行搜索代替 slice(0,2)
6. m3u8 URL 验证改为并行
7. m3u8 下载改为流式写入
8. 目录更新 LRU 淘汰
9. Puppeteer Page 池复用

### 🟡 安全优化（4项）
10. 密码改用 crypto.createHash('sha256')
11. 凭证加密存储（electron safeStorage）
12. IPC 调用频率限制
13. webview CSP + allowpopups 白名单

### 🟡 代码质量（5项）
14. play.js 拆分为多个模块
15. 消除全局变量（itemDuration 等）
16. 统一缓存层 CacheManager
17. HTML 内联样式改为 CSS class
18. 页面识别改 body data-page

### 🟢 用户体验（5项）
19. 离线模式（已下载内容可播）
20. 播放历史断点续播
21. 错误提示加反馈按钮
22. 骨架屏 loading
23. 通用 UI 状态函数

### 🔵 打包部署（3项）
24. puppeteer → puppeteer-core
25. ASAR 打包 + 代码混淆
26. 集成 electron-updater 自动更新

### ⚫ 稳定性（4项）
27. Puppeteer 自动查找浏览器路径
28. 下载断点续传
29. 全局异常捕获
30. 超时 fallback 区分类型

## 执行顺序
按依赖关系：架构 → 安全 → 性能 → 代码质量 → 稳定性 → UX → 打包
