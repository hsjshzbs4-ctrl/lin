// main.js - Electron 主进程 (全部IPC 15s硬超时)
const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');
const videoSource = require('./shared/video-source.js');
const downloader = require('./shared/downloader.js');
const catalog = require('./shared/show-catalog.js');
const animeScraper = require('./shared/anime-scraper.js');
const animeCatalog = require('./shared/anime-catalog.js');
const jpMovieCatalog = require('./jp-movie-catalog.json');
const krMovieCatalog = require('./kr-movie-catalog.json');
const scraper = require('./shared/video-scraper.js');

let mainWindow = null;
let downloadIdCounter = 0;

// 全局超时包装：promise超过ms则返回fallback
function T(promise, ms, fallback) {
    return Promise.race([promise, new Promise(function (r) { setTimeout(function () { r(fallback); }, ms); })]);
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200, height: 800, minWidth: 900, minHeight: 600, title: 'LH',
        icon: path.join(__dirname, 'assets', 'icon.svg'),
        webPreferences: { nodeIntegration: false, contextIsolation: true, webviewTag: true, preload: path.join(__dirname, 'preload.js') }
    });
    mainWindow.loadFile(path.join(__dirname, 'pages', 'login.html'));
    mainWindow.on('closed', function () { mainWindow = null; });
}

// ==================== 首页（本地目录秒开） ====================
ipcMain.handle('get-home-data', async function () {
    var d = catalog.getHomepageData();
    if (d.hotShows.length > 0) return { lastUpdated: d.lastUpdated, categories: d.categories, videos: d.hotShows, recentUpdates: d.recentUpdates, total: d.totalShows };
    return T(videoSource.getHomeFeed(), 15000, { categories: [], videos: [] });
});

// ==================== 分类 ====================
ipcMain.handle('get-category-videos', async function (e, catId, page) {
    return T(videoSource.getCategoryVideos(catId, page), 12000, { videos: [], total: 0 });
});

// ==================== 搜索（缓存+15s硬超时） ====================
ipcMain.handle('search-video', async function (e, showName, epNum) {
    return catalog.cachedSearch(showName + '_' + epNum, function () {
        return videoSource.searchEpisode(showName, epNum || 1);
    }, 15000);
});

// ==================== 详情（缓存+15s硬超时） ====================
ipcMain.handle('get-show-detail', async function (e, showName) {
    var r = await T(catalog.cachedSearch('d_' + showName, function () {
        return videoSource.getShowDetail(showName).then(function (d) { return d ? [d] : []; });
    }, 15000), 15000, []);
    return r.length > 0 ? r[0] : null;
});

// ==================== 目录状态 ====================
ipcMain.handle('get-catalog-status', async function () { return catalog.getUpdateStatus(); });
ipcMain.handle('trigger-update', async function () { return catalog.performUpdate(); });

// ==================== 动漫（本地目录秒开，在线15s超时） ====================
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

// ==================== 日本/韩国电影目录 ====================
ipcMain.handle('get-jp-movies', async function () { return jpMovieCatalog; });
ipcMain.handle('get-kr-movies', async function () { return krMovieCatalog; });

// ==================== 下载 ====================
ipcMain.handle('download-episode', async function (e, task) {
    task.id = 'dl_' + (++downloadIdCounter) + '_' + Date.now();
    task._status = 'queued';
    console.log('[下载] 开始:', task.showName, task.episodeLabel);
    downloader.downloadEpisode(task)
        .then(function (fp) { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('download-complete', { id: task.id, filePath: fp, showName: task.showName, episodeLabel: task.episodeLabel }); })
        .catch(function (err) { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('download-error', { id: task.id, error: err.message }); });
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

// 设置相关IPC
ipcMain.handle('open-download-dir', async function () {
    var shell = require('electron').shell;
    shell.openPath(downloader.DOWNLOAD_DIR);
});
ipcMain.handle('clear-search-cache', async function () {
    catalog.clearSearchCache();
    return true;
});

Menu.setApplicationMenu(null);
app.whenReady().then(function () { createWindow(); catalog.startAutoUpdate(); });
app.on('window-all-closed', async function () { catalog.stopAutoUpdate(); await scraper.closeBrowser(); app.quit(); });
app.on('activate', function () { if (mainWindow === null) createWindow(); });
