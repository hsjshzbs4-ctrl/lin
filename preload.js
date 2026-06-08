// preload.js - 安全桥接层
// 职责：通过 contextBridge 暴露主进程 API 给渲染进程
// 所有方法均有 15s 硬超时（主进程 T() 包装）

const { contextBridge, ipcRenderer } = require('electron');

// IPC 调用频率限制：每个 channel 每秒最多 N 次
var rateLimiters = {};

function rateLimitedInvoke(channel, maxCallsPerSec) {
    if (!rateLimiters[channel]) {
        rateLimiters[channel] = { count: 0, resetAt: performance.now() + 1000 };
    }
    var limiter = rateLimiters[channel];
    var now = performance.now();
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
    /** @param {Function} callback @returns {Function} 返回取消监听函数 */
    onAppError: function (callback) {
        function handler(event, data) { callback(data); }
        ipcRenderer.on('app-error', handler);
        // 返回取消订阅函数，防止监听器泄漏
        return function () { ipcRenderer.removeListener('app-error', handler); };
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

    // ==================== 海报获取 ====================
    /** @returns {Promise<{totalCached, isRunning}>} */
    getPosterStats: function () { return ipcRenderer.invoke('get-poster-stats'); },
    /** @param {string} showName @param {string} year @returns {Promise<string|null>} */
    fetchPoster: function (showName, year) { return ipcRenderer.invoke('fetch-poster', showName, year); },
    /** @returns {Promise<{fetched, total}>} */
    batchFetchPosters: function () { return ipcRenderer.invoke('batch-fetch-posters'); },
    /** @returns {Promise<void>} */
    stopPosterFetch: function () { return ipcRenderer.invoke('stop-poster-fetch'); },
    /** @param {string} type @param {string} sub @returns {Promise<Array>} */
    getCatalogWithPosters: function (type, sub) { return ipcRenderer.invoke('get-catalog-with-posters', type, sub); },
    /** @param {boolean} dryRun @returns {Promise<{cleaned, suspected}>} */
    cleanCorruptedPosters: function (dryRun) { return ipcRenderer.invoke('clean-corrupted-posters', dryRun || false); },
    /** @param {string} type @returns {Promise<{fetched, total}>} */
    refetchTypePosters: function (type) { return ipcRenderer.invoke('refetch-type-posters', type); },

    // ==================== 窗口控制 ====================
    minimizeWindow: function () { ipcRenderer.invoke('win-minimize'); },
    maximizeWindow: function () { ipcRenderer.invoke('win-maximize'); },
    closeWindow: function () { ipcRenderer.invoke('win-close'); },

    // ==================== 安全加密 ====================
    /** @param {string} text @returns {Promise<string>} */
    encrypt: function (text) { return ipcRenderer.invoke('secrets-encrypt', text); },
    /** @param {string} encoded @returns {Promise<string>} */
    decrypt: function (encoded) { return ipcRenderer.invoke('secrets-decrypt', encoded); },

    // ==================== 设置 ====================
    /** @returns {Promise<void>} */
    openDownloadDir: function () { return ipcRenderer.invoke('open-download-dir'); },
    /** @returns {Promise<boolean>} */
    clearSearchCache: function () { return ipcRenderer.invoke('clear-search-cache'); }
});
