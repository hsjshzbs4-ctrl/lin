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
    // 后台异步：清理损坏海报 + 用类型感知搜索重建动漫海报（60s后开始）
    setTimeout(async function () {
        try {
            // 1. 清理损坏海报
            var cleanResult = posterFetcher.cleanCorruptedPosters(false);
            console.log('[海报] 清理损坏:', cleanResult.cleaned.length, '个, 可疑:', cleanResult.suspected.length, '个');

            // 2. 收集 year-catalog 动漫条目（带 type 和 tags）
            var yearCatalog = require('./shared/year-catalog.js');
            var animeShows = [];
            var cat = yearCatalog.CATALOG['anime'];
            if (cat) {
                var subs = Object.keys(cat);
                for (var s = 0; s < subs.length; s++) {
                    var items = cat[subs[s]];
                    if (Array.isArray(items)) {
                        for (var i = 0; i < items.length; i++) {
                            animeShows.push({
                                name: items[i].name,
                                year: items[i].year,
                                type: 'anime',
                                tags: items[i].tags || []
                            });
                        }
                    }
                }
            }

            // 3. 筛选无海报或只有远程URL的条目
            var needRefetch = [];
            for (var j = 0; j < animeShows.length; j++) {
                var show = animeShows[j];
                var cached = posterFetcher.getCachedPoster(show.name, show.year);
                // 无缓存或有远程URL（非本地文件）→ 重搜
                if (!cached || cached.indexOf('file://') !== 0) {
                    needRefetch.push(show);
                }
            }

            console.log('[海报] 动漫重搜: ' + needRefetch.length + ' 部（共 ' + animeShows.length + ' 部）');
            if (needRefetch.length > 0) {
                var result = await posterFetcher.batchFetchPosters(needRefetch, null, 2500);
                console.log('[海报] 动漫重搜完成: ' + Object.keys(result).length + '/' + needRefetch.length);
            }
        } catch (e) {
            console.error('[海报] 后台任务失败:', e.message);
        }
    }, 60000);
});
app.on('window-all-closed', async function () { catalog.stopAutoUpdate(); await scraper.closeBrowser(); await posterFetcher.closeBrowser(); app.quit(); });
app.on('activate', function () { if (mainWindow === null) createWindow(); });
