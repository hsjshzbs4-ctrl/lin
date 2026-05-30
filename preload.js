// preload.js - 安全桥接层
// 职责：通过 contextBridge 暴露主进程 API 给渲染进程

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('app', {
    // 首页数据
    getHomeData: function () {
        return ipcRenderer.invoke('get-home-data');
    },
    // 分类视频
    getCategoryVideos: function (categoryId, page) {
        return ipcRenderer.invoke('get-category-videos', categoryId, page);
    },
    // 搜索视频
    searchVideo: function (showName, episodeNum) {
        return ipcRenderer.invoke('search-video', showName, episodeNum);
    },
    // 剧集详情
    getShowDetail: function (showName) {
        return ipcRenderer.invoke('get-show-detail', showName);
    },
    // 下载剧集
    downloadEpisode: function (task) {
        return ipcRenderer.invoke('download-episode', task);
    },
    // 下载状态
    getDownloadStatus: function () {
        return ipcRenderer.invoke('get-download-status');
    },
    // 本地剧集库
    getLocalShows: function () {
        return ipcRenderer.invoke('get-local-shows');
    },
    getLocalLibrary: function () {
        return ipcRenderer.invoke('get-local-library');
    },
    // 删除本地剧集
    deleteLocalEpisode: function (filePath) {
        return ipcRenderer.invoke('delete-local-episode', filePath);
    },
    // 动漫
    getAnimeList: function (catId, page) {
        return ipcRenderer.invoke('get-anime-list', catId, page);
    },
    getAnimeDetail: function (animeId) {
        return ipcRenderer.invoke('get-anime-detail', animeId);
    },
    getAnimePlayUrl: function (playUrl) {
        return ipcRenderer.invoke('get-anime-play-url', playUrl);
    },
    searchAnime: function (keyword) {
        return ipcRenderer.invoke('search-anime', keyword);
    },
    getAnimeCatalog: function (catId) {
        return ipcRenderer.invoke('get-anime-catalog', catId);
    },
    getJpMovies: function () {
        return ipcRenderer.invoke('get-jp-movies');
    },
    getKrMovies: function () {
        return ipcRenderer.invoke('get-kr-movies');
    },
    findAnimeOnline: function (animeName, animeId) {
        return ipcRenderer.invoke('find-anime-online', animeName, animeId);
    },
    // 目录更新状态
    getCatalogStatus: function () {
        return ipcRenderer.invoke('get-catalog-status');
    },
    triggerUpdate: function () {
        return ipcRenderer.invoke('trigger-update');
    },
    // 下载完成事件
    onDownloadComplete: function (callback) {
        ipcRenderer.on('download-complete', function (event, data) { callback(data); });
    },
    openDownloadDir: function () { return ipcRenderer.invoke('open-download-dir'); },
    clearSearchCache: function () { return ipcRenderer.invoke('clear-search-cache'); },
    onDownloadError: function (callback) {
        ipcRenderer.on('download-error', function (event, data) { callback(data); });
    }
});
