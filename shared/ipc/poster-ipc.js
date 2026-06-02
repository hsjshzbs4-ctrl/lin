// poster-ipc.js - 海报获取 IPC handlers
// 从 main.js 引入

const posterFetcher = require('../poster-fetcher.js');
const yearCatalog = require('../year-catalog.js');
const { withValidation } = require('../validate.js');

function registerPosterIpc(ipcMain) {
    // 获取缓存统计（无参数）
    ipcMain.handle('get-poster-stats', async function () {
        return posterFetcher.getCacheStats();
    });

    // 获取单个海报
    ipcMain.handle('fetch-poster', withValidation([
        { name: 'showName', required: true, type: 'string', maxLength: 200 },
        { name: 'year', required: false, type: 'string', maxLength: 10 }
    ], async function (e, showName, year) {
        return posterFetcher.fetchPosterUrl(showName, year);
    }));

    // 批量获取海报（无参数）
    ipcMain.handle('batch-fetch-posters', async function (e) {
        var allShows = yearCatalog.searchCatalog('');
        if (!allShows || allShows.length === 0) {
            allShows = [];
            var types = ['tv', 'movie', 'anime'];
            for (var t = 0; t < types.length; t++) {
                var cat = yearCatalog.CATALOG[types[t]];
                if (!cat) continue;
                var subs = Object.keys(cat);
                for (var s = 0; s < subs.length; s++) {
                    var items = cat[subs[s]];
                    if (Array.isArray(items)) {
                        for (var i = 0; i < items.length; i++) {
                            allShows.push(items[i]);
                        }
                    }
                }
            }
        }

        var needPoster = [];
        for (var j = 0; j < allShows.length; j++) {
            var show = allShows[j];
            if (!posterFetcher.getCachedPoster(show.name, show.year)) {
                needPoster.push({ name: show.name, year: show.year });
            }
        }

        console.log('[PosterIPC] 需要获取海报:', needPoster.length, '部（共', allShows.length, '部）');

        if (needPoster.length === 0) {
            return { fetched: 0, total: 0, message: '所有海报已缓存' };
        }

        var fetchedCount = 0;
        var results = await posterFetcher.batchFetchPosters(needPoster, function (current, total, name, url) {
            if (url) fetchedCount++;
        }, 2000);

        return {
            fetched: Object.keys(results).length,
            total: needPoster.length,
            results: results
        };
    });

    // 获取带海报的目录
    ipcMain.handle('get-catalog-with-posters', withValidation([
        { name: 'type', required: true, type: 'string', maxLength: 20 },
        { name: 'sub', required: true, type: 'string', maxLength: 20 }
    ], async function (e, type, sub) {
        var items = yearCatalog.getByType(type, sub);
        return posterFetcher.enrichCatalogWithPosters(items);
    }));

    // 停止海报获取（无参数）
    ipcMain.handle('stop-poster-fetch', async function () {
        posterFetcher.stop();
        return { stopped: true };
    });
}

module.exports = { registerPosterIpc: registerPosterIpc };
