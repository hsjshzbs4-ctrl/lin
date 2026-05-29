# 看电视剧桌面应用 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个基于 Electron 的电视剧桌面应用，支持剧集浏览、视频播放、搜索、收藏和观看历史。

**Architecture:** Electron 多页应用，每个页面独立 HTML+JS 文件，共享模块位于 shared/ 目录。数据来源使用免费的 TVmaze API 获取剧集信息，视频播放使用 HTML5 video 标签。

**Tech Stack:** Electron, 原生 HTML/CSS/JavaScript, TVmaze API (免费公开)

---

### Task 1: 项目初始化 — package.json + 目录结构 + main.js

**Files:**
- Create: `E:/vsd2026/11/package.json`
- Create: `E:/vsd2026/11/main.js`
- Create: `E:/vsd2026/11/.gitignore`

- [ ] **Step 1: 创建 package.json**

```json
{
  "name": "tv-watch-app",
  "version": "1.0.0",
  "description": "看电视剧桌面应用",
  "main": "main.js",
  "scripts": {
    "start": "electron ."
  },
  "devDependencies": {
    "electron": "^33.0.0"
  }
}
```

- [ ] **Step 2: 创建 .gitignore**

```
node_modules/
.superpowers/
```

- [ ] **Step 3: 创建 main.js（Electron 主进程）**

```javascript
// main.js - Electron 主进程
// 职责：创建应用窗口、加载首页

const { app, BrowserWindow } = require('electron');
const path = require('path');

let mainWindow = null;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 900,
        minHeight: 600,
        title: '看剧助手',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
        }
    });

    // 加载首页
    mainWindow.loadFile(path.join(__dirname, 'pages', 'index.html'));

    mainWindow.on('closed', function () {
        mainWindow = null;
    });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', function () {
    app.quit();
});

app.on('activate', function () {
    if (mainWindow === null) {
        createWindow();
    }
});
```

- [ ] **Step 4: 创建目录结构**

```bash
mkdir -p E:/vsd2026/11/pages
mkdir -p E:/vsd2026/11/shared
mkdir -p E:/vsd2026/11/assets/icons
```

- [ ] **Step 5: 安装依赖并验证**

```bash
cd E:/vsd2026/11 && npm install
```

Expected: node_modules 目录生成，无错误。

- [ ] **Step 6: 启动应用验证窗口**

```bash
cd E:/vsd2026/11 && npx electron .
```

Expected: 弹出一个空白窗口（因为还没创建 index.html），关闭窗口后应用退出。

---

### Task 2: 公共工具模块 — utils.js

**Files:**
- Create: `E:/vsd2026/11/shared/utils.js`

- [ ] **Step 1: 创建 utils.js**

```javascript
// utils.js - 通用工具函数
// 职责：提供页面中常用的纯函数

/**
 * 格式化秒数为 "时:分:秒" 或 "分:秒"
 * @param {number} seconds - 总秒数
 * @returns {string} 格式化后的时间字符串
 */
function formatTime(seconds) {
    if (!seconds || seconds < 0) {
        return '00:00';
    }
    var hours = Math.floor(seconds / 3600);
    var minutes = Math.floor((seconds % 3600) / 60);
    var secs = Math.floor(seconds % 60);

    if (hours > 0) {
        return hours + ':' + padZero(minutes) + ':' + padZero(secs);
    }
    return padZero(minutes) + ':' + padZero(secs);
}

/**
 * 数字补零（小于 10 时前面加 0）
 * @param {number} num
 * @returns {string}
 */
function padZero(num) {
    if (num < 10) {
        return '0' + num;
    }
    return '' + num;
}

/**
 * 去掉 HTML 标签，保留纯文本
 * @param {string} html - 含 HTML 标签的文本
 * @returns {string} 纯文本
 */
function stripHtml(html) {
    if (!html) {
        return '';
    }
    var div = document.createElement('div');
    div.innerHTML = html;
    return div.textContent || div.innerText || '';
}

/**
 * 截断文本，超出长度加省略号
 * @param {string} text - 原文本
 * @param {number} maxLength - 最大长度
 * @returns {string}
 */
function truncateText(text, maxLength) {
    if (!text) {
        return '';
    }
    if (text.length <= maxLength) {
        return text;
    }
    return text.substring(0, maxLength) + '...';
}

/**
 * 防抖函数：延迟执行，减少频繁调用
 * @param {Function} fn - 要执行的函数
 * @param {number} delay - 延迟毫秒数
 * @returns {Function}
 */
function debounce(fn, delay) {
    var timer = null;
    return function () {
        var context = this;
        var args = arguments;
        clearTimeout(timer);
        timer = setTimeout(function () {
            fn.apply(context, args);
        }, delay);
    };
}
```

- [ ] **Step 2: 验证文件存在**

```bash
ls E:/vsd2026/11/shared/utils.js
```

Expected: 输出文件路径。

---

### Task 3: 数据源模块 — data-source.js

**Files:**
- Create: `E:/vsd2026/11/shared/data-source.js`

说明：使用 TVmaze API（免费、无需 API Key）获取剧集信息。视频播放源需要用户自行配置，当前提供示例视频 URL 供测试。

- [ ] **Step 1: 创建 data-source.js**

```javascript
// data-source.js - 数据源模块
// 职责：对接 TVmaze API，获取剧集列表、详情、搜索
// API 文档：https://www.tvmaze.com/api

var TV_MAZE_API = 'https://api.tvmaze.com';

/**
 * 获取热门剧集列表（按评分排序）
 * @returns {Promise<Array>} 剧集列表数组
 */
function getShowList() {
    var url = TV_MAZE_API + '/shows?page=0';
    return fetch(url)
        .then(function (response) {
            if (!response.ok) {
                throw new Error('网络请求失败：' + response.status);
            }
            return response.json();
        })
        .then(function (shows) {
            // 按评分从高到低排序，取前 50 条
            shows.sort(function (a, b) {
                return (b.rating.average || 0) - (a.rating.average || 0);
            });
            return shows.slice(0, 50).map(formatShowItem);
        });
}

/**
 * 搜索剧集
 * @param {string} keyword - 搜索关键词
 * @returns {Promise<Array>} 搜索结果列表
 */
function searchShows(keyword) {
    var url = TV_MAZE_API + '/search/shows?q=' + encodeURIComponent(keyword);
    return fetch(url)
        .then(function (response) {
            if (!response.ok) {
                throw new Error('搜索失败：' + response.status);
            }
            return response.json();
        })
        .then(function (results) {
            return results.map(function (item) {
                return formatShowItem(item.show);
            });
        });
}

/**
 * 获取剧集详情（包含分集列表）
 * @param {number} showId - 剧集 ID
 * @returns {Promise<Object>} 剧集详情对象
 */
function getShowDetail(showId) {
    // 同时获取基本信息 + 分集列表
    var showUrl = TV_MAZE_API + '/shows/' + showId;
    var episodesUrl = TV_MAZE_API + '/shows/' + showId + '/episodes';

    return Promise.all([
        fetch(showUrl).then(function (res) { return res.json(); }),
        fetch(episodesUrl).then(function (res) { return res.json(); })
    ]).then(function (results) {
        var show = results[0];
        var episodes = results[1];

        return {
            id: show.id,
            name: show.name,
            image: getImageUrl(show.image),
            summary: show.summary || '暂无简介',
            genres: show.genres || [],
            status: show.status || '未知',
            premieredDate: show.premiered || '',
            rating: show.rating ? show.rating.average : null,
            officialSite: show.officialSite || '',
            episodes: episodes.map(function (ep) {
                return {
                    id: ep.id,
                    season: ep.season,
                    number: ep.number,
                    name: ep.name || '',
                    summary: ep.summary || '',
                    airDate: ep.airdate || ''
                };
            })
        };
    });
}

/**
 * 获取剧集的海报图片 URL
 * @param {Object|null} imageObj - API 返回的 image 对象
 * @returns {string} 图片 URL（没有则返回占位图）
 */
function getImageUrl(imageObj) {
    if (imageObj && imageObj.medium) {
        return imageObj.medium;
    }
    return 'data:image/svg+xml,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="210" height="295" fill="#ddd">' +
        '<rect width="210" height="295"/><text x="105" y="150" text-anchor="middle" fill="#999" font-size="14">暂无海报</text></svg>'
    );
}

/**
 * 将 API 返回的原始剧集数据格式化为统一结构
 * @param {Object} show - API 原始数据
 * @returns {Object} 格式化后的剧集简要信息
 */
function formatShowItem(show) {
    return {
        id: show.id,
        name: show.name,
        image: getImageUrl(show.image),
        summary: show.summary || '',
        genres: show.genres || [],
        rating: show.rating ? show.rating.average : null,
        status: show.status || '未知',
        premieredDate: show.premiered || ''
    };
}
```

- [ ] **Step 2: 验证文件存在**

```bash
ls E:/vsd2026/11/shared/data-source.js
```

---

### Task 4: 本地存储模块 — storage.js

**Files:**
- Create: `E:/vsd2026/11/shared/storage.js`

- [ ] **Step 1: 创建 storage.js**

```javascript
// storage.js - 本地存储模块
// 职责：管理收藏夹和观看历史，使用 localStorage 持久化

var FAVORITES_KEY = 'tv_app_favorites';
var HISTORY_KEY = 'tv_app_history';
var MAX_HISTORY = 200;

// ==================== 收藏功能 ====================

/**
 * 获取全部收藏列表
 * @returns {Array}
 */
function getFavorites() {
    var data = localStorage.getItem(FAVORITES_KEY);
    if (!data) {
        return [];
    }
    try {
        return JSON.parse(data);
    } catch (e) {
        return [];
    }
}

/**
 * 添加收藏
 * @param {Object} show - 剧集简要信息 { id, name, image, genres, rating }
 */
function addFavorite(show) {
    var favorites = getFavorites();
    // 检查是否已收藏（不重复添加）
    for (var i = 0; i < favorites.length; i++) {
        if (favorites[i].id === show.id) {
            return; // 已收藏，静默忽略
        }
    }
    favorites.unshift({
        id: show.id,
        name: show.name,
        image: show.image || '',
        genres: show.genres || [],
        rating: show.rating || null,
        addedAt: new Date().toISOString()
    });
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
}

/**
 * 取消收藏
 * @param {number} showId - 剧集 ID
 */
function removeFavorite(showId) {
    var favorites = getFavorites();
    var newList = favorites.filter(function (item) {
        return item.id !== showId;
    });
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(newList));
}

/**
 * 检查某部剧是否已收藏
 * @param {number} showId - 剧集 ID
 * @returns {boolean}
 */
function isFavorited(showId) {
    var favorites = getFavorites();
    for (var i = 0; i < favorites.length; i++) {
        if (favorites[i].id === showId) {
            return true;
        }
    }
    return false;
}

// ==================== 观看历史 ====================

/**
 * 获取观看历史列表
 * @returns {Array}
 */
function getHistory() {
    var data = localStorage.getItem(HISTORY_KEY);
    if (!data) {
        return [];
    }
    try {
        return JSON.parse(data);
    } catch (e) {
        return [];
    }
}

/**
 * 添加观看记录
 * @param {Object} show - 剧集信息
 * @param {Object} episode - 分集信息 { id, season, number, name }
 */
function addHistory(show, episode) {
    var history = getHistory();
    // 如果已有同一剧集同一集的记录，先移除
    history = history.filter(function (item) {
        return !(item.showId === show.id && item.episodeId === episode.id);
    });
    // 新记录放在最前面
    history.unshift({
        showId: show.id,
        showName: show.name,
        showImage: show.image || '',
        episodeId: episode.id,
        episodeName: episode.name || '',
        season: episode.season,
        episodeNumber: episode.number,
        watchedAt: new Date().toISOString()
    });
    // 限制最大条数
    if (history.length > MAX_HISTORY) {
        history = history.slice(0, MAX_HISTORY);
    }
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}
```

- [ ] **Step 2: 验证文件**

```bash
ls E:/vsd2026/11/shared/storage.js
```

---

### Task 5: 全局样式 — style.css

**Files:**
- Create: `E:/vsd2026/11/assets/style.css`

- [ ] **Step 1: 创建 style.css**

```css
/* style.css - 全局样式（浅色简洁风） */

/* ========== 基础重置 ========== */
* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
    background-color: #f5f5f5;
    color: #333;
    overflow: hidden;
    height: 100vh;
}

/* ========== App 主容器（侧边栏 + 内容区） ========== */
.app-container {
    display: flex;
    height: 100vh;
}

/* ========== 左侧导航栏 ========== */
.side-nav {
    width: 64px;
    min-width: 64px;
    background-color: #ffffff;
    border-right: 1px solid #e8e8e8;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-top: 16px;
    gap: 6px;
    z-index: 100;
}

.side-nav .logo {
    width: 36px;
    height: 36px;
    background: #4a90d9;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    font-size: 18px;
    font-weight: bold;
    margin-bottom: 12px;
}

.nav-item {
    width: 48px;
    height: 48px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    cursor: pointer;
    transition: background-color 0.2s;
    color: #888;
    font-size: 12px;
    gap: 3px;
    border: none;
    background: none;
}

.nav-item:hover {
    background-color: #f0f4ff;
    color: #4a90d9;
}

.nav-item.active {
    background-color: #e8f0fe;
    color: #4a90d9;
}

.nav-item .nav-icon {
    font-size: 20px;
    line-height: 1;
}

.nav-item .nav-label {
    font-size: 10px;
    line-height: 1;
}

/* ========== 主内容区 ========== */
.main-content {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 24px 32px;
}

/* ========== 页面标题 ========== */
.page-title {
    font-size: 24px;
    font-weight: 600;
    margin-bottom: 20px;
    color: #222;
}

/* ========== 剧集卡片网格 ========== */
.show-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 16px;
}

/* ========== 剧集卡片 ========== */
.show-card {
    background: white;
    border-radius: 10px;
    overflow: hidden;
    cursor: pointer;
    transition: transform 0.2s, box-shadow 0.2s;
}

.show-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12);
}

.show-card .card-image {
    width: 100%;
    aspect-ratio: 210 / 295;
    background-color: #eee;
    object-fit: cover;
    display: block;
}

.show-card .card-info {
    padding: 10px 12px;
}

.show-card .card-title {
    font-size: 14px;
    font-weight: 500;
    color: #222;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-bottom: 4px;
}

.show-card .card-meta {
    font-size: 12px;
    color: #999;
    display: flex;
    align-items: center;
    gap: 4px;
}

.card-meta .rating-star {
    color: #f5a623;
}

/* ========== 分类标签 ========== */
.genre-tags {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-bottom: 16px;
}

.genre-tag {
    padding: 5px 14px;
    background: white;
    border: 1px solid #e0e0e0;
    border-radius: 16px;
    font-size: 13px;
    color: #666;
    cursor: pointer;
    transition: all 0.2s;
}

.genre-tag:hover,
.genre-tag.active {
    background: #4a90d9;
    color: white;
    border-color: #4a90d9;
}

/* ========== 搜索框 ========== */
.search-box {
    display: flex;
    align-items: center;
    background: white;
    border: 1px solid #e0e0e0;
    border-radius: 24px;
    padding: 8px 16px;
    width: 100%;
    max-width: 480px;
    margin-bottom: 20px;
    transition: border-color 0.2s;
}

.search-box:focus-within {
    border-color: #4a90d9;
}

.search-box input {
    flex: 1;
    border: none;
    outline: none;
    font-size: 14px;
    color: #333;
    background: transparent;
}

.search-box input::placeholder {
    color: #bbb;
}

.search-box .search-icon {
    margin-right: 8px;
    color: #999;
    font-size: 16px;
}

/* ========== 播放页布局 ========== */
.player-page {
    display: flex;
    flex-direction: column;
    height: 100%;
}

.player-container {
    flex-shrink: 0;
    background: #000;
    position: relative;
    aspect-ratio: 16 / 9;
    max-height: 55vh;
}

.player-container video {
    width: 100%;
    height: 100%;
    object-fit: contain;
}

.player-container .player-error {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    color: #ccc;
    text-align: center;
}

.player-container .player-error button {
    margin-top: 12px;
    padding: 8px 20px;
    background: #4a90d9;
    color: white;
    border: none;
    border-radius: 6px;
    cursor: pointer;
    font-size: 14px;
}

.player-info {
    padding: 16px 32px;
    background: white;
    border-bottom: 1px solid #e8e8e8;
}

.player-info .show-name {
    font-size: 18px;
    font-weight: 600;
    margin-bottom: 4px;
}

.player-info .episode-name {
    font-size: 14px;
    color: #888;
}

.episode-list {
    flex: 1;
    overflow-y: auto;
    padding: 12px 32px;
    background: #fafafa;
}

.episode-list .season-title {
    font-size: 15px;
    font-weight: 600;
    color: #444;
    margin: 12px 0 8px;
    padding-bottom: 6px;
    border-bottom: 1px solid #eee;
}

.episode-item {
    display: flex;
    align-items: center;
    padding: 10px 12px;
    cursor: pointer;
    border-radius: 8px;
    transition: background 0.15s;
    gap: 10px;
}

.episode-item:hover {
    background: #e8f0fe;
}

.episode-item .ep-number {
    font-size: 13px;
    color: #999;
    min-width: 50px;
}

.episode-item .ep-name {
    font-size: 14px;
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

/* ========== 空状态 ========== */
.empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 60px 20px;
    color: #aaa;
}

.empty-state .empty-icon {
    font-size: 48px;
    margin-bottom: 12px;
}

.empty-state .empty-text {
    font-size: 14px;
    margin-bottom: 16px;
}

.empty-state button {
    padding: 8px 24px;
    background: #4a90d9;
    color: white;
    border: none;
    border-radius: 20px;
    cursor: pointer;
    font-size: 14px;
}

/* ========== 错误提示 ========== */
.error-banner {
    background: #fff3f3;
    border: 1px solid #ffcccc;
    border-radius: 8px;
    padding: 12px 16px;
    margin-bottom: 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: #d44;
    font-size: 14px;
}

.error-banner button {
    padding: 4px 16px;
    background: #d44;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 13px;
}

/* ========== 加载动画 ========== */
.loading-spinner {
    display: flex;
    justify-content: center;
    padding: 40px;
}

.spinner {
    width: 32px;
    height: 32px;
    border: 3px solid #e0e0e0;
    border-top-color: #4a90d9;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
}

@keyframes spin {
    to { transform: rotate(360deg); }
}

/* ========== 滚动条样式 ========== */
::-webkit-scrollbar {
    width: 6px;
}

::-webkit-scrollbar-track {
    background: transparent;
}

::-webkit-scrollbar-thumb {
    background: #ccc;
    border-radius: 3px;
}

::-webkit-scrollbar-thumb:hover {
    background: #aaa;
}
```

- [ ] **Step 2: 验证文件**

```bash
ls E:/vsd2026/11/assets/style.css
```

---

### Task 6: 导航模块 — nav.js

**Files:**
- Create: `E:/vsd2026/11/shared/nav.js`

- [ ] **Step 1: 创建 nav.js**

```javascript
// nav.js - 导航模块
// 职责：创建左侧图标导航栏，负责页面切换

/**
 * 初始化左侧导航栏
 * 将导航 HTML 插入到页面中
 */
function initNav() {
    var navHtml = '<div class="side-nav" id="sideNav">' +
        '<div class="logo">📺</div>' +
        buildNavItem('home', '🏠', '首页', true) +
        buildNavItem('search', '🔍', '搜索', false) +
        buildNavItem('favorites', '⭐', '收藏', false) +
        buildNavItem('history', '🕐', '历史', false) +
        '</div>';

    // 在每个页面的 body 开头插入导航
    var container = document.getElementById('appContainer');
    if (!container) {
        return;
    }
    container.innerHTML = navHtml + '<div class="main-content" id="mainContent"></div>';

    // 绑定点击事件
    bindNavEvents();
}

/**
 * 构建单个导航项 HTML
 */
function buildNavItem(pageName, icon, label, isActive) {
    var activeClass = isActive ? ' active' : '';
    return '<button class="nav-item' + activeClass + '" data-page="' + pageName + '">' +
        '<span class="nav-icon">' + icon + '</span>' +
        '<span class="nav-label">' + label + '</span>' +
        '</button>';
}

/**
 * 绑定导航点击事件
 */
function bindNavEvents() {
    var navItems = document.querySelectorAll('.nav-item');
    for (var i = 0; i < navItems.length; i++) {
        navItems[i].addEventListener('click', function () {
            var page = this.getAttribute('data-page');
            navigateTo(page);
        });
    }
}

/**
 * 切换到指定页面
 * @param {string} page - 页面名称：'home' | 'search' | 'favorites' | 'history'
 */
function navigateTo(page) {
    // 获取当前页面的基础路径前缀
    var prefix = getPagePrefix();

    var pageMap = {
        'home': prefix + 'index.html',
        'search': prefix + 'search.html',
        'favorites': prefix + 'favorites.html',
        'history': prefix + 'history.html'
    };

    var targetUrl = pageMap[page];
    if (targetUrl) {
        window.location.href = targetUrl;
    }
}

/**
 * 获取当前页面路径的前缀
 * 在 Electron file:// 协议下自动适配
 */
function getPagePrefix() {
    // 从当前 URL 提取目录路径
    var currentPath = window.location.href;
    var lastSlash = currentPath.lastIndexOf('/');
    if (lastSlash === -1) {
        return '';
    }
    return currentPath.substring(0, lastSlash + 1);
}

/**
 * 设置当前激活的导航项
 * @param {string} pageName - 当前页面名称
 */
function setActiveNav(pageName) {
    var items = document.querySelectorAll('.nav-item');
    for (var i = 0; i < items.length; i++) {
        items[i].classList.remove('active');
        if (items[i].getAttribute('data-page') === pageName) {
            items[i].classList.add('active');
        }
    }
}
```

- [ ] **Step 2: 验证**

```bash
ls E:/vsd2026/11/shared/nav.js
```

---

### Task 7: 播放器核心模块 — player-core.js

**Files:**
- Create: `E:/vsd2026/11/shared/player-core.js`

- [ ] **Step 1: 创建 player-core.js**

```javascript
// player-core.js - 播放器核心模块
// 职责：创建和管理 HTML5 video 播放器

/**
 * 创建播放器实例
 * @param {HTMLElement} container - 播放器容器元素
 * @param {string} videoUrl - 视频文件 URL
 * @returns {Object} 播放器控制对象
 */
function createPlayer(container, videoUrl) {
    // 清空容器
    container.innerHTML = '';

    // 创建 video 元素
    var video = document.createElement('video');
    video.src = videoUrl;
    video.controls = true;
    video.style.width = '100%';
    video.style.height = '100%';
    video.style.objectFit = 'contain';
    video.setAttribute('playsinline', '');
    container.appendChild(video);

    var playerObj = {
        videoElement: video,
        play: function () {
            video.play().catch(function (err) {
                console.log('播放失败:', err.message);
            });
        },
        pause: function () {
            video.pause();
        },
        seek: function (timeInSeconds) {
            video.currentTime = timeInSeconds;
        },
        getCurrentTime: function () {
            return video.currentTime;
        },
        getDuration: function () {
            return video.duration;
        },
        setSource: function (newUrl) {
            video.src = newUrl;
        },
        destroy: function () {
            video.pause();
            video.src = '';
            video.remove();
        },
        onError: function (callback) {
            video.addEventListener('error', function () {
                var errorMessage = '视频加载失败';
                if (video.error) {
                    errorMessage = video.error.message || errorMessage;
                }
                callback(errorMessage);
            });
        },
        onReady: function (callback) {
            video.addEventListener('loadedmetadata', function () {
                callback();
            });
        }
    };

    return playerObj;
}

/**
 * 显示播放器错误界面
 * @param {HTMLElement} container - 播放器容器
 * @param {string} message - 错误信息
 * @param {Function} onRetry - 重试回调
 */
function showPlayerError(container, message, onRetry) {
    container.innerHTML =
        '<div class="player-error">' +
        '<div style="font-size:14px;margin-bottom:12px;">' + message + '</div>' +
        '<button onclick="arguments[0].stopPropagation();" id="retryBtn">切换播放源</button>' +
        '</div>';

    var retryBtn = container.querySelector('#retryBtn');
    if (retryBtn && onRetry) {
        retryBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            onRetry();
        });
    }
}
```

- [ ] **Step 2: 验证**

```bash
ls E:/vsd2026/11/shared/player-core.js
```

---

### Task 8: 首页 — index.html + index.js

**Files:**
- Create: `E:/vsd2026/11/pages/index.html`
- Create: `E:/vsd2026/11/pages/index.js`

- [ ] **Step 1: 创建 index.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>看剧助手 - 首页</title>
    <link rel="stylesheet" href="../assets/style.css">
</head>
<body>
    <div class="app-container" id="appContainer"></div>
    <script src="../shared/utils.js"></script>
    <script src="../shared/storage.js"></script>
    <script src="../shared/data-source.js"></script>
    <script src="../shared/nav.js"></script>
    <script src="index.js"></script>
</body>
</html>
```

- [ ] **Step 2: 创建 index.js**

```javascript
// index.js - 首页逻辑
// 职责：加载并展示热门剧集列表、分类筛选

(function () {
    'use strict';

    var currentGenre = ''; // 当前选中的分类，空字符串代表全部
    var allShows = [];     // 全部剧集数据缓存

    // 页面初始化
    function init() {
        initNav();
        setActiveNav('home');

        var mainContent = document.getElementById('mainContent');
        if (!mainContent) {
            return;
        }

        mainContent.innerHTML =
            '<h1 class="page-title">热门剧集</h1>' +
            '<div class="genre-tags" id="genreTags">' +
            '<span class="genre-tag active" data-genre="">全部</span>' +
            '</div>' +
            '<div id="showGrid"></div>';

        loadShows();
    }

    // 加载剧集数据
    function loadShows() {
        showLoading(true);
        getShowList()
            .then(function (shows) {
                allShows = shows;
                renderGenreTags(shows);
                renderShows(shows);
                showLoading(false);
            })
            .catch(function (error) {
                showError('网络异常，请检查网络', loadShows);
                showLoading(false);
            });
    }

    // 渲染分类标签
    function renderGenreTags(shows) {
        var allGenres = [];
        var seen = {};
        for (var i = 0; i < shows.length; i++) {
            var genres = shows[i].genres || [];
            for (var j = 0; j < genres.length; j++) {
                var g = genres[j];
                if (!seen[g]) {
                    seen[g] = true;
                    allGenres.push(g);
                }
            }
        }
        allGenres.sort();

        var tagsContainer = document.getElementById('genreTags');
        var html = '<span class="genre-tag active" data-genre="">全部</span>';
        for (var k = 0; k < allGenres.length; k++) {
            html += '<span class="genre-tag" data-genre="' + allGenres[k] + '">' + allGenres[k] + '</span>';
        }
        tagsContainer.innerHTML = html;

        // 绑定分类点击事件
        var tags = tagsContainer.querySelectorAll('.genre-tag');
        for (var t = 0; t < tags.length; t++) {
            tags[t].addEventListener('click', function () {
                currentGenre = this.getAttribute('data-genre');
                // 高亮当前标签
                var allTags = document.querySelectorAll('.genre-tag');
                for (var a = 0; a < allTags.length; a++) {
                    allTags[a].classList.remove('active');
                }
                this.classList.add('active');
                filterAndRender();
            });
        }
    }

    // 分类筛选并重新渲染
    function filterAndRender() {
        if (!currentGenre) {
            renderShows(allShows);
            return;
        }
        var filtered = [];
        for (var i = 0; i < allShows.length; i++) {
            var genres = allShows[i].genres || [];
            for (var j = 0; j < genres.length; j++) {
                if (genres[j] === currentGenre) {
                    filtered.push(allShows[i]);
                    break;
                }
            }
        }
        renderShows(filtered);
    }

    // 渲染剧集卡片
    function renderShows(shows) {
        var gridEl = document.getElementById('showGrid');
        if (!gridEl) {
            return;
        }

        if (shows.length === 0) {
            gridEl.innerHTML =
                '<div class="empty-state">' +
                '<div class="empty-icon">📭</div>' +
                '<div class="empty-text">暂无该分类的剧集</div>' +
                '</div>';
            return;
        }

        var html = '<div class="show-grid">';
        for (var i = 0; i < shows.length; i++) {
            var s = shows[i];
            var ratingText = s.rating ? '⭐ ' + s.rating.toFixed(1) : '';
            html +=
                '<div class="show-card" data-id="' + s.id + '">' +
                '<img class="card-image" src="' + s.image + '" alt="' + s.name + '" loading="lazy">' +
                '<div class="card-info">' +
                '<div class="card-title" title="' + s.name + '">' + s.name + '</div>' +
                '<div class="card-meta">' +
                '<span class="rating-star">' + ratingText + '</span>' +
                '</div>' +
                '</div>' +
                '</div>';
        }
        html += '</div>';
        gridEl.innerHTML = html;

        // 绑定卡片点击事件 → 跳转到播放页
        var cards = gridEl.querySelectorAll('.show-card');
        for (var c = 0; c < cards.length; c++) {
            cards[c].addEventListener('click', function () {
                var showId = this.getAttribute('data-id');
                window.location.href = getPagePrefix() + 'play.html?id=' + showId;
            });
        }
    }

    // 显示/隐藏加载动画
    function showLoading(show) {
        var gridEl = document.getElementById('showGrid');
        if (!gridEl) {
            return;
        }
        if (show) {
            gridEl.innerHTML =
                '<div class="loading-spinner"><div class="spinner"></div></div>';
        }
    }

    // 显示错误提示
    function showError(message, retryCallback) {
        var mainContent = document.getElementById('mainContent');
        if (!mainContent) {
            return;
        }
        var banner = document.createElement('div');
        banner.className = 'error-banner';
        banner.innerHTML =
            '<span>' + message + '</span>' +
            '<button id="retryButton">重试</button>';
        mainContent.insertBefore(banner, mainContent.firstChild);

        var retryBtn = document.getElementById('retryButton');
        if (retryBtn) {
            retryBtn.addEventListener('click', function () {
                banner.remove();
                if (retryCallback) {
                    retryCallback();
                }
            });
        }
    }

    // 启动
    init();
})();
```

- [ ] **Step 3: 验证页面可加载**

```bash
cd E:/vsd2026/11 && npx electron .
```

Expected: 应用窗口打开，显示左侧导航栏 + 热门剧集列表（来自 TVmaze API 真实数据）。

---

### Task 9: 搜索页 — search.html + search.js

**Files:**
- Create: `E:/vsd2026/11/pages/search.html`
- Create: `E:/vsd2026/11/pages/search.js`

- [ ] **Step 1: 创建 search.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>看剧助手 - 搜索</title>
    <link rel="stylesheet" href="../assets/style.css">
</head>
<body>
    <div class="app-container" id="appContainer"></div>
    <script src="../shared/utils.js"></script>
    <script src="../shared/data-source.js"></script>
    <script src="../shared/nav.js"></script>
    <script src="search.js"></script>
</body>
</html>
```

- [ ] **Step 2: 创建 search.js**

```javascript
// search.js - 搜索页逻辑
// 职责：处理搜索输入，展示搜索结果

(function () {
    'use strict';

    function init() {
        initNav();
        setActiveNav('search');

        var mainContent = document.getElementById('mainContent');
        if (!mainContent) {
            return;
        }

        mainContent.innerHTML =
            '<h1 class="page-title">搜索剧集</h1>' +
            '<div class="search-box">' +
            '<span class="search-icon">🔍</span>' +
            '<input type="text" id="searchInput" placeholder="输入剧名搜索...">' +
            '</div>' +
            '<div id="searchResults"></div>';

        // 绑定搜索输入（防抖处理）
        var searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', debounce(handleSearch, 400));
            // 自动聚焦
            searchInput.focus();
        }
    }

    function handleSearch() {
        var keyword = document.getElementById('searchInput').value.trim();
        var resultsEl = document.getElementById('searchResults');

        if (!keyword) {
            resultsEl.innerHTML =
                '<div class="empty-state">' +
                '<div class="empty-icon">🔍</div>' +
                '<div class="empty-text">输入关键词开始搜索</div>' +
                '</div>';
            return;
        }

        showLoading(true);
        searchShows(keyword)
            .then(function (results) {
                showLoading(false);
                if (results.length === 0) {
                    resultsEl.innerHTML =
                        '<div class="empty-state">' +
                        '<div class="empty-icon">😕</div>' +
                        '<div class="empty-text">没有找到相关剧集</div>' +
                        '</div>';
                    return;
                }
                renderResults(results);
            })
            .catch(function (error) {
                showLoading(false);
                showError(resultsEl, '搜索失败，请检查网络', function () {
                    handleSearch();
                });
            });
    }

    function renderResults(results) {
        var resultsEl = document.getElementById('searchResults');
        var html = '<div class="show-grid">';
        for (var i = 0; i < results.length; i++) {
            var s = results[i];
            var ratingText = s.rating ? '⭐ ' + s.rating.toFixed(1) : '';
            html +=
                '<div class="show-card" data-id="' + s.id + '">' +
                '<img class="card-image" src="' + s.image + '" alt="' + s.name + '" loading="lazy">' +
                '<div class="card-info">' +
                '<div class="card-title" title="' + s.name + '">' + s.name + '</div>' +
                '<div class="card-meta">' +
                '<span class="rating-star">' + ratingText + '</span>' +
                '</div>' +
                '</div>' +
                '</div>';
        }
        html += '</div>';
        resultsEl.innerHTML = html;

        // 绑定卡片点击 → 跳转播放页
        var cards = resultsEl.querySelectorAll('.show-card');
        for (var c = 0; c < cards.length; c++) {
            cards[c].addEventListener('click', function () {
                var showId = this.getAttribute('data-id');
                window.location.href = getPagePrefix() + 'play.html?id=' + showId;
            });
        }
    }

    function showLoading(show) {
        var resultsEl = document.getElementById('searchResults');
        if (show) {
            resultsEl.innerHTML =
                '<div class="loading-spinner"><div class="spinner"></div></div>';
        }
    }

    function showError(container, message, retryCallback) {
        container.innerHTML =
            '<div class="error-banner">' +
            '<span>' + message + '</span>' +
            '<button id="retryButton">重试</button>' +
            '</div>';
        var retryBtn = document.getElementById('retryButton');
        if (retryBtn && retryCallback) {
            retryBtn.addEventListener('click', function () {
                if (retryCallback) {
                    retryCallback();
                }
            });
        }
    }

    init();
})();
```

- [ ] **Step 3: 验证搜索功能**

在首页点击搜索图标 → 跳转到搜索页 → 输入 "Mr Robot" → 应显示搜索结果。

---

### Task 10: 播放页 — play.html + play.js

**Files:**
- Create: `E:/vsd2026/11/pages/play.html`
- Create: `E:/vsd2026/11/pages/play.js`

- [ ] **Step 1: 创建 play.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>看剧助手 - 播放</title>
    <link rel="stylesheet" href="../assets/style.css">
</head>
<body>
    <div class="app-container" id="appContainer"></div>
    <script src="../shared/utils.js"></script>
    <script src="../shared/storage.js"></script>
    <script src="../shared/data-source.js"></script>
    <script src="../shared/player-core.js"></script>
    <script src="../shared/nav.js"></script>
    <script src="play.js"></script>
</body>
</html>
```

- [ ] **Step 2: 创建 play.js**

```javascript
// play.js - 播放页逻辑
// 职责：加载剧集详情、选集列表、播放视频、记录观看历史

(function () {
    'use strict';

    var currentShow = null;     // 当前剧集详情
    var currentPlayer = null;   // 当前播放器实例
    var currentEpisode = null;  // 当前播放的分集

    // 从 URL 参数获取 showId
    function getShowIdFromUrl() {
        var urlParams = new URLSearchParams(window.location.search);
        var id = urlParams.get('id');
        if (id) {
            return parseInt(id, 10);
        }
        return null;
    }

    function init() {
        initNav();
        // 注意：播放页不设导航高亮，因为是从首页/搜索跳转来的

        var showId = getShowIdFromUrl();
        if (!showId) {
            showEmptyMessage('未指定剧集');
            return;
        }

        var mainContent = document.getElementById('mainContent');
        if (!mainContent) {
            return;
        }

        mainContent.innerHTML =
            '<div class="player-page">' +
            '<div class="player-container" id="playerContainer">' +
            '<div class="loading-spinner"><div class="spinner"></div></div>' +
            '</div>' +
            '<div class="player-info" id="playerInfo">' +
            '<div class="show-name">加载中...</div>' +
            '</div>' +
            '<div class="episode-list" id="episodeList">' +
            '<div class="loading-spinner"><div class="spinner"></div></div>' +
            '</div>' +
            '</div>';

        loadShowDetail(showId);
    }

    function loadShowDetail(showId) {
        getShowDetail(showId)
            .then(function (detail) {
                currentShow = detail;
                renderPlayerInfo(detail);
                renderEpisodeList(detail.episodes);
                // 自动播放第一集
                playFirstEpisode(detail.episodes);
            })
            .catch(function (error) {
                showEmptyMessage('加载失败，请返回重试');
            });
    }

    function renderPlayerInfo(show) {
        var infoEl = document.getElementById('playerInfo');
        if (!infoEl) {
            return;
        }
        var genresText = (show.genres || []).join(' · ');
        infoEl.innerHTML =
            '<div class="show-name">' + show.name + '</div>' +
            '<div class="episode-name">' + genresText + ' | 评分: ' + (show.rating || '暂无') + '</div>';
    }

    function renderEpisodeList(episodes) {
        var listEl = document.getElementById('episodeList');
        if (!listEl) {
            return;
        }

        if (!episodes || episodes.length === 0) {
            listEl.innerHTML =
                '<div class="empty-state">' +
                '<div class="empty-text">暂无分集信息</div>' +
                '</div>';
            return;
        }

        // 按季分组
        var seasons = {};
        for (var i = 0; i < episodes.length; i++) {
            var ep = episodes[i];
            var season = ep.season;
            if (!seasons[season]) {
                seasons[season] = [];
            }
            seasons[season].push(ep);
        }

        var html = '';
        var seasonKeys = Object.keys(seasons).sort(function (a, b) { return a - b; });
        for (var s = 0; s < seasonKeys.length; s++) {
            var seasonNum = seasonKeys[s];
            var seasonEps = seasons[seasonNum];
            html += '<div class="season-title">第 ' + seasonNum + ' 季（' + seasonEps.length + ' 集）</div>';
            for (var e = 0; e < seasonEps.length; e++) {
                var ep = seasonEps[e];
                html +=
                    '<div class="episode-item" data-ep-id="' + ep.id + '" data-season="' + ep.season + '" data-number="' + ep.number + '">' +
                    '<span class="ep-number">第 ' + ep.number + ' 集</span>' +
                    '<span class="ep-name">' + (ep.name || '第 ' + ep.number + ' 集') + '</span>' +
                    '</div>';
            }
        }

        listEl.innerHTML = html;

        // 绑定选集点击
        var items = listEl.querySelectorAll('.episode-item');
        for (var j = 0; j < items.length; j++) {
            items[j].addEventListener('click', function () {
                var epId = parseInt(this.getAttribute('data-ep-id'), 10);
                var season = parseInt(this.getAttribute('data-season'), 10);
                var number = parseInt(this.getAttribute('data-number'), 10);
                playEpisode({ id: epId, season: season, number: number, name: this.querySelector('.ep-name').textContent });
            });
        }
    }

    function playFirstEpisode(episodes) {
        if (!episodes || episodes.length === 0) {
            return;
        }
        var firstEp = episodes[0];
        playEpisode(firstEp);
    }

    function playEpisode(episode) {
        currentEpisode = episode;

        // 构建视频 URL（示例：使用公开测试视频）
        // 实际使用时替换为真实视频源
        var videoUrl = getVideoUrl(episode);

        var playerContainer = document.getElementById('playerContainer');
        if (!playerContainer) {
            return;
        }

        // 销毁旧播放器
        if (currentPlayer) {
            currentPlayer.destroy();
            currentPlayer = null;
        }

        // 创建新播放器
        currentPlayer = createPlayer(playerContainer, videoUrl);
        currentPlayer.play();

        // 错误处理
        currentPlayer.onError(function (errorMsg) {
            showPlayerError(playerContainer, errorMsg, function () {
                // 切换一个备用源
                var fallbackUrl = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4';
                currentPlayer.destroy();
                currentPlayer = createPlayer(playerContainer, fallbackUrl);
                currentPlayer.play();
            });
        });

        // 记录观看历史
        if (currentShow) {
            addHistory(currentShow, episode);
        }

        // 更新播放器下方的详情
        var infoEl = document.getElementById('playerInfo');
        if (infoEl && currentShow) {
            var epTitle = episode.name || '第 ' + episode.number + ' 集';
            infoEl.innerHTML =
                '<div class="show-name">' + currentShow.name + '</div>' +
                '<div class="episode-name">正在播放：S' + episode.season + 'E' + episode.number + ' ' + epTitle + '</div>';
        }
    }

    /**
     * 获取视频播放 URL
     * 当前使用公开测试视频，后续可对接真实视频源
     */
    function getVideoUrl(episode) {
        // 示例视频：Big Buck Bunny（公开测试视频）
        var sampleVideos = [
            'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
            'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
            'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
            'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4'
        ];
        // 按照分集编号轮换使用不同示例视频
        var index = ((episode.number || 1) - 1) % sampleVideos.length;
        return sampleVideos[index];
    }

    function showEmptyMessage(message) {
        var mainContent = document.getElementById('mainContent');
        if (mainContent) {
            mainContent.innerHTML =
                '<div class="empty-state">' +
                '<div class="empty-icon">📺</div>' +
                '<div class="empty-text">' + message + '</div>' +
                '<button onclick="window.history.back()">返回</button>' +
                '</div>';
        }
    }

    init();
})();
```

- [ ] **Step 3: 验证播放功能**

从首页点击任意剧集卡片 → 应跳转到播放页 → 显示剧集信息 + 分集列表 + 自动播放测试视频。

---

### Task 11: 收藏页 — favorites.html + favorites.js

**Files:**
- Create: `E:/vsd2026/11/pages/favorites.html`
- Create: `E:/vsd2026/11/pages/favorites.js`

- [ ] **Step 1: 创建 favorites.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>看剧助手 - 我的收藏</title>
    <link rel="stylesheet" href="../assets/style.css">
</head>
<body>
    <div class="app-container" id="appContainer"></div>
    <script src="../shared/storage.js"></script>
    <script src="../shared/nav.js"></script>
    <script src="favorites.js"></script>
</body>
</html>
```

- [ ] **Step 2: 创建 favorites.js**

```javascript
// favorites.js - 收藏页逻辑
// 职责：展示已收藏剧集，支持取消收藏

(function () {
    'use strict';

    function init() {
        initNav();
        setActiveNav('favorites');

        var mainContent = document.getElementById('mainContent');
        if (!mainContent) {
            return;
        }

        mainContent.innerHTML =
            '<h1 class="page-title">⭐ 我的收藏</h1>' +
            '<div id="favoriteGrid"></div>';

        renderFavorites();
    }

    function renderFavorites() {
        var gridEl = document.getElementById('favoriteGrid');
        var favorites = getFavorites();

        if (favorites.length === 0) {
            gridEl.innerHTML =
                '<div class="empty-state">' +
                '<div class="empty-icon">📺</div>' +
                '<div class="empty-text">还没有收藏的剧集，去首页逛逛吧~</div>' +
                '<button data-nav="home">去首页</button>' +
                '</div>';

            var btn = gridEl.querySelector('button[data-nav]');
            if (btn) {
                btn.addEventListener('click', function () {
                    navigateTo('home');
                });
            }
            return;
        }

        var html = '<div class="show-grid">';
        for (var i = 0; i < favorites.length; i++) {
            var s = favorites[i];
            html +=
                '<div class="show-card" data-id="' + s.id + '">' +
                '<img class="card-image" src="' + s.image + '" alt="' + s.name + '" loading="lazy">' +
                '<div class="card-info">' +
                '<div class="card-title" title="' + s.name + '">' + s.name + '</div>' +
                '<div class="card-meta">' +
                '<span class="rating-star">' + (s.rating ? '⭐ ' + s.rating.toFixed(1) : '') + '</span>' +
                '</div>' +
                '</div>' +
                '</div>';
        }
        html += '</div>';
        gridEl.innerHTML = html;

        // 绑定点击 → 跳转播放
        var cards = gridEl.querySelectorAll('.show-card');
        for (var c = 0; c < cards.length; c++) {
            cards[c].addEventListener('click', function () {
                var showId = this.getAttribute('data-id');
                window.location.href = getPagePrefix() + 'play.html?id=' + showId;
            });
        }
    }

    init();
})();
```

- [ ] **Step 4: 验证收藏功能**

从播放页/首页需要添加收藏按钮。在 play.js 的 player-info 区域需要添加收藏按钮。我们稍后在集成环节完善。

---

### Task 12: 历史页 — history.html + history.js

**Files:**
- Create: `E:/vsd2026/11/pages/history.html`
- Create: `E:/vsd2026/11/pages/history.js`

- [ ] **Step 1: 创建 history.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>看剧助手 - 观看历史</title>
    <link rel="stylesheet" href="../assets/style.css">
</head>
<body>
    <div class="app-container" id="appContainer"></div>
    <script src="../shared/storage.js"></script>
    <script src="../shared/nav.js"></script>
    <script src="history.js"></script>
</body>
</html>
```

- [ ] **Step 2: 创建 history.js**

```javascript
// history.js - 历史页逻辑
// 职责：展示观看历史记录

(function () {
    'use strict';

    function init() {
        initNav();
        setActiveNav('history');

        var mainContent = document.getElementById('mainContent');
        if (!mainContent) {
            return;
        }

        mainContent.innerHTML =
            '<h1 class="page-title">🕐 观看历史</h1>' +
            '<div id="historyList"></div>';

        renderHistory();
    }

    function renderHistory() {
        var listEl = document.getElementById('historyList');
        var history = getHistory();

        if (history.length === 0) {
            listEl.innerHTML =
                '<div class="empty-state">' +
                '<div class="empty-icon">📺</div>' +
                '<div class="empty-text">还没有观看记录</div>' +
                '<button data-nav="home">去首页</button>' +
                '</div>';

            var btn = listEl.querySelector('button[data-nav]');
            if (btn) {
                btn.addEventListener('click', function () {
                    navigateTo('home');
                });
            }
            return;
        }

        var html = '';
        for (var i = 0; i < history.length; i++) {
            var h = history[i];
            var timeText = formatTimeAgo(h.watchedAt);
            html +=
                '<div class="episode-item" data-show-id="' + h.showId + '" data-ep-id="' + h.episodeId + '">' +
                '<img src="' + h.showImage + '" style="width:60px;height:84px;border-radius:6px;object-fit:cover;" alt="">' +
                '<div style="flex:1;min-width:0;">' +
                '<div class="ep-name" style="font-weight:500;">' + h.showName + '</div>' +
                '<div class="ep-number">S' + h.season + 'E' + h.episodeNumber + ' - ' + (h.episodeName || '第 ' + h.episodeNumber + ' 集') + '</div>' +
                '<div style="font-size:12px;color:#aaa;">' + timeText + '</div>' +
                '</div>' +
                '</div>';
        }
        listEl.innerHTML = html;

        // 绑定点击 → 跳转播放
        var items = listEl.querySelectorAll('.episode-item');
        for (var j = 0; j < items.length; j++) {
            items[j].addEventListener('click', function () {
                var showId = this.getAttribute('data-show-id');
                window.location.href = getPagePrefix() + 'play.html?id=' + showId;
            });
        }
    }

    /**
     * 将 ISO 时间格式化为 "x 分钟前" / "x 小时前" / "x 天前"
     * @param {string} isoString - ISO 时间字符串
     * @returns {string} 友好的时间描述
     */
    function formatTimeAgo(isoString) {
        var now = new Date();
        var then = new Date(isoString);
        var diffMs = now - then;

        var diffMinutes = Math.floor(diffMs / 60000);
        if (diffMinutes < 1) {
            return '刚刚';
        }
        if (diffMinutes < 60) {
            return diffMinutes + ' 分钟前';
        }

        var diffHours = Math.floor(diffMinutes / 60);
        if (diffHours < 24) {
            return diffHours + ' 小时前';
        }

        var diffDays = Math.floor(diffHours / 24);
        if (diffDays < 30) {
            return diffDays + ' 天前';
        }

        return then.toLocaleDateString('zh-CN');
    }

    init();
})();
```

- [ ] **Step 3: 验证历史页**

在播放页观看视频后，切换到历史页，应能看到观看记录。

---

### Task 13: 集成测试 — 全流程验证

- [ ] **Step 1: 逐个页面打开检查**

```bash
# 启动应用
cd E:/vsd2026/11 && npx electron .
```

按顺序验证：
1. **首页** → 是否加载出剧集列表？分类标签是否工作？
2. **搜索页** → 输入关键词，是否有搜索结果？
3. **播放页** → 点击剧集后，是否加载播放器 + 分集列表？
4. **收藏页** → 初始为空状态。添加收藏功能需在播放页补充收藏按钮。
5. **历史页** → 观看后是否有历史记录？

- [ ] **Step 2: 补充播放页收藏按钮**

在播放页 `play.js` 的 `renderPlayerInfo` 函数返回的 HTML 中添加收藏按钮。找到 play.js 中 `renderPlayerInfo` 函数的 `infoEl.innerHTML` 行，替换为：

```javascript
var isFav = isFavorited(show.id);
var favButtonHtml = isFav
    ? '<button id="favButton" style="background:#f5a623;color:white;border:none;padding:4px 12px;border-radius:4px;cursor:pointer;">★ 已收藏</button>'
    : '<button id="favButton" style="background:#4a90d9;color:white;border:none;padding:4px 12px;border-radius:4px;cursor:pointer;">☆ 收藏</button>';

infoEl.innerHTML =
    '<div class="show-name">' + show.name + '</div>' +
    '<div class="episode-name">' + genresText + ' | 评分: ' + (show.rating || '暂无') + '</div>' +
    '<div style="margin-top:8px;">' + favButtonHtml + '</div>';

// 绑定收藏按钮
var favBtn = document.getElementById('favButton');
if (favBtn) {
    favBtn.addEventListener('click', function () {
        if (isFavorited(show.id)) {
            removeFavorite(show.id);
            favBtn.textContent = '☆ 收藏';
            favBtn.style.background = '#4a90d9';
        } else {
            addFavorite({
                id: show.id,
                name: show.name,
                image: show.image || show.imageUrl || '',
                genres: show.genres || [],
                rating: show.rating
            });
            favBtn.textContent = '★ 已收藏';
            favBtn.style.background = '#f5a623';
        }
    });
}
```

- [ ] **Step 3: 全流程走通**

1. 首页 → 浏览剧集 → 分类筛选
2. 搜索 → 找到特定剧集
3. 点击剧集 → 进入播放页 → 点击收藏
4. 选择不同分集播放 → 自动记录历史
5. 切换到收藏页 → 看到刚才收藏的剧集
6. 切换到历史页 → 看到刚才的观看记录

- [ ] **Step 4: 错误场景验证**

1. 断开网络 → 首页应显示"网络异常" + 重试按钮
2. 搜索无结果关键词 → 显示"没有找到相关剧集"
3. 重新打开应用 → 收藏和历史记录仍在（localStorage 持久化）

---

### Task 14: 最终提交

- [ ] **Step 1: 确认所有文件存在**

```bash
echo "=== 文件清单 ==="
ls "E:/vsd2026/11/package.json"
ls "E:/vsd2026/11/main.js"
ls "E:/vsd2026/11/.gitignore"
echo "--- shared ---"
ls "E:/vsd2026/11/shared/"
echo "--- pages ---"
ls "E:/vsd2026/11/pages/"
echo "--- assets ---"
ls "E:/vsd2026/11/assets/"
```

Expected: 所有文件都在。

- [ ] **Step 2: 初始化 git 并提交**

```bash
cd E:/vsd2026/11
git init
git add -A
git commit -m "feat: 完成看剧助手应用 - 浏览/搜索/播放/收藏/历史"
```
