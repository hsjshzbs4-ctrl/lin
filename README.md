# LH 影视

Electron 桌面影视应用，支持在线播放和本地下载。

## 数据源
- AppleCMS 资源站（光速资源 / 360资源 / 量子资源 / 非凡资源）
- 樱花动漫
- B站（WBI 签名搜索）
- PopcornHive

## 技术栈
- **Electron 33** — 桌面框架
- **HLS.js** — m3u8 流媒体播放
- **Puppeteer** — 网页爬虫

## 快速开始

```bash
npm install
npm start
```

## 开发命令
```bash
npm start          # 开发运行
npm run dist       # 打包 exe 安装包
```

## 项目结构
```
├── main.js              # Electron 主进程 + IPC 处理
├── preload.js           # contextBridge 安全桥接
├── pages/               # 渲染进程页面
├── shared/              # 共享模块（API客户端/爬虫/播放器/下载器）
└── assets/              # 样式和图标
```

## License
MIT
