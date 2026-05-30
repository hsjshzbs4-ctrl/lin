// main.js - Electron 主进程（轻量化：窗口+IPC注册+全局异常）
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
    // CSP 安全头
    mainWindow.webContents.session.webRequest.onHeadersReceived(function (details, callback) {
        callback({
            responseHeaders: Object.assign(details.responseHeaders || {}, {
                'Content-Security-Policy': ["default-src 'self' 'unsafe-inline' 'unsafe-eval' https:; media-src 'self' https: blob:;"]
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

// ==================== 生命周期 ====================
Menu.setApplicationMenu(null);
app.whenReady().then(function () { createWindow(); catalog.startAutoUpdate(); setTimeout(checkForUpdates, 5000); });
app.on('window-all-closed', async function () { catalog.stopAutoUpdate(); await scraper.closeBrowser(); app.quit(); });
app.on('activate', function () { if (mainWindow === null) createWindow(); });
