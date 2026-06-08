// main.js - Electron 主进程（轻量化：窗口+IPC注册+全局异常）
const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');
const scraper = require('./shared/video-scraper.js');
const catalog = require('./shared/show-catalog.js');
const posterFetcher = require('./shared/poster-fetcher.js');

// IPC 子模块
const config = require('./shared/config.js');
const secrets = require('./shared/secrets.js');
const log = require('./shared/logger.js').createLogger('Main');
const { registerSearchIpc } = require('./shared/ipc/search-ipc.js');
const { registerAnimeIpc } = require('./shared/ipc/anime-ipc.js');
const { registerDownloadIpc, setMainWindow } = require('./shared/ipc/download-ipc.js');
const { registerCatalogIpc } = require('./shared/ipc/catalog-ipc.js');
const { registerPosterIpc } = require('./shared/ipc/poster-ipc.js');

let mainWindow = null;

// ==================== 全局异常捕获 ====================
process.on('uncaughtException', function (err) {
    log.error('未捕获异常', err.message);
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('app-error', { message: err.message });
    }
    // 未捕获异常后进程处於不确定状态，记录并优雅退出
    console.error('[FATAL] 未捕获异常，进程即将退出:', err.stack || err.message);
    setTimeout(function () { process.exit(1); }, 1000);
});

process.on('unhandledRejection', function (reason) {
    log.error('未处理Promise拒绝', reason);
});

// ==================== 窗口创建 ====================
function createWindow() {
    mainWindow = new BrowserWindow({
        width: config.WIN.width, height: config.WIN.height,
        minWidth: config.WIN.minWidth, minHeight: config.WIN.minHeight,
        title: config.WIN.title,
        icon: path.join(__dirname, 'assets', 'icon.svg'),
        frame: false,
        backgroundColor: '#141414',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            webviewTag: true,
            preload: path.join(__dirname, 'preload.js')
        }
    });
    // CSP 安全头
    mainWindow.webContents.session.webRequest.onHeadersReceived(function (details, callback) {
        callback({
            responseHeaders: Object.assign(details.responseHeaders || {}, {
                'Content-Security-Policy': ["default-src 'self' 'unsafe-inline' 'unsafe-eval' https: file:; img-src 'self' https: file: data:; media-src 'self' https: blob:;"]
            })
        });
    });

    mainWindow.loadFile(path.join(__dirname, 'pages', 'index.html'));
    mainWindow.on('closed', function () { mainWindow = null; });

    // 设置下载模块的主窗口引用
    setMainWindow(mainWindow);
}

// ==================== 注册全部 IPC ====================
registerSearchIpc(ipcMain);
registerAnimeIpc(ipcMain);
registerDownloadIpc(ipcMain);
registerCatalogIpc(ipcMain);
registerPosterIpc(ipcMain);

// ==================== 自动更新 ====================
const { autoUpdater } = require('electron-updater');

autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

function checkForUpdates() {
    autoUpdater.checkForUpdatesAndNotify().catch(function (err) {
        console.log('[更新] 检查更新失败:', err.message);
    });
}

autoUpdater.on('update-available', function (info) {
    console.log('[更新] 新版本可用:', info.version);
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
    console.log('[更新] 已下载:', info.version);
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('update-downloaded', info);
    }
});

// ==================== 加密 IPC ====================
ipcMain.handle('secrets-encrypt', function (event, text) {
    return secrets.encrypt(text);
});
ipcMain.handle('secrets-decrypt', function (event, encoded) {
    return secrets.decrypt(encoded);
});

// ==================== 窗口控制 IPC ====================
ipcMain.handle('win-minimize', function () { if (mainWindow) mainWindow.minimize(); });
ipcMain.handle('win-maximize', function () {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) { mainWindow.unmaximize(); return false; }
    else { mainWindow.maximize(); return true; }
});
ipcMain.handle('win-close', function () { if (mainWindow) mainWindow.close(); });

// ==================== 生命周期 ====================
Menu.setApplicationMenu(null);
app.whenReady().then(function () {
    createWindow();
    catalog.startAutoUpdate();
    setTimeout(checkForUpdates, 5000);
    // 后台异步：全量海报重建（60s后开始）
    setTimeout(async function () {
        // 窗口已关闭则跳过全部后台任务
        if (!mainWindow || mainWindow.isDestroyed()) return;
        try {
            // 1. 导入日本电影海报（直接使用popcornhive图片URL）
            if (!mainWindow || mainWindow.isDestroyed()) return;
            var jpMovieCatalogPath = require('path').join(__dirname, 'jp-movie-catalog.json');
            var jpResult = posterFetcher.importFromJsonCatalog(jpMovieCatalogPath, 'name', 'image', 'jp-movie');
            console.log('[海报] 日影导入: ' + jpResult.imported + ' 条');

            // 2. 导入韩国电影海报
            if (!mainWindow || mainWindow.isDestroyed()) return;
            var krMovieCatalogPath = require('path').join(__dirname, 'kr-movie-catalog.json');
            var krResult = posterFetcher.importFromJsonCatalog(krMovieCatalogPath, 'name', 'img', 'kr-movie');
            console.log('[海报] 韩影导入: ' + krResult.imported + ' 条');

            // 3. 收集 year-catalog 全部条目（带 type 和 tags）
            if (!mainWindow || mainWindow.isDestroyed()) return;
            var yearCatalog = require('./shared/year-catalog.js');
            var allShows = [];
            var allTypes = ['tv', 'movie', 'anime'];
            for (var t = 0; t < allTypes.length; t++) {
                var cat = yearCatalog.CATALOG[allTypes[t]];
                if (!cat) continue;
                var subs = Object.keys(cat);
                for (var s = 0; s < subs.length; s++) {
                    var items = cat[subs[s]];
                    if (Array.isArray(items)) {
                        for (var i = 0; i < items.length; i++) {
                            allShows.push({
                                name: items[i].name,
                                year: items[i].year,
                                type: allTypes[t],
                                tags: items[i].tags || []
                            });
                        }
                    }
                }
            }

            // 4. 筛选无本地海报的条目
            var needRefetch = [];
            for (var j = 0; j < allShows.length; j++) {
                var show = allShows[j];
                var cached = posterFetcher.getCachedPoster(show.name, show.year);
                if (!cached || cached.indexOf('file://') !== 0) {
                    needRefetch.push(show);
                }
            }

            console.log('[海报] 全量重搜: ' + needRefetch.length + ' 部（共 ' + allShows.length + ' 部）');
            if (needRefetch.length > 0) {
                var result = await posterFetcher.batchFetchPosters(needRefetch, null, 2500);
                console.log('[海报] 全量重搜完成: ' + Object.keys(result).length + '/' + needRefetch.length);
            }
            // 用腾讯视频官方封面替换所有条目海报（限制最多200部，避免过长运行时间）
            var TEN = { MAX: 200 };
            console.log('[海报] 开始腾讯视频官方封面同步（最多 ' + TEN.MAX + ' 部）...');
            var synced = 0;
            var tencentCount = Math.min(allShows.length, TEN.MAX);
            for (var si = 0; si < tencentCount; si++) {
                // 窗口已关闭则停止
                if (!mainWindow || mainWindow.isDestroyed()) break;
                var show = allShows[si];
                var officialUrl = await posterFetcher.fetchFromTencentVideo(show.name);
                if (officialUrl) {
                    posterFetcher.setPosterUrl(show.name, show.year, officialUrl);
                    synced++;
                }
                if (si % 10 === 0) console.log('[海报] 腾讯视频进度: ' + si + '/' + tencentCount);
                if (si < tencentCount - 1) await new Promise(function (r) { setTimeout(r, 2000); });
            }
            console.log('[海报] 腾讯视频同步完成: ' + synced + '/' + tencentCount);
            // 将远程URL全部下载到本地
            var locResult = await posterFetcher.localizeAllPosters(2000);
            console.log('[海报] 本地化完成: ' + (locResult.alreadyLocal + locResult.queued) + '/' + locResult.total);
        } catch (e) {
            console.error('[海报] 后台任务失败:', e.message);
        }
    }, 60000);
});
app.on('window-all-closed', async function () {
    catalog.stopAutoUpdate();
    try { await scraper.closeBrowser(); } catch (e) {}
    try { await posterFetcher.closeBrowser(); } catch (e) {}
    app.quit();
});
app.on('activate', function () { if (mainWindow === null) createWindow(); });
