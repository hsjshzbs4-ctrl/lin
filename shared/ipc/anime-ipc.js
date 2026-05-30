// anime-ipc.js - 动漫 IPC handlers
// 从 main.js 拆分，在线搜索 12-15s 超时

const animeScraper = require('../anime-scraper.js');
const tiantianScraper = require('../tiantian-scraper.js');
const animeCatalog = require('../anime-catalog.js');

function T(promise, ms, fallback) {
    return Promise.race([promise, new Promise(function (r) {
        setTimeout(function () {
            var fb = fallback;
            if (Array.isArray(fb)) {
                fb = fb.slice();
                fb._timeout = true;
            } else if (fb && typeof fb === 'object' && !Array.isArray(fb)) {
                fb._timeout = true;
            }
            r(fb);
        }, ms);
    })]);
}

function registerAnimeIpc(ipcMain) {
    // 动漫列表
    ipcMain.handle('get-anime-list', async function (e, catId, page) {
        return T(animeScraper.getAnimeList(catId, page), 12000, { list: [], totalPages: 0 });
    });

    // 动漫详情
    ipcMain.handle('get-anime-detail', async function (e, animeId) {
        return T(animeScraper.getAnimeDetail(animeId), 12000, null);
    });

    // 动漫播放 URL
    ipcMain.handle('get-anime-play-url', async function (e, playUrl) {
        return T(animeScraper.getPlayUrl(playUrl), 10000, null);
    });

    // 搜索动漫
    ipcMain.handle('search-anime', async function (e, keyword) {
        return T(animeScraper.searchAnime(keyword), 12000, []);
    });

    // 本地动漫目录
    ipcMain.handle('get-anime-catalog', async function (e, catId) {
        if (catId === 'kr') return animeCatalog.getByCategory('韩漫');
        if (catId === 'all') return animeCatalog.getAll();
        var m = { '1': '日漫', '2': '国漫', '3': '美漫', '20': '剧场版' };
        return animeCatalog.getByCategory(m[catId] || '日漫');
    });

    // 在线查找动漫
    ipcMain.handle('find-anime-online', async function (e, animeName, animeId) {
        return T((async function () {
            try { return await animeScraper.getAnimeDetail(animeId); } catch (e1) {
                try { var r = await animeScraper.searchAnime(animeName); if (r.length > 0) return await animeScraper.getAnimeDetail(r[0].id); } catch (e2) {}
                return null;
            }
        })(), 15000, null);
    });

    // ==================== 天天动漫数据源 ====================
    ipcMain.handle('get-tiantian-list', async function (e, catId, page) {
        return T(tiantianScraper.getAnimeList(catId, page), 12000, { list: [], totalPages: 0 });
    });

    ipcMain.handle('get-tiantian-detail', async function (e, animeId) {
        return T(tiantianScraper.getAnimeDetail(animeId), 12000, null);
    });

    ipcMain.handle('get-tiantian-play-url', async function (e, playUrl) {
        return T(tiantianScraper.getPlayUrl(playUrl), 10000, null);
    });

    ipcMain.handle('search-tiantian', async function (e, keyword) {
        return T(tiantianScraper.searchAnime(keyword), 12000, []);
    });
}

module.exports = { registerAnimeIpc: registerAnimeIpc };
