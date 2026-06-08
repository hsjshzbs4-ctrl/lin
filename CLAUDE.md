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
├── main.js              # Electron 主进程 + IPC 注册 + 生命周期
├── preload.js           # contextBridge 安全桥接 → window.app
├── package.json         # 依赖 + 打包配置
├── playwright.config.js # E2E 测试配置
│
├── shared/              # 主进程共享模块（Node.js）
│   ├── config.js        #   全局配置常量
│   ├── secrets.js       #   safeStorage 加密
│   ├── logger.js        #   结构化日志
│   ├── cache-manager.js #   LRU+TTL 缓存
│   ├── http-client.js   #   统一 HTTP 请求客户端
│   ├── validate.js      #   IPC 参数校验
│   ├── api-client.js    #   AppleCMS V10 API 客户端
│   ├── video-source.js  #   多源搜索层（AppleCMS + B站）
│   ├── video-scraper.js #   Puppeteer 爬虫（DDG → iframe/webview）
│   ├── bilibili-scraper.js # B站 WBI 签名搜索
│   ├── anime-scraper.js #   樱花动漫爬虫
│   ├── tiantian-scraper.js # 天天动漫爬虫
│   ├── anime-catalog.js #   动漫预设目录（日漫/国漫/韩漫）
│   ├── show-catalog.js  #   剧集目录 + 自动更新 + 搜索缓存
│   ├── year-catalog.js  #   年份分类目录（静态数据）
│   ├── poster-fetcher.js#   海报爬取 + 本地缓存
│   ├── downloader.js    #   m3u8/mp4 下载器 + 本地库管理
│   ├── player-core.js   #   HLS.js / HTML5 播放器工厂
│   ├── storage.js       #   收藏/历史/播放进度（双环境）
│   ├── nav.js           #   顶部导航栏
│   ├── ui-helpers.js    #   UI 辅助函数
│   ├── utils.js         #   工具函数
│   └── ipc/             #   IPC 子模块（参数校验 + 超时 + 海报注入）
│       ├── search-ipc.js    # 首页 + 分类 + 搜索 + 详情
│       ├── anime-ipc.js     # 动漫 + 天天动漫
│       ├── download-ipc.js  # 下载 + 本地库 + 设置
│       ├── catalog-ipc.js   # 年份目录 + 日韩电影
│       └── poster-ipc.js    # 海报获取 + 清理 + 重刷
│
├── pages/               # 渲染进程页面
│   ├── index.html/js    #   首页（三板块TOP10 + 继续观看）
│   ├── tv.html/js       #   电视剧板块
│   ├── movies.html/js   #   电影板块
│   ├── anime.html/js    #   动漫板块
│   ├── play.html/js     #   播放页（HLS/mp4/webview/下载）
│   ├── search.html/js   #   搜索页
│   ├── settings.html/js #   设置页
│   ├── user.html/js     #   我的
│   ├── library.html/js  #   本地库
│   ├── favorites.html/js#   收藏
│   ├── history.html/js  #   观看历史
│   └── js/offline.js    #   离线模式检测
│
├── assets/
│   ├── icon.svg/png     #   APP 图标
│   ├── icons/           #   图标集
│   └── css/             #   暗色主题样式（组件化）
│       ├── base.css     #   基础变量
│       ├── layout.css   #   页面布局
│       ├── nav.css      #   导航栏
│       ├── cards.css    #   影视卡片
│       ├── player.css   #   播放器
│       ├── components.css # 通用组件
│       └── settings.css #   设置页
│
├── tests/               # E2E 测试（Playwright）
│   ├── helpers.js
│   ├── search-play.spec.js
│   ├── navigation.spec.js
│   ├── poster-download.spec.js
│   └── login.spec.js
│
├── scripts/             # 开发工具脚本
│   ├── download-posters.js
│   ├── fetch-posters.js
│   ├── refetch-posters.js
│   └── test-scraper.js
│
├── docs/superpowers/    # 设计文档
├── downloads/           # 下载文件（运行时）
├── dist/                # 打包输出
├── jp-movie-catalog.json # 日本电影数据
├── kr-movie-catalog.json # 韩国电影数据
└── CLAUDE.md            # 项目文档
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
- 单用户模式（无需登录，数据本地存储）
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
