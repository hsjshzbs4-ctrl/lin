# LH 影视 APP v1.1 全量优化实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 对 v1.0 执行 30 项优化，覆盖架构重构/性能/安全/代码质量/UX/打包/稳定性七个维度。

**Architecture:** 以"先拆后优"为原则：先拆分巨型文件（main.js、play.js）建立清晰模块边界，再逐层优化各模块内部逻辑，最后处理打包部署。每批改动独立可测、独立可提交。

**Tech Stack:** Electron 33, HLS.js 1.5, Node.js (crypto/fs/https), 新增 puppeteer-core, electron-updater

**Test strategy:** 本项目无单元测试框架，验证方式为 `npm start` 手动验证 + `npm run dist` 打包验证。

---

## 文件结构变更总览

```
新增文件 (14个):
├── shared/http-client.js        # 统一 HTTP 请求客户端
├── shared/cache-manager.js      # 统一缓存层 (LRU + TTL)
├── shared/ui-helpers.js         # 通用 UI 状态函数
├── shared/ipc/search-ipc.js     # 搜索相关 IPC handlers
├── shared/ipc/anime-ipc.js      # 动漫相关 IPC handlers
├── shared/ipc/download-ipc.js   # 下载相关 IPC handlers
├── shared/ipc/catalog-ipc.js    # 目录相关 IPC handlers
├── pages/js/player-controller.js # 播放器控制逻辑
├── pages/js/episode-panel.js     # 选集面板逻辑
├── pages/js/download-ui.js       # 下载UI逻辑
├── pages/js/webview-fallback.js  # Webview降级逻辑
├── pages/js/offline.js           # 离线模式

修改文件 (22个):
├── main.js                      # 拆出IPC → 只保留窗口+注册
├── preload.js                   # JSDoc + rate-limit + HLS暴露
├── package.json                 # 依赖 + ASAR + updater
├── shared/video-source.js       # 并行搜索 + 并行验证
├── shared/downloader.js         # 流式写入 + 断点续传
├── shared/show-catalog.js       # LRU淘汰
├── shared/video-scraper.js      # Page池 + 自动找浏览器
├── shared/storage.js            # SHA256 + 加密存储
├── shared/player-core.js        # 移除重复逻辑
├── shared/nav.js                # body data-page
├── assets/style.css             # 新增CSS class
├── pages/play.html              # 拆分script引用
├── pages/play.js                # 拆分为多个模块
├── pages/index.html             # 移除HLS引用
├── pages/tv.html                # 引入ui-helpers
├── pages/movies.html            # 引入ui-helpers
├── pages/anime.html             # 引入ui-helpers
├── pages/index.js               # 骨架屏
├── pages/tv.js                  # 通用UI状态
├── pages/movies.js              # 通用UI状态
├── pages/anime.js               # 通用UI状态
└── pages/library.js             # 离线模式检测
```

---

## 阶段一：架构重构（4项 → 4个任务）

### Task 1: 创建统一 HTTP 客户端 `shared/http-client.js`

**Files:**
- Create: `shared/http-client.js`

- [ ] **Step 1: 创建 http-client.js**

```js
// http-client.js - 统一 HTTP 请求客户端
// 职责：GET/POST 请求、重定向跟随、超时控制、GZIP解压
// 替代 api-client/downloader/bilibili-scraper/anime-scraper 中各自实现的 httpGet

const https = require('https');
const http = require('http');
const { URL } = require('url');

/**
 * HTTP GET 请求
 * @param {string} url - 请求URL
 * @param {Object} opts - 可选配置
 * @param {Object} opts.headers - 额外请求头
 * @param {number} opts.timeout - 超时ms (默认8000)
 * @param {boolean} opts.binary - 返回Buffer (默认false返回string)
 * @param {number} opts.maxRedirects - 最大重定向次数 (默认5)
 * @returns {Promise<string|Buffer|Object>} 响应内容或 {status, data}
 */
function httpGet(url, opts) {
    return new Promise(function (resolve, reject) {
        var options = opts || {};
        var timeout = options.timeout || 8000;
        var binary = options.binary || false;
        var maxRedirects = options.maxRedirects || 5;
        var redirectCount = 0;

        function doRequest(targetUrl) {
            var urlObj;
            try { urlObj = new URL(targetUrl); } catch (e) { reject(e); return; }

            var transport = urlObj.protocol === 'https:' ? https : http;

            var req = transport.request({
                hostname: urlObj.hostname,
                path: urlObj.pathname + urlObj.search,
                method: 'GET',
                headers: Object.assign({
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Accept': '*/*',
                    'Accept-Encoding': 'gzip, deflate'
                }, options.headers || {}),
                timeout: timeout
            }, function (res) {
                // 处理重定向
                if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                    redirectCount++;
                    if (redirectCount > maxRedirects) {
                        reject(new Error('重定向次数过多'));
                        return;
                    }
                    doRequest(res.headers.location);
                    return;
                }

                var chunks = [];
                res.on('data', function (c) { chunks.push(c); });
                res.on('end', function () {
                    var buf = Buffer.concat(chunks);

                    // GZIP 解压
                    if (res.headers['content-encoding'] === 'gzip') {
                        try {
                            var zlib = require('zlib');
                            buf = zlib.gunzipSync(buf);
                        } catch (e) {
                            // 解压失败，使用原始数据
                        }
                    }

                    if (binary) {
                        resolve(buf);
                    } else {
                        var body = buf.toString('utf-8');
                        // 尝试解析 JSON
                        try {
                            resolve({ status: res.statusCode, data: JSON.parse(body), headers: res.headers });
                        } catch (e) {
                            resolve({ status: res.statusCode, data: body, headers: res.headers });
                        }
                    }
                });
            });

            req.on('error', function (e) { reject(e); });
            req.on('timeout', function () { req.destroy(); reject(new Error('HTTP请求超时 (' + timeout + 'ms)')); });
            req.end();
        }

        doRequest(url);
    });
}

/**
 * 带自动重试的 HTTP GET
 * @param {string} url
 * @param {Object} opts - 同 httpGet，额外支持 retries
 * @returns {Promise}
 */
function httpGetWithRetry(url, opts) {
    var retries = (opts && opts.retries) || 2;
    var lastErr = null;

    function attempt(n) {
        return httpGet(url, opts).catch(function (err) {
            lastErr = err;
            if (n > 0) {
                return new Promise(function (r) {
                    setTimeout(function () { r(attempt(n - 1)); }, 1000);
                });
            }
            throw lastErr;
        });
    }

    return attempt(retries);
}

module.exports = {
    httpGet: httpGet,
    httpGetWithRetry: httpGetWithRetry
};
```

- [ ] **Step 2: 验证模块可加载**

```bash
node -e "var h = require('./shared/http-client.js'); console.log('OK:', Object.keys(h));"
```
Expected: `OK: [ 'httpGet', 'httpGetWithRetry' ]`

---

### Task 2: 拆分 main.js 的 IPC handlers 到 `shared/ipc/`

**Files:**
- Create: `shared/ipc/search-ipc.js`
- Create: `shared/ipc/anime-ipc.js`
- Create: `shared/ipc/download-ipc.js`
- Create: `shared/ipc/catalog-ipc.js`
- Modify: `main.js`

- [ ] **Step 1: 创建目录**

```bash
mkdir shared/ipc
```

- [ ] **Step 2: 创建 `shared/ipc/search-ipc.js`**

```js
// search-ipc.js - 搜索+详情+首页 IPC handlers
const videoSource = require('../video-source.js');
const catalog = require('../show-catalog.js');

function T(promise, ms, fallback) {
    return Promise.race([promise, new Promise(function (r) { setTimeout(function () { r(fallback); }, ms); })]);
}

function registerSearchIpc(ipcMain) {
    ipcMain.handle('get-home-data', async function () {
        var d = catalog.getHomepageData();
        if (d.hotShows.length > 0) return { lastUpdated: d.lastUpdated, categories: d.categories, videos: d.hotShows, recentUpdates: d.recentUpdates, total: d.totalShows };
        return T(videoSource.getHomeFeed(), 15000, { categories: [], videos: [] });
    });

    ipcMain.handle('get-category-videos', async function (e, catId, page) {
        return T(videoSource.getCategoryVideos(catId, page), 12000, { videos: [], total: 0 });
    });

    ipcMain.handle('search-video', async function (e, showName, epNum) {
        return catalog.cachedSearch(showName + '_' + epNum, function () {
            return videoSource.searchEpisode(showName, epNum || 1);
        }, 15000);
    });

    ipcMain.handle('get-show-detail', async function (e, showName) {
        var r = await T(catalog.cachedSearch('d_' + showName, function () {
            return videoSource.getShowDetail(showName).then(function (d) { return d ? [d] : []; });
        }, 15000), 15000, []);
        return r.length > 0 ? r[0] : null;
    });
}

module.exports = { registerSearchIpc: registerSearchIpc };
```

- [ ] **Step 3: 创建 `shared/ipc/anime-ipc.js`**

```js
// anime-ipc.js - 动漫 IPC handlers
const animeScraper = require('../anime-scraper.js');
const animeCatalog = require('../anime-catalog.js');

function T(promise, ms, fallback) {
    return Promise.race([promise, new Promise(function (r) { setTimeout(function () { r(fallback); }, ms); })]);
}

function registerAnimeIpc(ipcMain) {
    ipcMain.handle('get-anime-list', async function (e, catId, page) {
        return T(animeScraper.getAnimeList(catId, page), 12000, { list: [], totalPages: 0 });
    });

    ipcMain.handle('get-anime-detail', async function (e, animeId) {
        return T(animeScraper.getAnimeDetail(animeId), 12000, null);
    });

    ipcMain.handle('get-anime-play-url', async function (e, playUrl) {
        return T(animeScraper.getPlayUrl(playUrl), 10000, null);
    });

    ipcMain.handle('search-anime', async function (e, keyword) {
        return T(animeScraper.searchAnime(keyword), 12000, []);
    });

    ipcMain.handle('get-anime-catalog', async function (e, catId) {
        if (catId === 'kr') return animeCatalog.getByCategory('韩漫');
        if (catId === 'all') return animeCatalog.getAll();
        var m = { '1': '日漫', '2': '国漫', '3': '美漫', '20': '剧场版' };
        return animeCatalog.getByCategory(m[catId] || '日漫');
    });

    ipcMain.handle('find-anime-online', async function (e, animeName, animeId) {
        return T((async function () {
            try { return await animeScraper.getAnimeDetail(animeId); } catch (e1) {
                try { var r = await animeScraper.searchAnime(animeName); if (r.length > 0) return await animeScraper.getAnimeDetail(r[0].id); } catch (e2) {}
                return null;
            }
        })(), 15000, null);
    });
}

module.exports = { registerAnimeIpc: registerAnimeIpc };
```

- [ ] **Step 4: 创建 `shared/ipc/download-ipc.js`**

```js
// download-ipc.js - 下载+设置 IPC handlers
const downloader = require('../downloader.js');
const catalog = require('../show-catalog.js');
const { shell } = require('electron');

var mainWindowRef = null;

function setMainWindow(win) { mainWindowRef = win; }

var downloadIdCounter = 0;

function registerDownloadIpc(ipcMain) {
    ipcMain.handle('download-episode', async function (e, task) {
        task.id = 'dl_' + (++downloadIdCounter) + '_' + Date.now();
        task._status = 'queued';
        console.log('[下载] 开始:', task.showName, task.episodeLabel);
        downloader.downloadEpisode(task)
            .then(function (fp) { if (mainWindowRef && !mainWindowRef.isDestroyed()) mainWindowRef.webContents.send('download-complete', { id: task.id, filePath: fp, showName: task.showName, episodeLabel: task.episodeLabel }); })
            .catch(function (err) { if (mainWindowRef && !mainWindowRef.isDestroyed()) mainWindowRef.webContents.send('download-error', { id: task.id, error: err.message }); });
        return { id: task.id, status: 'started' };
    });

    ipcMain.handle('get-download-status', async function () { return downloader.getDownloadStatus(); });
    ipcMain.handle('get-local-shows', async function () { return downloader.getLocalShows(); });
    ipcMain.handle('get-local-library', async function () { return downloader.getLocalLibrary(); });
    ipcMain.handle('delete-local-episode', async function (e, fp) { return downloader.deleteLocalEpisode(fp); });

    ipcMain.handle('get-local-file-path', async function (e, showName, epLabel) {
        var lib = downloader.getLocalLibrary();
        for (var i = 0; i < lib.length; i++) { if (lib[i].showName === showName && lib[i].episodeLabel === epLabel) return lib[i].filePath; }
        return null;
    });

    ipcMain.handle('open-download-dir', async function () {
        shell.openPath(downloader.DOWNLOAD_DIR);
    });

    ipcMain.handle('clear-search-cache', async function () {
        catalog.clearSearchCache();
        return true;
    });
}

module.exports = { registerDownloadIpc: registerDownloadIpc, setMainWindow: setMainWindow };
```

- [ ] **Step 5: 创建 `shared/ipc/catalog-ipc.js`**

```js
// catalog-ipc.js - 目录+电影数据 IPC handlers
const catalog = require('../show-catalog.js');
const jpMovieCatalog = require('../../jp-movie-catalog.json');
const krMovieCatalog = require('../../kr-movie-catalog.json');

function registerCatalogIpc(ipcMain) {
    ipcMain.handle('get-catalog-status', async function () { return catalog.getUpdateStatus(); });
    ipcMain.handle('trigger-update', async function () { return catalog.performUpdate(); });
    ipcMain.handle('get-jp-movies', async function () { return jpMovieCatalog; });
    ipcMain.handle('get-kr-movies', async function () { return krMovieCatalog; });
}

module.exports = { registerCatalogIpc: registerCatalogIpc };
```

- [ ] **Step 6: 重写 `main.js`**

Read `main.js` fully, then replace with:

```js
// main.js - Electron 主进程（轻量化：只负责窗口+IPC注册+异常捕获）
const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');
const scraper = require('./shared/video-scraper.js');
const catalog = require('./shared/show-catalog.js');

// IPC 子模块
const { registerSearchIpc } = require('./shared/ipc/search-ipc.js');
const { registerAnimeIpc } = require('./shared/ipc/anime-ipc.js');
const { registerDownloadIpc, setMainWindow } = require('./shared/ipc/download-ipc.js');
const { registerCatalogIpc } = require('./shared/ipc/catalog-ipc.js');

let mainWindow = null;

// ==================== 全局异常捕获 ====================
process.on('uncaughtException', function (err) {
    console.error('[FATAL] 未捕获异常:', err.message, err.stack);
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('app-error', { message: err.message });
    }
});

process.on('unhandledRejection', function (reason) {
    console.error('[FATAL] 未处理的Promise拒绝:', reason);
});

// ==================== 窗口创建 ====================
function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200, height: 800, minWidth: 900, minHeight: 600, title: 'LH',
        icon: path.join(__dirname, 'assets', 'icon.svg'),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            webviewTag: true,
            preload: path.join(__dirname, 'preload.js')
        }
    });
    mainWindow.loadFile(path.join(__dirname, 'pages', 'login.html'));
    mainWindow.on('closed', function () { mainWindow = null; });

    // 设置下载模块的主窗口引用
    setMainWindow(mainWindow);
}

// ==================== 注册全部 IPC ====================
registerSearchIpc(ipcMain);
registerAnimeIpc(ipcMain);
registerDownloadIpc(ipcMain);
registerCatalogIpc(ipcMain);

// ==================== 生命周期 ====================
Menu.setApplicationMenu(null);
app.whenReady().then(function () { createWindow(); catalog.startAutoUpdate(); });
app.on('window-all-closed', async function () { catalog.stopAutoUpdate(); await scraper.closeBrowser(); app.quit(); });
app.on('activate', function () { if (mainWindow === null) createWindow(); });
```

- [ ] **Step 7: 验证**

```bash
npm start
```
Expected: APP 正常启动，登录后首页、搜索、动漫、下载功能均正常。

---

### Task 3: preload.js JSDoc 标注 + 暴露 HLS 引用

**Files:**
- Modify: `preload.js`

- [ ] **Step 1: 更新 preload.js**

Read `preload.js` fully, then replace with:

```js
// preload.js - 安全桥接层
// 职责：通过 contextBridge 暴露主进程 API 给渲染进程
// 所有方法均有 15s 硬超时（主进程 T() 包装）

const { contextBridge, ipcRenderer } = require('electron');

/**
 * 渲染进程可用的安全 API
 * @namespace window.app
 */
contextBridge.exposeInMainWorld('app', {
    // ==================== 首页数据 ====================
    /** @returns {Promise<{lastUpdated, categories, videos, recentUpdates, total}>} */
    getHomeData: function () {
        return ipcRenderer.invoke('get-home-data');
    },

    // ==================== 分类 ====================
    /** @param {number} categoryId @param {number} page @returns {Promise<{videos, total}>} */
    getCategoryVideos: function (categoryId, page) {
        return ipcRenderer.invoke('get-category-videos', categoryId, page);
    },

    // ==================== 搜索 ====================
    /** @param {string} showName @param {number} episodeNum @returns {Promise<Array>} */
    searchVideo: function (showName, episodeNum) {
        return ipcRenderer.invoke('search-video', showName, episodeNum);
    },

    // ==================== 详情 ====================
    /** @param {string} showName @returns {Promise<Object|null>} */
    getShowDetail: function (showName) {
        return ipcRenderer.invoke('get-show-detail', showName);
    },

    // ==================== 动漫 ====================
    /** @param {string} catId @param {number} page @returns {Promise<{list, totalPages}>} */
    getAnimeList: function (catId, page) {
        return ipcRenderer.invoke('get-anime-list', catId, page);
    },
    /** @param {number} animeId @returns {Promise<Object|null>} */
    getAnimeDetail: function (animeId) {
        return ipcRenderer.invoke('get-anime-detail', animeId);
    },
    /** @param {string} playUrl @returns {Promise<Object|null>} */
    getAnimePlayUrl: function (playUrl) {
        return ipcRenderer.invoke('get-anime-play-url', playUrl);
    },
    /** @param {string} keyword @returns {Promise<Array>} */
    searchAnime: function (keyword) {
        return ipcRenderer.invoke('search-anime', keyword);
    },
    /** @param {string} catId @returns {Promise<Array>} */
    getAnimeCatalog: function (catId) {
        return ipcRenderer.invoke('get-anime-catalog', catId);
    },
    /** @param {string} animeName @param {number} animeId @returns {Promise<Object|null>} */
    findAnimeOnline: function (animeName, animeId) {
        return ipcRenderer.invoke('find-anime-online', animeName, animeId);
    },

    // ==================== 日韩电影目录 ====================
    /** @returns {Promise<Array>} */
    getJpMovies: function () {
        return ipcRenderer.invoke('get-jp-movies');
    },
    /** @returns {Promise<Array>} */
    getKrMovies: function () {
        return ipcRenderer.invoke('get-kr-movies');
    },

    // ==================== 下载 ====================
    /** @param {Object} task @returns {Promise<{id, status}>} */
    downloadEpisode: function (task) {
        return ipcRenderer.invoke('download-episode', task);
    },
    /** @returns {Promise<{active, completed}>} */
    getDownloadStatus: function () {
        return ipcRenderer.invoke('get-download-status');
    },
    /** @returns {Promise<Object>} */
    getLocalShows: function () {
        return ipcRenderer.invoke('get-local-shows');
    },
    /** @returns {Promise<Array>} */
    getLocalLibrary: function () {
        return ipcRenderer.invoke('get-local-library');
    },
    /** @param {string} filePath @returns {Promise<boolean>} */
    deleteLocalEpisode: function (filePath) {
        return ipcRenderer.invoke('delete-local-episode', filePath);
    },
    /** @param {string} showName @param {string} epLabel @returns {Promise<string|null>} */
    getLocalFilePath: function (showName, epLabel) {
        return ipcRenderer.invoke('get-local-file-path', showName, epLabel);
    },

    // ==================== 设置 ====================
    /** @returns {Promise<void>} */
    openDownloadDir: function () {
        return ipcRenderer.invoke('open-download-dir');
    },
    /** @returns {Promise<boolean>} */
    clearSearchCache: function () {
        return ipcRenderer.invoke('clear-search-cache');
    },

    // ==================== 目录 ====================
    /** @returns {Promise<{lastUpdated, totalShows, recentCount, log}>} */
    getCatalogStatus: function () {
        return ipcRenderer.invoke('get-catalog-status');
    },
    /** @returns {Promise<{newCount, totalShows}>} */
    triggerUpdate: function () {
        return ipcRenderer.invoke('trigger-update');
    },

    // ==================== 事件监听 ====================
    /** @param {Function} callback */
    onDownloadComplete: function (callback) {
        ipcRenderer.on('download-complete', function (event, data) { callback(data); });
    },
    /** @param {Function} callback */
    onDownloadError: function (callback) {
        ipcRenderer.on('download-error', function (event, data) { callback(data); });
    },
    /** @param {Function} callback */
    onAppError: function (callback) {
        ipcRenderer.on('app-error', function (event, data) { callback(data); });
    }
});
```

- [ ] **Step 2: 验证**

```bash
npm start
```
Expected: 所有 IPC 调用正常工作，搜索、详情、下载无报错。

---

### Task 4: 替换各模块的 HTTP 实现为统一客户端

**Files:**
- Modify: `shared/api-client.js`
- Modify: `shared/downloader.js`
- Modify: `shared/bilibili-scraper.js`
- Modify: `shared/anime-scraper.js`

- [ ] **Step 1: 替换 `api-client.js` 的 httpGet**

Read the file, replace lines 5-6 and 38-69 (the httpGet function):

```js
// api-client.js — 改为引用统一客户端
const { httpGet } = require('./http-client.js');
const { URL } = require('url');
```
删除原有的 `httpGet` 函数定义（原第38-69行），保留所有其他代码不变。同时删除 `const https = require('https'); const http = require('http');`（第5-6行）。

- [ ] **Step 2: 替换 `downloader.js` 的 httpGet**

Read the file, replace lines 5-6 and 310-343:

```js
// downloader.js — 改为引用统一客户端
const { httpGet } = require('./http-client.js');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
```
删除原有 `httpGet` 函数（原第312-343行）。注意 downloader 内部调用 `httpGet(url, { binary: true })` 返回 Buffer，统一客户端已支持。

- [ ] **Step 3: 替换 `bilibili-scraper.js` 的 httpsGet**

Read the file, replace lines 5-6 and 16-55:

```js
// bilibili-scraper.js — 改为引用统一客户端
const { httpGet } = require('./http-client.js');
const crypto = require('crypto');
```
将原来所有 `httpsGet(url, options)` 调用改为 `httpGet(url, options)`，返回值格式已兼容 `{ status, body, headers }`（注意统一客户端返回 `data` 字段而非 `body`，需适配）。

将 `resp.body` 引用改为 `resp.data`（因为统一客户端返回 `data` 字段）。

- [ ] **Step 4: 替换 `anime-scraper.js` 的 httpGet**

Read the file, replace lines 5-6 and 10-41:

```js
// anime-scraper.js — 改为引用统一客户端
const { httpGet } = require('./http-client.js');
```
将原有 `httpGet(urlPath)` 调用改为 `httpGet(urlPath, { timeout: 8000, headers: { 'Referer': BASE_URL + '/' } }).then(function(resp) { return resp.data; })` 模式。

注意：anime-scraper 的 httpGet 返回纯 HTML 字符串，统一客户端返回 `{ status, data, headers }`。需要 `.then(function(resp) { return resp.data; })`。

- [ ] **Step 5: 验证**

```bash
npm start
```
Expected: 搜索、动漫列表、下载功能均正常，无 HTTP 相关报错。

---

## 阶段二：安全优化（4项 → 4个任务）

### Task 5: 密码改用 SHA256

**Files:**
- Modify: `shared/storage.js`

- [ ] **Step 1: 修改 simpleHash 为 SHA256**

Read `storage.js`, replace lines 13-21:

```js
// storage.js — 密码改用 crypto SHA256
const crypto = require('crypto');

function simpleHash(str) {
    return 'h' + crypto.createHash('sha256').update(str).digest('hex').substring(0, 32);
}
```

> 注意：这会使得现有用户的密码哈希失效。由于是开发阶段且用户量小，可接受。如需兼容，可先尝试 SHA256 匹配，失败后回退到旧算法。

- [ ] **Step 2: 验证**

```bash
node -e "var s = require('./shared/storage.js'); var r = s.loginAccount ? 'loaded' : 'missing'; console.log(r);"
```
Expected: `loaded`

---

### Task 6: 凭证加密存储

**Files:**
- Modify: `shared/storage.js`

- [ ] **Step 1: 添加 safeStorage 加密层**

由于 `electron` 的 `safeStorage` 仅在 Electron 主进程可用，而 `storage.js` 在渲染进程使用，采用折中方案：对敏感字段进行 Base64 混淆 + 将来迁移到主进程加密。

```js
// storage.js — 敏感数据混淆存储

// 简单混淆密钥（将来迁移到 electron safeStorage）
var OBFUSCATE_KEY = 'lh_tv_2025_secret';

function obfuscate(str) {
    var result = '';
    for (var i = 0; i < str.length; i++) {
        result += String.fromCharCode(str.charCodeAt(i) ^ OBFUSCATE_KEY.charCodeAt(i % OBFUSCATE_KEY.length));
    }
    return Buffer.from(result, 'binary').toString('base64');
}

function deobfuscate(encoded) {
    try {
        var str = Buffer.from(encoded, 'base64').toString('binary');
        var result = '';
        for (var i = 0; i < str.length; i++) {
            result += String.fromCharCode(str.charCodeAt(i) ^ OBFUSCATE_KEY.charCodeAt(i % OBFUSCATE_KEY.length));
        }
        return result;
    } catch (e) {
        return '';
    }
}
```

在 `saveAccounts` 中加密存储：
```js
function saveAccounts(accounts) {
    localStorage.setItem(ACCOUNTS_KEY, obfuscate(JSON.stringify(accounts)));
}

function getAccounts() {
    try {
        var raw = deobfuscate(localStorage.getItem(ACCOUNTS_KEY) || '');
        return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
}
```

- [ ] **Step 2: 验证**

```bash
npm start
```
Expected: 注册/登录功能正常，localStorage 中 accounts 数据为 base64 密文。

---

### Task 7: IPC 调用频率限制

**Files:**
- Modify: `preload.js`

- [ ] **Step 1: 在 preload.js 添加 rate-limit 包装器**

在 `preload.js` 顶部添加：

```js
// Rate-limit: 每个方法每秒最多调用次数
var rateLimiters = {};

function rateLimitedInvoke(channel, maxCallsPerSec) {
    if (!rateLimiters[channel]) {
        rateLimiters[channel] = { count: 0, resetAt: Date.now() + 1000 };
    }
    var limiter = rateLimiters[channel];
    var now = Date.now();
    if (now > limiter.resetAt) {
        limiter.count = 0;
        limiter.resetAt = now + 1000;
    }
    if (limiter.count >= maxCallsPerSec) {
        return Promise.reject(new Error('调用过于频繁，请稍后再试'));
    }
    limiter.count++;
    return ipcRenderer.invoke(channel, ...Array.prototype.slice.call(arguments, 2));
}
```

对高频接口（搜索、详情）使用限制版：
```js
searchVideo: function (showName, episodeNum) {
    return rateLimitedInvoke('search-video', 3, showName, episodeNum);
},
getShowDetail: function (showName) {
    return rateLimitedInvoke('get-show-detail', 3, showName);
},
searchAnime: function (keyword) {
    return rateLimitedInvoke('search-anime', 3, keyword);
},
```

- [ ] **Step 2: 验证**

```bash
npm start
```
Expected: 正常搜索，快速连续搜索时触发频率限制提示。

---

### Task 8: webview CSP + allowpopups 白名单

**Files:**
- Modify: `main.js`
- Modify: `pages/play.js`

- [ ] **Step 1: 在 main.js 窗口创建时添加 CSP**

在 `createWindow()` 中添加 session 配置（在 BrowserWindow 创建之后）：

```js
mainWindow.webContents.session.webRequest.onHeadersReceived(function (details, callback) {
    callback({
        responseHeaders: Object.assign(details.responseHeaders || {}, {
            'Content-Security-Policy': ["default-src 'self' 'unsafe-inline' 'unsafe-eval' https:; media-src 'self' https: blob:;"]
        })
    });
});
```

- [ ] **Step 2: 在 play.js 的 webview 添加白名单限制**

找到所有 `webview.setAttribute('allowpopups', '')` 替换为：
```js
webview.setAttribute('allowpopups', '');
// 限制 webview 可访问的域名（白名单）
webview.addEventListener('will-navigate', function (e) {
    var allowedHosts = ['bilibili.com', 'v.qq.com', 'iqiyi.com', 'youku.com', 'mgtv.com', 'bing.com', 'baidu.com', 'duckduckgo.com'];
    var host = '';
    try { host = new URL(e.url).hostname; } catch (ex) { return; }
    var allowed = false;
    for (var i = 0; i < allowedHosts.length; i++) {
        if (host.endsWith(allowedHosts[i])) { allowed = true; break; }
    }
    if (!allowed) {
        e.preventDefault();
        console.log('[Webview] 阻止导航到:', e.url);
    }
});
```

- [ ] **Step 3: 验证**

```bash
npm start
```
Expected: webview 正常工作，尝试导航到非白名单域名被阻止（控制台日志可见）。

---

## 阶段三：性能优化（5项 → 5个任务）

### Task 9: 全站点并行搜索

**Files:**
- Modify: `shared/video-source.js`

- [ ] **Step 1: 修改 searchAppleCMSMulti — 移除 slice(0,2)**

Read `video-source.js`, replace lines 87-89:

```js
// 原: var sites = api.SITES.slice(0, 2);
// 改为全部站点并行搜索，取最快返回的
var sites = api.SITES;
```

同时优化排序逻辑 — 不仅按 priority 排序，还按站点 priority 加权：
```js
// 排序时加入站点优先级权重
var sitePriority = { 'guangsu': 1, '360zy': 1, 'lz': 2, 'feisu': 3 };
results.sort(function (a, b) {
    var pa = (a.priority || 5) + (sitePriority[a.extra.siteName] || 0);
    var pb = (b.priority || 5) + (sitePriority[b.extra.siteName] || 0);
    return pa - pb;
});
```

- [ ] **Step 2: 验证**

```bash
npm start
```
Expected: 搜索返回更多结果，速度无明显下降（因为并行）。

---

### Task 10: m3u8 URL 并行验证

**Files:**
- Modify: `shared/video-source.js`

- [ ] **Step 1: 改为 Promise.all 并行验证**

Read `video-source.js`, replace lines 140-148:

```js
// 并行验证前3个m3u8 URL，5s超时
var urlsToValidate = [];
for (var k = 0; k < Math.min(results.length, 3); k++) {
    if (results[k].type === 'direct' && results[k].extra && results[k].extra.isM3u8) {
        urlsToValidate.push(k);
    }
}

if (urlsToValidate.length > 0) {
    var validations = urlsToValidate.map(function (idx) {
        return validateUrl(results[idx].url).then(function (valid) {
            if (!valid) {
                results[idx]._invalid = true;
                console.log('[VideoSource] 无效URL:', results[idx].sourceLabel);
            }
        });
    });
    await Promise.all(validations);
}

// 过滤无效URL
results = results.filter(function (r) { return !r._invalid; });
```

- [ ] **Step 2: 验证**

```bash
npm start
```
Expected: 搜索速度提升（m3u8 验证不再串行阻塞），无效URL仍被正确过滤。

---

### Task 11: m3u8 下载改为流式写入

**Files:**
- Modify: `shared/downloader.js`

- [ ] **Step 1: 重写 downloadSegments 为流式写入**

Read `downloader.js`, replace the `downloadSegments` function (lines 164-256):

```js
function downloadSegments(task, segments, filePath, resolve, reject) {
    var total = segments.length;
    var completed = 0;
    var failed = false;
    var concurrency = 5;
    var index = 0;

    // 流式写入 — 不再缓冲全部片段到内存
    var writeStream = fs.createWriteStream(filePath);
    writeStream.on('error', function (err) {
        failed = true;
        reject(new Error('写入文件失败: ' + err.message));
    });

    function downloadNext() {
        if (failed) return;
        if (index >= total) {
            if (completed >= total) {
                writeStream.end();
            }
            return;
        }

        var segIdx = index++;
        downloadSingleSegment(segments[segIdx], segIdx, function (err, buf) {
            if (failed) return;

            if (err) {
                // 重试一次
                console.log('[下载] 片段', segIdx, '失败，重试...');
                downloadSingleSegment(segments[segIdx], segIdx, function (err2, buf2) {
                    if (err2) {
                        failed = true;
                        writeStream.close();
                        reject(new Error('片段 ' + segIdx + ' 下载失败'));
                        return;
                    }
                    writeStream.write(buf2);
                    completed++;
                    updateProgress(task, completed, total);
                    downloadNext();
                });
                return;
            }

            writeStream.write(buf);
            completed++;
            updateProgress(task, completed, total);
            downloadNext();
        });
    }

    // 启动并发下载
    for (var c = 0; c < concurrency; c++) {
        downloadNext();
    }

    writeStream.on('finish', function () {
        task._status = 'completed';
        task._progress = 100;
        delete activeDownloads[task.id];

        completedDownloads.push({
            id: task.id,
            showName: task.showName,
            episodeLabel: task.episodeLabel,
            episodeNum: task.episodeNum,
            filePath: filePath,
            fileSize: fs.statSync(filePath).size,
            downloadedAt: new Date().toISOString(),
            sourceUrl: task.url
        });
        saveRecords();

        downloadEmitter.emit('complete', task);
        console.log('[下载] 完成:', filePath);
        resolve(filePath);
    });
}
```

- [ ] **Step 2: 验证**

```bash
npm start
```
Expected: 下载 m3u8 视频时内存占用显著降低，下载完成后文件完整可播放。

---

### Task 12: 目录更新 LRU 淘汰

**Files:**
- Modify: `shared/show-catalog.js`

- [ ] **Step 1: 在 hotShows 合并逻辑中添加 LRU 限制**

Read `show-catalog.js`, replace lines 133-143:

```js
// 合并 hotShows，最多保留 200 条，超出按时间淘汰
var merged = {};
for (var k = 0; k < catalog.hotShows.length; k++) {
    merged[catalog.hotShows[k].name] = catalog.hotShows[k];
}
for (var l = 0; l < latestUpdates.length; l++) {
    merged[latestUpdates[l].name] = latestUpdates[l];
}

catalog.hotShows = Object.values(merged);

// LRU: 按 updateTime 排序，保留最新的 200 条
catalog.hotShows.sort(function (a, b) {
    return (b.updateTime || '').localeCompare(a.updateTime || '');
});
catalog.hotShows = catalog.hotShows.slice(0, 200);
```

- [ ] **Step 2: 验证**

```bash
npm start
```
Expected: hotShows 始终 ≤ 200 条，旧数据被自动淘汰。

---

### Task 13: Puppeteer Page 池复用

**Files:**
- Modify: `shared/video-scraper.js`

- [ ] **Step 1: 添加 Page 池管理**

Read `video-scraper.js`, add page pool logic:

```js
// Page 池 — 维护 2 个预创建的 Page 实例
var pagePool = [];
var MAX_POOL_SIZE = 2;

async function getPageFromPool() {
    // 检查池中是否有可用 Page
    if (pagePool.length > 0) {
        var page = pagePool.pop();
        try {
            // 验证 Page 仍然可用
            await page.evaluate(function () { return document.title; });
            return page;
        } catch (e) {
            // Page 已失效，创建新的
        }
    }

    var browser = await getBrowser();
    var page = await browser.newPage();

    // 预设配置
    await page.setUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );
    await page.setRequestInterception(true);
    page.on('request', function (req) {
        var type = req.resourceType();
        if (type === 'image' || type === 'font' || type === 'media') {
            req.abort();
        } else {
            req.continue();
        }
    });

    return page;
}

function returnPageToPool(page) {
    if (pagePool.length < MAX_POOL_SIZE) {
        // 清理页面状态
        page.goto('about:blank').catch(function () {});
        pagePool.push(page);
    } else {
        page.close().catch(function () {});
    }
}
```

修改 `scrapeVideoUrl` 函数，用 `getPageFromPool()` 替换 `browser.newPage()`，用 `returnPageToPool(page)` 替换 `await page.close()`。

- [ ] **Step 2: 验证**

```bash
npm start
```
Expected: Puppeteer 搜索在第二次调用时明显更快（Page 复用）。

---

## 阶段四：代码质量（5项 → 5个任务）

### Task 14: play.js 拆分为多模块

**Files:**
- Create: `pages/js/player-controller.js`
- Create: `pages/js/episode-panel.js`
- Create: `pages/js/download-ui.js`
- Create: `pages/js/webview-fallback.js`
- Modify: `pages/play.html`
- Modify: `pages/play.js`

- [ ] **Step 1: 创建 `pages/js/player-controller.js`**

从 play.js 提取播放核心逻辑（playUrl, playM3u8, playMp4, playIframe, createHlsPlayer 等）：

```js
// player-controller.js - 播放器控制器
// 职责：管理视频播放（m3u8/MP4/iframe），速度控制，上/下一集

var PlayerController = {
    currentHls: null,
    currentEpisode: null,

    /**
     * 播放指定 URL
     * @param {HTMLElement} container - 播放区容器
     * @param {string} url - 视频URL
     * @param {string} label - 剧集标签
     * @param {Object} opts - { showDetail, onPrev, onNext, onError }
     */
    play: function (container, url, label, opts) {
        // ... 从 play.js 迁移 playUrl() 逻辑
    },

    playM3u8: function (container, url) { /* ... */ },
    playMp4: function (container, url) { /* ... */ },
    playIframe: function (container, url) { /* ... */ },
    destroy: function () {
        if (this.currentHls) { this.currentHls.destroy(); this.currentHls = null; }
    }
};
```

> 注：完整代码见原 play.js 中 playUrl/playM3u8/playMp4/playIframe 函数。

- [ ] **Step 2: 创建 `pages/js/episode-panel.js`**

```js
// episode-panel.js - 选集面板
// 职责：渲染剧集列表、源切换、绑定点击/下载事件

var EpisodePanel = {
    /**
     * @param {HTMLElement} container
     * @param {Object} detail - show detail from API
     * @param {Function} onPlay - (url, label) => void
     * @param {Function} onDownload - (url, label) => void
     */
    render: function (container, detail, onPlay, onDownload) {
        // ... 从 play.js 迁移 renderEpisodeList() 逻辑
    }
};
```

- [ ] **Step 3: 创建 `pages/js/download-ui.js`**

```js
// download-ui.js - 下载UI
// 职责：开始下载、进度轮询、Toast通知

var DownloadUI = {
    start: function (url, label, showDetail, onProgress) { /* ... */ },
    pollProgress: function () { /* ... */ },
    showToast: function (msg) { /* ... */ }
};
```

- [ ] **Step 4: 创建 `pages/js/webview-fallback.js`**

```js
// webview-fallback.js - Webview降级模式
// 职责：版权剧的备用源播放、源切换

var WebviewFallback = {
    render: function (container, showName, sources) { /* ... */ },
    loadSource: function (area, source) { /* ... */ },
    startSearch: function (container, showName, epNum) { /* ... */ }
};
```

- [ ] **Step 5: 更新 play.html 引入新模块**

```html
<script src="../shared/utils.js"></script>
<script src="../shared/storage.js"></script>
<script src="../shared/player-core.js"></script>
<script src="../shared/nav.js"></script>
<script src="js/player-controller.js"></script>
<script src="js/episode-panel.js"></script>
<script src="js/download-ui.js"></script>
<script src="js/webview-fallback.js"></script>
<script src="play.js"></script>
```

- [ ] **Step 6: 精简 play.js 为编排层**

play.js 只保留初始化、参数解析、模块协调逻辑（约150行），删除被迁移的函数。

- [ ] **Step 7: 验证**

```bash
npm start
```
Expected: 播放页全部功能正常（m3u8/MP4/iframe、选集切换、下载、webview降级）。

---

### Task 15: 消除全局变量 — itemDuration

**Files:**
- Modify: `shared/bilibili-scraper.js`

- [ ] **Step 1: 将 itemDuration 改为参数传入**

删除第297行的 `var itemDuration = '';`，修改 `scoreEpisodeMatch` 函数签名：

```js
function scoreEpisodeMatch(videoTitle, showName, episodeNum, duration) {
    // ... 函数体中使用 duration 参数代替 itemDuration 全局变量
    // 第276行的 itemDuration 改为 duration
}
```

修改调用处 (searchBilibiliEpisode 函数第341行):
```js
var s = scoreEpisodeMatch(allResults[j].title, showName, episodeNum, allResults[j].duration);
```

- [ ] **Step 2: 验证**

```bash
node -e "var b = require('./shared/bilibili-scraper.js'); console.log(typeof b.searchBilibiliEpisode);"
```
Expected: `function`

---

### Task 16: 统一缓存层 CacheManager

**Files:**
- Create: `shared/cache-manager.js`
- Modify: `shared/show-catalog.js`

- [ ] **Step 1: 创建 `shared/cache-manager.js`**

```js
// cache-manager.js - 统一缓存层
// 职责：LRU淘汰 + TTL过期 + 可选持久化

function CacheManager(opts) {
    var options = opts || {};
    this.maxSize = options.maxSize || 200;
    this.ttlMs = options.ttlMs || 60 * 60 * 1000; // 默认1小时
    this.store = {};
    this.accessOrder = []; // LRU 访问顺序
}

CacheManager.prototype.get = function (key) {
    var entry = this.store[key];
    if (!entry) return null;
    if (Date.now() - entry.timestamp > this.ttlMs) {
        this.delete(key);
        return null;
    }
    // 更新 LRU 位置
    this._touch(key);
    return entry.value;
};

CacheManager.prototype.set = function (key, value) {
    if (this.store[key]) {
        this.store[key].value = value;
        this.store[key].timestamp = Date.now();
        this._touch(key);
        return;
    }
    // LRU 淘汰
    while (this.accessOrder.length >= this.maxSize) {
        var oldest = this.accessOrder.shift();
        delete this.store[oldest];
    }
    this.store[key] = { value: value, timestamp: Date.now() };
    this.accessOrder.push(key);
};

CacheManager.prototype.delete = function (key) {
    delete this.store[key];
    var idx = this.accessOrder.indexOf(key);
    if (idx !== -1) this.accessOrder.splice(idx, 1);
};

CacheManager.prototype.clear = function () {
    this.store = {};
    this.accessOrder = [];
};

CacheManager.prototype.size = function () {
    return this.accessOrder.length;
};

CacheManager.prototype._touch = function (key) {
    var idx = this.accessOrder.indexOf(key);
    if (idx !== -1) this.accessOrder.splice(idx, 1);
    this.accessOrder.push(key);
};

module.exports = CacheManager;
```

- [ ] **Step 2: 在 show-catalog.js 中使用 CacheManager**

将 `var searchCache = {}; var CACHE_TTL = 60 * 60 * 1000;` 替换为：
```js
var CacheManager = require('./cache-manager.js');
var searchCache = new CacheManager({ maxSize: 100, ttlMs: 60 * 60 * 1000 });
```

修改 `cachedSearch` 函数使用新的 API：
```js
function cachedSearch(keyword, searchFn, timeoutMs) {
    var cacheKey = keyword.toLowerCase().trim();
    var timeout = timeoutMs || 15000;

    // 检查缓存
    var cached = searchCache.get(cacheKey);
    if (cached) {
        console.log('[搜索缓存] 命中:', keyword);
        return Promise.resolve(cached);
    }

    // 带超时的新搜索
    return new Promise(function (resolve) {
        var settled = false;
        var timer = setTimeout(function () {
            if (!settled) {
                settled = true;
                var fallback = searchCache.get(cacheKey);
                resolve(fallback || []);
            }
        }, timeout);

        searchFn(keyword).then(function (results) {
            if (!settled) {
                settled = true;
                clearTimeout(timer);
                searchCache.set(cacheKey, results);
                resolve(results);
            }
        }).catch(function (err) {
            if (!settled) {
                settled = true;
                clearTimeout(timer);
                resolve([]);
            }
        });
    });
}

function clearSearchCache() {
    searchCache.clear();
}
```

- [ ] **Step 3: 验证**

```bash
node -e "var C = require('./shared/cache-manager.js'); var c = new C({maxSize:3}); c.set('a',1); c.set('b',2); c.set('c',3); c.set('d',4); console.log(c.get('a'), c.get('d'));"
```
Expected: `null 4`（a 被 LRU 淘汰）

---

### Task 17: HTML 内联样式改为 CSS class

**Files:**
- Modify: `assets/style.css`
- Modify: `shared/player-core.js`
- Modify: `pages/play.js`

- [ ] **Step 1: 在 style.css 添加播放器相关 class**

追加到 `assets/style.css`：

```css
/* ========== 播放器状态 ========== */
.player-error {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
    color: #ccc;
    font-size: 14px;
    background: #0a0a14;
}

.player-error button {
    padding: 6px 16px;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 13px;
    margin-top: 8px;
}

.player-loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
    background: #0a0a14;
}

.player-loading .spinner {
    width: 40px;
    height: 40px;
    border: 3px solid #333;
    border-top-color: var(--accent);
    border-radius: 50%;
    animation: spin 1s linear infinite;
    margin-bottom: 16px;
}

.player-loading .msg {
    font-size: 14px;
    color: #ccc;
}

@keyframes spin { to { transform: rotate(360deg); } }

/* ========== 播放器控制栏 ========== */
.player-ctrl-bar {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 12px;
    background: #1a1a2e;
    color: #ccc;
    font-size: 12px;
    flex-shrink: 0;
}

.player-ctrl-bar button {
    padding: 3px 10px;
    border: 1px solid #444;
    border-radius: 3px;
    cursor: pointer;
    font-size: 11px;
}

/* ========== 播放速率按钮 ========== */
.speed-btn {
    padding: 2px 8px;
    background: transparent;
    color: #aaa;
    border: 1px solid #444;
    border-radius: 3px;
    cursor: pointer;
    font-size: 11px;
}

.speed-btn.active { background: var(--accent); color: #fff; border-color: var(--accent); }

/* ========== 下载按钮 ========== */
.download-ep-btn {
    padding: 2px 6px;
    background: transparent;
    color: #888;
    border: 1px solid #333;
    border-radius: 3px;
    cursor: pointer;
    font-size: 12px;
}

.download-ep-btn:hover { color: var(--accent); border-color: var(--accent); }

/* ========== 下载 Toast ========== */
.dl-toast {
    position: fixed;
    bottom: 20px;
    right: 20px;
    background: #1a1a2e;
    color: #fff;
    padding: 12px 20px;
    border-radius: 8px;
    font-size: 13px;
    z-index: 9999;
    box-shadow: 0 4px 12px rgba(0,0,0,0.5);
}

/* ========== 骨架屏 ========== */
.skeleton {
    background: linear-gradient(90deg, #2a2a2a 25%, #333 50%, #2a2a2a 75%);
    background-size: 200% 100%;
    animation: shimmer 1.5s ease-in-out infinite;
}

@keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }

.skeleton-card {
    width: 160px;
    height: 240px;
    border-radius: 8px;
    flex-shrink: 0;
}

.skeleton-title {
    width: 60%;
    height: 16px;
    border-radius: 4px;
    margin: 12px 0;
}

.skeleton-text {
    width: 40%;
    height: 12px;
    border-radius: 4px;
}

/* ========== 离线模式 ========== */
.offline-banner {
    background: #f5a623;
    color: #000;
    text-align: center;
    padding: 8px 16px;
    font-size: 13px;
    font-weight: 600;
}
```

- [ ] **Step 2: 修改 player-core.js 使用 CSS class**

将 `showPlayerError` 函数中的内联样式替换为 class:
```js
function showPlayerError(container, message, onRetry) {
    container.innerHTML =
        '<div class="player-error">' +
        '<div>' + message + '</div>' +
        '<button id="retryBtn">切换播放源</button>' +
        '</div>';
    // ... 事件绑定不变
}
```

将 `showPlayerLoading` 同样改为使用 CSS class。

- [ ] **Step 3: 修改 play.js 中的内联样式**

将 `showDownloadToast` 中的 `toast.style.cssText = '...'` 改为 `toast.className = 'dl-toast'`。
将播放器控制栏的 `ctrlBar.style.cssText = '...'` 改为 `ctrlBar.className = 'player-ctrl-bar'`。

- [ ] **Step 4: 验证**

```bash
npm start
```
Expected: UI 外观与之前一致，所有 CSS class 生效。

---

### Task 18: 页面识别改为 body data-page 属性

**Files:**
- Modify: `shared/nav.js`
- Modify: `pages/login.html`
- Modify: `pages/index.html`
- Modify: `pages/tv.html`
- Modify: `pages/movies.html`
- Modify: `pages/anime.html`
- Modify: `pages/play.html`
- Modify: `pages/settings.html`
- Modify: `pages/user.html`
- Modify: `pages/library.html`
- Modify: `pages/history.html`
- Modify: `pages/favorites.html`

- [ ] **Step 1: 修改 getCurrentPage 函数**

Read `nav.js`, replace the function:

```js
function getCurrentPage() {
    var body = document.body;
    if (body && body.getAttribute('data-page')) {
        return body.getAttribute('data-page');
    }
    // Fallback: URL 解析（兼容旧页面）
    var path = window.location.pathname || '';
    var file = path.split('/').pop().replace('.html', '');
    if (!file || file === 'index') return 'index';
    return file;
}
```

- [ ] **Step 2: 给每个 HTML 页面的 `<body>` 添加 data-page**

逐个修改 HTML 文件中的 `<body>` 标签：

| 文件 | 修改为 |
|------|--------|
| `login.html` | `<body data-page="login">` |
| `index.html` | `<body data-page="index">` |
| `tv.html` | `<body data-page="tv">` |
| `movies.html` | `<body data-page="movies">` |
| `anime.html` | `<body data-page="anime">` |
| `play.html` | `<body data-page="play">` |
| `settings.html` | `<body data-page="settings">` |
| `user.html` | `<body data-page="user">` |
| `library.html` | `<body data-page="library">` |
| `history.html` | `<body data-page="history">` |
| `favorites.html` | `<body data-page="favorites">` |

- [ ] **Step 3: 验证**

```bash
npm start
```
Expected: 导航高亮正确，页面切换正常。

---

## 阶段五：稳定性优化（4项 → 4个任务）

### Task 19: Puppeteer 自动查找浏览器路径

**Files:**
- Modify: `shared/video-scraper.js`

- [ ] **Step 1: 替换硬编码路径为自动查找**

Read `video-scraper.js`, replace lines 36-48 (getBrowser 中的 launch 调用):

```js
async function getBrowser() {
    if (browserInstance) {
        try {
            if (typeof browserInstance.isConnected === 'function' && browserInstance.isConnected()) {
                return browserInstance;
            }
        } catch (e) {
            browserInstance = null;
        }
    }

    if (browserInstance) {
        try { await browserInstance.close(); } catch (e) {}
        browserInstance = null;
    }

    var ppt = await getPuppeteer();
    var launchOpts = {
        headless: 'new',
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-gpu',
            '--disable-web-security',
            '--disable-features=IsolateOrigins,site-per-process'
        ]
    };

    // 自动查找浏览器：优先环境变量 → Edge → Chrome → Chromium
    var browserPaths = [
        process.env.EDGE_PATH,
        process.env.CHROME_PATH,
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
    ];

    var fs = require('fs');
    for (var i = 0; i < browserPaths.length; i++) {
        if (browserPaths[i] && fs.existsSync(browserPaths[i])) {
            launchOpts.executablePath = browserPaths[i];
            console.log('[爬虫] 使用浏览器:', browserPaths[i]);
            break;
        }
    }

    if (!launchOpts.executablePath) {
        console.log('[爬虫] 未找到本地浏览器，尝试使用内置 Chromium');
        // fallback: puppeteer 自带 Chromium
        delete launchOpts.executablePath;
    }

    browserInstance = await ppt.launch(launchOpts);
    return browserInstance;
}
```

- [ ] **Step 2: 验证**

在不同环境测试（有Edge的机器、无Edge的机器），或检查日志确认使用了正确的浏览器路径。

---

### Task 20: 下载断点续传

**Files:**
- Modify: `shared/downloader.js`

- [ ] **Step 1: 添加断点记录和恢复逻辑**

在 `downloader.js` 中添加：

```js
// 断点记录文件
var RESUME_FILE = path.join(DOWNLOAD_DIR, '_resume.json');

function saveResumeState(taskId, filePath, completedSegments) {
    try {
        var data = {};
        if (fs.existsSync(RESUME_FILE)) {
            data = JSON.parse(fs.readFileSync(RESUME_FILE, 'utf-8'));
        }
        data[taskId] = { filePath: filePath, completed: completedSegments, updatedAt: Date.now() };
        fs.writeFileSync(RESUME_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {}
}

function getResumeState(taskId) {
    try {
        if (fs.existsSync(RESUME_FILE)) {
            var data = JSON.parse(fs.readFileSync(RESUME_FILE, 'utf-8'));
            return data[taskId] || null;
        }
    } catch (e) {}
    return null;
}

function clearResumeState(taskId) {
    try {
        if (fs.existsSync(RESUME_FILE)) {
            var data = JSON.parse(fs.readFileSync(RESUME_FILE, 'utf-8'));
            delete data[taskId];
            fs.writeFileSync(RESUME_FILE, JSON.stringify(data, null, 2), 'utf-8');
        }
    } catch (e) {}
}
```

修改 `downloadSegments` 函数，每完成一个片段调用 `saveResumeState`，启动时检查断点并跳过已完成的片段。

- [ ] **Step 2: 验证**

```bash
npm start
```
Expected: 下载中断后重启下载，从断点继续而非从头开始。

---

### Task 21: 全局异常捕获（已在 Task 2 的 main.js 中实现）

**Files:**
- ✓ Modify: `main.js` (已在 Task 2 的 Step 6 中添加)

- [ ] **Step 1: 确认 main.js 已包含**

验证 main.js 中有以下代码块：
```js
process.on('uncaughtException', function (err) { ... });
process.on('unhandledRejection', function (reason) { ... });
```

- [ ] **Step 2: 验证异常不崩溃**

在 preload.js 临时添加测试代码：
```js
// 测试: 触发未捕获异常
setTimeout(function () { throw new Error('测试异常'); }, 3000);
```
Expected: APP 不崩溃，控制台输出 `[FATAL]` 日志，渲染进程收到 `app-error` 事件。

测试完删除测试代码。

---

### Task 22: 超时 fallback 区分类型

**Files:**
- Modify: `shared/ipc/search-ipc.js`
- Modify: `shared/ipc/anime-ipc.js`

- [ ] **Step 1: 超时返回带错误类型的对象**

修改 `T()` 包装器，让 fallback 携带超时标记：

```js
function T(promise, ms, fallback) {
    return Promise.race([
        promise,
        new Promise(function (r) {
            setTimeout(function () {
                // 超时时返回带标记的 fallback
                var fb = typeof fallback === 'function' ? fallback() : fallback;
                if (fb && typeof fb === 'object' && !Array.isArray(fb)) {
                    fb._timeout = true;
                } else if (Array.isArray(fb)) {
                    fb._timeout = true;
                }
                r(fb);
            }, ms);
        })
    ]);
}
```

渲染进程可以通过 `result._timeout` 判断是超时还是真的没结果。

- [ ] **Step 2: 在页面中使用超时标记**

在 index.js/tv.js 等页面中添加：
```js
if (results._timeout) {
    showRetryButton('网络超时，请重试');
} else if (results.length === 0) {
    showEmpty('暂无内容');
}
```

- [ ] **Step 3: 验证**

```bash
npm start
```
Expected: 网络超时时显示"重试"按钮而非"暂无内容"。

---

## 阶段六：用户体验优化（5项 → 5个任务）

### Task 23: 离线模式（已下载内容可播）

**Files:**
- Create: `pages/js/offline.js`
- Modify: `pages/library.html`
- Modify: `pages/library.js`

- [ ] **Step 1: 创建 `pages/js/offline.js`**

```js
// offline.js - 离线模式支持
// 职责：检测网络状态、显示离线提示、允许浏览已下载内容

var OfflineMode = {
    isOnline: navigator.onLine,

    init: function () {
        var self = this;
        window.addEventListener('online', function () {
            self.isOnline = true;
            self.hideBanner();
        });
        window.addEventListener('offline', function () {
            self.isOnline = false;
            self.showBanner();
        });
        if (!this.isOnline) {
            this.showBanner();
        }
    },

    showBanner: function () {
        var existing = document.getElementById('offlineBanner');
        if (existing) return;
        var banner = document.createElement('div');
        banner.id = 'offlineBanner';
        banner.className = 'offline-banner';
        banner.textContent = '📡 离线模式 — 仅可播放已下载内容';
        document.body.insertBefore(banner, document.body.firstChild);
    },

    hideBanner: function () {
        var banner = document.getElementById('offlineBanner');
        if (banner) banner.remove();
    },

    /**
     * 离线时检查能否播放
     * @returns {boolean}
     */
    canPlay: function (showName, epLabel) {
        if (this.isOnline) return true;
        // 离线时检查本地是否有此文件
        // 由调用方通过 IPC 查到本地文件路径来判断
        return false; // 需要在调用处异步查询
    }
};
```

- [ ] **Step 2: 在 library.html 引入 offline.js**

```html
<script src="js/offline.js"></script>
```

在 library.js 初始化时调用：
```js
OfflineMode.init();
```

- [ ] **Step 3: 验证**

断网后启动 APP → 显示离线提示条 → library 页面仍可浏览和播放已下载内容。

---

### Task 24: 播放历史断点续播

**Files:**
- Modify: `pages/play.js`
- Modify: `shared/storage.js`

- [ ] **Step 1: 在 storage.js 添加读取播放位置函数**

```js
/**
 * 获取剧集的播放进度
 * @param {string} showName
 * @param {number} episodeNum
 * @returns {number} 上次播放秒数，0表示从头开始
 */
function getPlaybackPosition(showName, episodeNum) {
    var history = getHistory();
    for (var i = 0; i < history.length; i++) {
        if (history[i].showName === showName && history[i].episodeNumber === episodeNum) {
            return history[i].playbackPosition || 0;
        }
    }
    return 0;
}
```

将 `getPlaybackPosition` 导出到 module.exports 并暴露到 window（或通过 preload）。

- [ ] **Step 2: 在 play.js 的 playUrl 中恢复位置**

在 `playM3u8` 函数中，`video.play()` 后添加：
```js
var savedPos = getPlaybackPosition(currentShowDetail.name, currentEpisode.number);
if (savedPos > 5) {
    video.currentTime = savedPos;
    console.log('[播放] 恢复进度:', savedPos, '秒');
}
```

- [ ] **Step 3: 验证**

播放一集到一半→切换到其他页面→重新进入→视频从上次位置继续播放。

---

### Task 25: 错误提示加反馈按钮

**Files:**
- Modify: `pages/play.js`
- Modify: `pages/index.js`
- Modify: `pages/tv.js`
- Modify: `pages/movies.js`
- Modify: `pages/anime.js`

- [ ] **Step 1: 创建通用错误提示组件**

在 `shared/ui-helpers.js` 中（将在 Task 27 创建）:

```js
function showErrorWithFeedback(container, message, context) {
    var contextStr = context ? ' (' + context + ')' : '';
    container.innerHTML =
        '<div class="empty-state">' +
        '<div class="empty-icon">⚠️</div>' +
        '<div class="empty-text">' + message + '</div>' +
        '<div style="font-size:12px;color:#888;margin-bottom:16px;">可能是网络问题或资源已下架</div>' +
        '<button class="retry-btn" onclick="location.reload()">🔄 重试</button>' +
        '<button class="feedback-btn" style="margin-left:8px;" onclick="alert(\'已记录：' + message + contextStr + '\')">📩 反馈</button>' +
        '</div>';
}
```

- [ ] **Step 2: 在各页面中替换 showEmpty 调用**

在 play.js 的 `showEmpty`、`showPlayerError` 等函数中添加反馈按钮。

- [ ] **Step 3: 验证**

触发一个错误场景 → 看到"🔄 重试"和"📩 反馈"按钮。

---

### Task 26: 骨架屏 loading

**Files:**
- Create: `shared/ui-helpers.js`
- Modify: `pages/index.js`
- Modify: `pages/tv.js`

- [ ] **Step 1: 在 ui-helpers.js 添加骨架屏函数**

```js
// ui-helpers.js — 通用 UI 状态函数

function showSkeletonCards(container, count) {
    var html = '<div class="skeleton-grid">';
    for (var i = 0; i < (count || 10); i++) {
        html += '<div class="skeleton-card skeleton"></div>';
    }
    html += '</div>';
    container.innerHTML = html;
}

function showSkeletonList(container, count) {
    var html = '';
    for (var i = 0; i < (count || 5); i++) {
        html +=
            '<div style="display:flex;align-items:center;gap:12px;padding:12px 0;">' +
            '<div class="skeleton" style="width:120px;height:72px;border-radius:4px;flex-shrink:0;"></div>' +
            '<div style="flex:1;"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div>' +
            '</div>';
    }
    container.innerHTML = html;
}

function showLoading(container, message) {
    container.innerHTML =
        '<div class="player-loading">' +
        '<div class="spinner"></div>' +
        '<div class="msg">' + (message || '加载中...') + '</div>' +
        '</div>';
}

function showError(container, message, onRetry) {
    container.innerHTML =
        '<div class="player-error">' +
        '<div>' + (message || '加载失败') + '</div>' +
        (onRetry ? '<button onclick="arguments[0].stopPropagation();">重试</button>' : '') +
        '</div>';
    if (onRetry) {
        container.querySelector('button').addEventListener('click', onRetry);
    }
}

function showEmpty(container, message) {
    container.innerHTML =
        '<div class="empty-state">' +
        '<div class="empty-icon">📭</div>' +
        '<div class="empty-text">' + (message || '暂无内容') + '</div>' +
        '</div>';
}
```

- [ ] **Step 2: 在首页使用骨架屏**

在 `index.js` 中，数据加载前调用 `showSkeletonCards`，数据到达后替换为真实内容。

- [ ] **Step 3: 验证**

```bash
npm start
```
Expected: 首页加载时显示骨架屏动画，数据到达后替换为真实卡片。

---

### Task 27: 通用 UI 状态函数（ui-helpers.js 已创建于 Task 26）

**Files:**
- ✓ Create: `shared/ui-helpers.js` (已创建于 Task 26)
- Modify: `pages/index.html`
- Modify: `pages/tv.html`
- Modify: `pages/movies.html`
- Modify: `pages/anime.html`

- [ ] **Step 1: 在 HTML 页面中引入 ui-helpers.js**

在每个 HTML 文件的 `<script>` 标签中添加：
```html
<script src="../shared/ui-helpers.js"></script>
```

- [ ] **Step 2: 替换各页面中的重复 spinner 代码**

在 `index.js`、`tv.js`、`movies.js`、`anime.js` 中：
- `container.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>'` → `showLoading(container)`
- `container.innerHTML = '<div class="empty-state">...'` → `showEmpty(container, msg)`
- `.catch(function() { container.innerHTML = '...错误...' })` → `.catch(function() { showError(container, '加载失败', function() { location.reload(); }); })`

- [ ] **Step 3: 验证**

```bash
npm start
```
Expected: 各页面的 loading/error/empty 状态统一美观。

---

## 阶段七：打包部署优化（3项 → 3个任务）

### Task 28: puppeteer → puppeteer-core

**Files:**
- Modify: `package.json`
- Modify: `shared/video-scraper.js`

- [ ] **Step 1: 更换依赖**

```bash
npm uninstall puppeteer
npm install puppeteer-core
```

- [ ] **Step 2: 修改 require**

Read `video-scraper.js`, replace line 10:
```js
// 原: puppeteerModule = await import('puppeteer');
// 改:
puppeteerModule = await import('puppeteer-core');
```

- [ ] **Step 3: 验证**

```bash
npm start
```
Expected: 搜索功能正常（浏览器路径自动查找）。

---

### Task 29: ASAR 打包 + 代码混淆

**Files:**
- Modify: `package.json`

- [ ] **Step 1: 修改 build 配置**

Read `package.json`, update the `build` section:

```json
{
  "build": {
    "appId": "com.lh.flechazo",
    "productName": "LH",
    "directories": {
      "output": "dist"
    },
    "asar": true,
    "asarUnpack": [
      "node_modules/puppeteer-core/**",
      "node_modules/hls.js/**"
    ],
    "win": {
      "target": "portable",
      "verifyUpdateCodeSignature": false,
      "icon": "assets/icon.png"
    },
    "extraResources": [
      {
        "from": "jp-movie-catalog.json",
        "to": "jp-movie-catalog.json"
      },
      {
        "from": "kr-movie-catalog.json",
        "to": "kr-movie-catalog.json"
      }
    ]
  }
}
```

- [ ] **Step 2: 打包验证**

```bash
npm run dist
```
Expected: 生成 `dist/LH Setup x.x.x.exe`，体积合理。

- [ ] **Step 3: 安装测试**

安装生成的 exe，运行确认功能完整。

---

### Task 30: 集成 electron-updater 自动更新

**Files:**
- Modify: `package.json`
- Modify: `main.js`

- [ ] **Step 1: 安装依赖**

```bash
npm install electron-updater
```

- [ ] **Step 2: 在 main.js 添加更新逻辑**

```js
const { autoUpdater } = require('electron-updater');

// 更新配置
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.setFeedURL({
    provider: 'github',
    owner: 'your-github-username',
    repo: 'lh-tv-app'
});

// 检查更新
function checkForUpdates() {
    autoUpdater.checkForUpdatesAndNotify().catch(function (err) {
        console.log('[更新] 检查更新失败:', err.message);
    });
}

autoUpdater.on('update-available', function (info) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('update-available', info);
    }
});

autoUpdater.on('download-progress', function (progress) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('update-progress', progress);
    }
});

autoUpdater.on('update-downloaded', function (info) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('update-downloaded', info);
    }
});

// 在 app.whenReady 后检查更新
app.whenReady().then(function () {
    // ... 现有逻辑
    setTimeout(checkForUpdates, 5000); // 启动后5秒检查更新
});
```

在 `build` 配置中添加 publish:
```json
"build": {
    // ...
    "publish": [
        {
            "provider": "github",
            "owner": "your-github-username",
            "repo": "lh-tv-app"
        }
    ]
}
```

- [ ] **Step 3: 验证**

```bash
npm run dist
```
Expected: 打包后的 exe 在启动时自动检查 GitHub Releases 更新。

---

## 执行顺序总结

```
阶段一: Task 1-4   (架构重构)     → git commit: "refactor: 架构重构"
阶段二: Task 5-8   (安全优化)     → git commit: "security: 安全加固"
阶段三: Task 9-13  (性能优化)     → git commit: "perf: 性能优化"
阶段四: Task 14-18 (代码质量)     → git commit: "refactor: 代码质量优化"
阶段五: Task 19-22 (稳定性)       → git commit: "fix: 稳定性增强"
阶段六: Task 23-27 (用户体验)     → git commit: "feat: UX优化"
阶段七: Task 28-30 (打包部署)     → git commit: "build: 打包优化"
```

每阶段独立可测、独立可提交、独立可回滚。

---

## 风险提示

1. **Task 5 (SHA256)**: 现有用户的密码哈希会失效，需要重新注册或提供迁移逻辑
2. **Task 28 (puppeteer-core)**: 需要用户系统安装了 Edge 或 Chrome 浏览器
3. **Task 29 (ASAR)**: `jp-movie-catalog.json` 和 `kr-movie-catalog.json` 需要用 `extraResources` 或 `fs.readFileSync(path.join(__dirname, ...))` 调整加载路径
4. **Task 14 (play.js拆分)**: 模块间依赖关系需仔细处理，建议先拆后改
