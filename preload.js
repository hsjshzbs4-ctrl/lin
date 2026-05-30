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
        return ipcRenderer.invoke('search-anime', keyword);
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

    // ==================== 设置 ====================
    /** @returns {Promise<void>} */
    openDownloadDir: function () { return ipcRenderer.invoke('open-download-dir'); },
    /** @returns {Promise<boolean>} */
    clearSearchCache: function () { return ipcRenderer.invoke('clear-search-cache'); }
});
