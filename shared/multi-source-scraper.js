// multi-source-scraper.js - 多源编排层
// 职责：并行搜索所有视频源，去重排序，返回统一结果集
// 运行在 Electron 主进程（Node.js 环境）

const bilibiliScraper = require('./bilibili-scraper.js');
const appleCmsScraper = require('./applecms-scraper.js');
const puppeteerScraper = require('./video-scraper.js');

/**
 * 统一结果格式说明：
 * {
 *   type: 'direct' | 'iframe',     // 播放方式
 *   url: 'https://...',             // 播放地址
 *   title: '剧名 第X集',            // 显示标题
 *   source: 'bilibili' | 'applecms' | 'puppeteer',
 *   sourceLabel: 'B站播放器' | '量子资源' | ...,
 *   priority: 1~5,                  // 数字越小越好
 *   extra: { bvid, siteName, referer, ... }
 * }
 */

// 每个搜索源的超时时间（毫秒）
var SOURCE_TIMEOUT = 12000;

/**
 * 对单个搜索源添加超时控制
 */
function withTimeout(promise, timeoutMs, sourceName) {
    return new Promise(function (resolve) {
        var timer = setTimeout(function () {
            console.log('[多源]', sourceName, '搜索超时');
            resolve([]);
        }, timeoutMs);

        promise
            .then(function (result) {
                clearTimeout(timer);
                resolve(result || []);
            })
            .catch(function (err) {
                clearTimeout(timer);
                console.log('[多源]', sourceName, '搜索出错:', err.message);
                resolve([]);
            });
    });
}

/**
 * 将 Puppeteer 爬虫结果转换为统一格式
 */
function normalizePuppeteerResult(result, showName, episodeNum) {
    if (!result || !result.url || result.type === 'none' || result.type === 'error') {
        return [];
    }

    var sources = [];

    if (result.type === 'iframe') {
        // 可嵌入的 iframe 结果
        sources.push({
            type: 'iframe',
            url: result.url,
            title: showName + ' 第' + episodeNum + '集',
            source: 'puppeteer',
            sourceLabel: result.sources ? result.sources[0] : 'DuckDuckGo搜索',
            priority: 3,
            extra: {}
        });
    }

    if (result.type === 'webpage') {
        sources.push({
            type: 'iframe',
            url: result.url,
            title: showName + ' 第' + episodeNum + '集',
            source: 'puppeteer',
            sourceLabel: result.sources ? result.sources[0] : '视频页面',
            priority: 4,
            extra: {}
        });
    }

    // 如果有多个备选源
    if (result.allUrls && result.allUrls.length > 1 && result.sources) {
        for (var i = 1; i < result.allUrls.length; i++) {
            sources.push({
                type: result.type === 'iframe' ? 'iframe' : 'iframe',
                url: result.allUrls[i],
                title: showName + ' 第' + episodeNum + '集',
                source: 'puppeteer',
                sourceLabel: result.sources[i] || '备选源',
                priority: 3 + i,
                extra: {}
            });
        }
    }

    return sources;
}

/**
 * 搜索结果去重（按 URL）
 */
function deduplicateByUrl(sources) {
    var seen = {};
    var unique = [];
    for (var i = 0; i < sources.length; i++) {
        var url = sources[i].url;
        if (!seen[url]) {
            seen[url] = true;
            unique.push(sources[i]);
        }
    }
    return unique;
}

/**
 * 多源并行搜索
 * @param {string} showName - 剧名
 * @param {number} episodeNum - 集数
 * @returns {Promise<Array>} 统一格式的播放源列表，按优先级排序
 */
async function searchAll(showName, episodeNum) {
    console.log('[多源] 开始并行搜索:', showName, '第', episodeNum, '集');

    // 构建搜索任务
    var tasks = [
        {
            name: 'B站',
            priority: 1,
            exec: function () {
                return bilibiliScraper.searchBilibiliEpisode(showName, episodeNum)
                    .then(function (result) {
                        return result ? [result] : [];
                    });
            }
        },
        {
            name: 'AppleCMS',
            priority: 2,
            exec: function () {
                return appleCmsScraper.searchAppleCMS(showName, episodeNum);
            }
        },
        {
            name: 'Puppeteer',
            priority: 3,
            exec: function () {
                return puppeteerScraper.scrapeVideoUrl(showName, episodeNum)
                    .then(function (result) {
                        return normalizePuppeteerResult(result, showName, episodeNum);
                    });
            }
        }
    ];

    // 并行执行所有搜索（各自有超时保护）
    var taskPromises = tasks.map(function (task) {
        return withTimeout(task.exec(), SOURCE_TIMEOUT, task.name)
            .then(function (results) {
                // 确保每个结果有正确的 priority
                for (var i = 0; i < results.length; i++) {
                    if (!results[i].priority || results[i].priority > task.priority) {
                        results[i].priority = task.priority;
                    }
                }
                console.log('[多源]', task.name, '返回', results.length, '个结果');
                return results;
            });
    });

    // 等待所有任务完成
    var allResults = [];
    try {
        var resultsBySource = await Promise.all(taskPromises);
        for (var i = 0; i < resultsBySource.length; i++) {
            allResults = allResults.concat(resultsBySource[i]);
        }
    } catch (e) {
        console.log('[多源] 搜索异常:', e.message);
    }

    // 去重
    allResults = deduplicateByUrl(allResults);

    // 按优先级排序
    allResults.sort(function (a, b) { return a.priority - b.priority; });

    console.log('[多源] 总共找到', allResults.length, '个唯一播放源');

    // 确保来源多样性：每个源类型最多取3个
    var diverse = [];
    var sourceCounts = {};
    for (var i = 0; i < allResults.length; i++) {
        var src = allResults[i].source;
        sourceCounts[src] = sourceCounts[src] || 0;
        if (sourceCounts[src] < 3) {
            sourceCounts[src]++;
            diverse.push(allResults[i]);
        }
        if (diverse.length >= 8) break;
    }

    console.log('[多源] 去重多样性后返回', diverse.length, '个源',
        diverse.map(function(r) { return r.sourceLabel || r.source; }).join(', '));

    return diverse;
}

/**
 * 仅搜索 B站（轻量备选）
 */
async function searchBilibiliOnly(showName, episodeNum) {
    try {
        var result = await bilibiliScraper.searchBilibiliEpisode(showName, episodeNum);
        if (result) {
            return [result];
        }
    } catch (e) {
        console.log('[多源] B站搜索失败:', e.message);
    }
    return [];
}

/**
 * 构建 webview 降级搜索 URL
 */
function buildFallbackUrl(showName, episodeNum) {
    var query = encodeURIComponent(showName + ' 第' + episodeNum + '集');
    return 'https://search.bilibili.com/all?keyword=' + query + '&order=click';
}

module.exports = {
    searchAll: searchAll,
    searchBilibiliOnly: searchBilibiliOnly,
    buildFallbackUrl: buildFallbackUrl
};
