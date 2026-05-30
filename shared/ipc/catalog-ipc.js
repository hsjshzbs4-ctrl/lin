// catalog-ipc.js - 目录+电影数据 IPC handlers
// 从 main.js 拆分

const catalog = require('../show-catalog.js');
const yearCatalog = require('../year-catalog.js');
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

    // ==================== 年份目录 ====================
    // 按年份获取
    ipcMain.handle('get-year-catalog', async function (e, year, type) {
        return yearCatalog.getByYear(year, type);
    });
    // 按类型获取
    ipcMain.handle('get-type-catalog', async function (e, type, sub) {
        return yearCatalog.getByType(type, sub);
    });
    // 搜索目录
    ipcMain.handle('search-year-catalog', async function (e, keyword) {
        return yearCatalog.searchCatalog(keyword);
    });
    // 获取年份范围
    ipcMain.handle('get-year-range', async function () {
        return yearCatalog.getYearRange();
    });
    // 获取全部目录
    ipcMain.handle('get-full-catalog', async function () {
        return yearCatalog.CATALOG;
    });
}

module.exports = { registerCatalogIpc: registerCatalogIpc };
