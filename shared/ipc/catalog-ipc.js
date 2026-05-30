// catalog-ipc.js - 目录+电影数据 IPC handlers
// 从 main.js 拆分

const catalog = require('../show-catalog.js');
const jpMovieCatalog = require('../../jp-movie-catalog.json');
const krMovieCatalog = require('../../kr-movie-catalog.json');

function registerCatalogIpc(ipcMain) {
    // 目录更新状态
    ipcMain.handle('get-catalog-status', async function () { return catalog.getUpdateStatus(); });

    // 触发更新
    ipcMain.handle('trigger-update', async function () { return catalog.performUpdate(); });

    // 日本/韩国电影目录
    ipcMain.handle('get-jp-movies', async function () { return jpMovieCatalog; });
    ipcMain.handle('get-kr-movies', async function () { return krMovieCatalog; });
}

module.exports = { registerCatalogIpc: registerCatalogIpc };
