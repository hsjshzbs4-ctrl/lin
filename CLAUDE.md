# LH 影视 APP

## 项目概述
Electron 桌面影视应用，支持在线播放和本地下载。数据来源为 AppleCMS 资源站 + 樱花动漫 + PopcornHive。

## 技术栈
- **Electron 33** — 桌面框架
- **HLS.js** — m3u8 流媒体播放
- **Puppeteer** — 网页爬虫
- **Node.js** — 主进程 API 客户端

## 目录结构
```
├── main.js              # Electron 主进程 + IPC 处理
├── preload.js           # contextBridge 安全桥接
├── package.json         # 依赖 + 打包配置
├── pages/               # 渲染进程页面
│   ├── login.html/js    # 登录/注册
│   ├── index.html/js    # 首页（TOP10）
│   ├── tv.html/js       # 电视剧板块
│   ├── movies.html/js   # 电影板块
│   ├── anime.html/js    # 动漫板块
│   ├── play.html/js     # 播放页
│   ├── settings.html/js # 设置页
│   ├── user.html/js     # 用户主页
│   └── library.html/js  # 本地库
├── shared/              # 共享模块
│   ├── api-client.js    # AppleCMS V10 API 客户端
│   ├── video-source.js  # 多源搜索层
│   ├── video-scraper.js # Puppeteer 爬虫
│   ├── bilibili-scraper.js # B站 WBI 搜索
│   ├── anime-scraper.js # 樱花动漫爬虫
│   ├── anime-catalog.js # 动漫本地目录
│   ├── show-catalog.js  # 剧集目录+自动更新
│   ├── downloader.js    # m3u8/MP4 下载器
│   ├── player-core.js   # HTML5/HLS 播放器
│   ├── storage.js       # 账号/收藏/历史
│   ├── nav.js           # 导航栏
│   └── utils.js         # 工具函数
├── assets/
│   ├── style.css        # 暗色主题样式
│   └── icon.svg         # APP图标
├── downloads/           # 下载文件目录
├── kr-movie-catalog.json # 韩国电影目录
├── jp-movie-catalog.json # 日本电影目录
└── .mcp.json            # MCP 配置
```

## 数据源
| 源 | 类型 | 数据量 |
|----|------|--------|
| 光速资源 (guangsuapi.com) | AppleCMS | 105K+ 视频 |
| 360资源 (360zy.com) | AppleCMS | 63K+ 视频 |
| 量子资源 (lziapi.com) | AppleCMS | 135K+ 视频 |
| 樱花动漫 (yinghuadongman.com.cn) | HTML解析 | 动漫 |
| PopcornHive | JSON API | 240部日本电影 |
| B站 (bilibili.com) | WBI签名API | 嵌入播放 |

## 核心功能
- 登录/注册（30天过期）
- 电视剧（国产/韩剧/美剧）浏览+播放+下载
- 电影（国产/韩国/日本/美国）浏览+播放+下载
- 动漫（国产/日本/韩国）浏览+播放+下载
- m3u8 直链播放（HLS.js）
- 倍速播放（0.5x-2x）+ 上/下一集
- 继续观看（断点续播）
- 本地 MP4 下载
- 收藏+观看历史
- 设置（数据导出/导入/缓存清除）
- 版权剧 webview 降级模式
- 15s 全局响应超时

## 开发命令
```bash
npm start          # 开发运行
npm run dist       # 打包 exe 安装包
```

## 命名约定
- 使用 `var` 声明（兼容 Electron 旧版）
- IPC 通过 `window.app.xxx()` 调用
- 文件名 kebab-case，函数名 camelCase
- 播放源 URL 必须经过 `isVideoUrl()` 验证
