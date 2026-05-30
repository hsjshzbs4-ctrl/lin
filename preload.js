// preload.js - 安全桥接层
// 职责：通过 contextBridge 暴露主进程 API 给渲染进程
// 所有方法均有 15s 硬超时（主进程 T() 包装）

const { contextBridge, ipcRenderer } = require('electron');

// IPC 调用频率限制：每个 channel 每秒最多 N 次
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
    // 收集可变参数
    var args = new Array(arguments.length - 2);
    for (var i = 2; i < arguments.length; i++) args[i - 2] = arguments[i];
    return ipcRenderer.invoke(channel, ...args);
}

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
        return rateLimitedInvoke('search-video', 3, showName, episodeNum);
    },

    // ==================== 详情 ====================
    /** @param {string} showName @returns {Promise<Object|null>} */
    getShowDetail: function (showName) {
        return rateLimitedInvoke('get-show-detail', 3, showName);
    },

    // ==================== 天天动漫数据源 ====================
    /** @param {string} catId @param {number} page @returns {Promise<{list, totalPages}>} */
    getTiantianList: function (catId, page) {
        return ipcRenderer.invoke('get-tiantian-list', catId, page);
    },
    /** @param {number} animeId @returns {Promise<Object|null>} */
    getTiantianDetail: function (animeId) {
        return ipcRenderer.invoke('get-tiantian-detail', animeId);
    },
    /** @param {string} playUrl @returns {Promise<Object|null>} */
    getTiantianPlayUrl: function (playUrl) {
        return ipcRenderer.invoke('get-tiantian-play-url', playUrl);
    },
    /** @param {string} keyword @returns {Promise<Array>} */
    searchTiantian: function (keyword) {
        return ipcRenderer.invoke('search-tiantian', keyword);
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
        return rateLimitedInvoke('search-anime', 3, keyword);
    },
    /** @param {string} catId @returns {Promise<Array>} */
    getAnimeCatalog: function (catId) {
        return ipcRenderer.invoke('get-anime-catalog', catId);
    },
    /** @returns {Promise<Array>} */
    getJpMovies: function () {
        return ipcRenderer.invoke('get-jp-movies');
    },
    /** @returns {Promise<Array>} */
    getKrMovies: function () {
        return ipcRenderer.invoke('get-kr-movies');
    },
    /** @param {string} animeName @param {number} animeId @returns {Promise<Object|null>} */
    findAnimeOnline: function (animeName, animeId) {
        return ipcRenderer.invoke('find-anime-online', animeName, animeId);
    },

    // ==================== 目录更新状态 ====================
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
    },

    // ==================== 年份目录 ====================
    /** @param {string} year @param {string} type @returns {Promise<Array>} */
    getYearCatalog: function (year, type) {
        return ipcRenderer.invoke('get-year-catalog', year, type);
    },
    /** @param {string} type @param {string} sub @returns {Promise<Array>} */
    getTypeCatalog: function (type, sub) {
        return ipcRenderer.invoke('get-type-catalog', type, sub);
    },
    /** @param {string} keyword @returns {Promise<Array>} */
    searchYearCatalog: function (keyword) {
        return ipcRenderer.invoke('search-year-catalog', keyword);
    },
    /** @returns {Promise<Array>} */
    getYearRange: function () {
        return ipcRenderer.invoke('get-year-range');
    },
    /** @returns {Promise<Object>} */
    getFullCatalog: function () {
        return ipcRenderer.invoke('get-full-catalog');
    },

    // ==================== 设置 ====================
    /** @returns {Promise<void>} */
    openDownloadDir: function () { return ipcRenderer.invoke('open-download-dir'); },
    /** @returns {Promise<boolean>} */
    clearSearchCache: function () { return ipcRenderer.invoke('clear-search-cache'); }
});
