// preload.js - 安全桥接层
// 职责：通过 contextBridge 暴露主进程的视频搜索能力给渲染进程

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('videoSearch', {
    /**
     * 搜索电视剧视频播放链接
     * @param {string} showName - 剧名
     * @param {number} episodeNum - 集数
     * @returns {Promise<{type: string, url: string, title: string}>}
     */
    search: function (showName, episodeNum) {
        return ipcRenderer.invoke('search-video', showName, episodeNum);
    }
});
