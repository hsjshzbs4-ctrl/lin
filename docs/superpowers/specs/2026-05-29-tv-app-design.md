# 看电视剧桌面应用 — 设计文档

**日期**: 2026-05-29  
**状态**: 已确认

---

## 1. 概述

一个基于 Electron 的桌面端电视剧观看应用，聚合公开免费资源，提供浏览、播放、搜索、收藏和观看历史功能。

## 2. 技术选型

| 项目 | 选择 |
|------|------|
| 桌面框架 | Electron |
| 前端技术 | 原生 HTML + CSS + JavaScript |
| 架构模式 | 多页 HTML，每页独立 JS 文件 |
| 数据存储 | 本地 JSON 文件 |

## 3. 设计决策

| 维度 | 选择 |
|------|------|
| 内容来源 | 聚合公开免费资源 |
| 视觉风格 | 浅色简洁风（明亮清爽，卡片式布局） |
| 导航布局 | 左侧图标导航（Netflix 风格） |
| 第一阶段范围 | 浏览 + 播放 + 搜索 + 收藏 + 历史 |

## 4. 项目结构

```
E:\vsd2026\11\
├── main.js              ← Electron 主进程（窗口管理）
├── package.json
├── pages/               ← 每个页面独立文件
│   ├── index.html       ← 首页（剧集浏览）
│   ├── index.js         ← 首页逻辑
│   ├── play.html        ← 播放页
│   ├── play.js          ← 播放页逻辑
│   ├── search.html      ← 搜索页
│   ├── search.js        ← 搜索页逻辑
│   ├── favorites.html   ← 收藏页
│   ├── favorites.js     ← 收藏页逻辑
│   ├── history.html     ← 历史页
│   └── history.js       ← 历史页逻辑
├── shared/              ← 公共模块，每个单独文件
│   ├── data-source.js   ← 数据源（获取剧集列表、详情）
│   ├── storage.js       ← 本地存储（收藏、历史）
│   ├── player-core.js   ← 播放器核心逻辑
│   ├── nav.js           ← 页面导航管理
│   └── utils.js         ← 工具函数
└── assets/              ← 静态资源
    ├── style.css        ← 全局样式
    └── icons/           ← 图标文件
```

## 5. 数据流

```
[公开视频源API] → data-source.js → 各页面(首页/搜索/播放)
                                       ↓
[用户操作: 收藏/观看] → storage.js → 本地存储(JSON文件)
                                       ↓
[收藏页/历史页] ← storage.js ← 本地存储(JSON文件)
```

## 6. 模块职责

### 公共模块（shared/）

| 文件 | 职责 | 对外接口 |
|------|------|---------|
| `data-source.js` | 对接公开视频源，获取剧集列表、详情、搜索 | `getShowList()`, `getShowDetail(id)`, `searchShows(keyword)` |
| `storage.js` | 本地收藏和历史记录的增删查 | `addFavorite()`, `removeFavorite()`, `getFavorites()`, `addHistory()`, `getHistory()` |
| `player-core.js` | 视频播放器封装 | `createPlayer(container, url)`, `play()`, `pause()`, `seek()` |
| `nav.js` | 左侧导航栏 + 页面切换 | `navigateTo(page)`, `initNav()` |
| `utils.js` | 纯工具函数 | 格式化时间、防抖等 |

### 页面（pages/）

| 页面 | 功能 | 依赖模块 |
|------|------|---------|
| `index.html` | 首页：分类展示、热门推荐、最近更新 | data-source.js, nav.js, storage.js |
| `play.html` | 播放页：视频播放 + 选集 + 剧集信息 | data-source.js, player-core.js |
| `search.html` | 搜索页：搜索框 + 搜索结果列表 | data-source.js, nav.js |
| `favorites.html` | 收藏页：已收藏剧集列表 | storage.js, nav.js |
| `history.html` | 历史页：观看历史列表 | storage.js, nav.js |

## 7. 错误处理

| 场景 | 处理方式 |
|------|---------|
| 网络断开/API 超时 | 显示提示"网络异常，请检查网络"，提供重试按钮 |
| 视频加载失败 | 播放器显示错误提示 + "切换播放源"按钮 |
| 搜索结果为空 | 显示"没有找到相关剧集"空状态图 |
| 收藏列表为空 | 显示"还没有收藏的剧集，去首页逛逛吧~" |
| 历史记录为空 | 显示"还没有观看记录" |

## 8. 边界条件

| 场景 | 处理方式 |
|------|---------|
| 长标题溢出 | CSS `text-overflow: ellipsis` 截断 |
| 大量图片加载 | 图片懒加载，占位图灰色底色 |
| 同一剧集重复收藏 | 收藏前检查，已收藏则静默忽略 |
| 历史记录上限 | 保留最近 200 条，自动清理旧记录 |
| 窗口大小变化 | CSS 弹性布局 + 最小宽度限制 |

## 9. 开发规则

遵循用户约定的五条规则：

1. 使用中文交流
2. 不过度封装、不用复杂设计模式、少用高级用法
3. 分模块开发，每个类单独文件
4. 调试时先定位问题，逐步分析异常
5. 变量名清晰，让初学者易懂
