// video-source.js - 多源视频搜索层
// 职责：整合 AppleCMS + B站，统一搜索/详情/播放，验证 m3u8 有效性
// 运行在 Electron 主进程（Node.js 环境）

const api = require('./api-client.js');
const bilibili = require('./bilibili-scraper.js');

// ==================== URL 验证 ====================

/**
 * 快速验证 m3u8 URL 是否可访问
 */
function validateUrl(url) {
    return new Promise(function (resolve) {
        var urlObj;
        try { urlObj = new URL(url); } catch (e) { resolve(false); return; }

        var transport = urlObj.protocol === 'https:' ? require('https') : require('http');
        var req = transport.request({
            hostname: urlObj.hostname,
            path: urlObj.pathname + urlObj.search,
            method: 'GET',
            headers: { 'User-Agent': 'Mozilla/5.0' },
            timeout: 5000
        }, function (res) {
            resolve(res.statusCode === 200 || res.statusCode === 206 || res.statusCode === 302);
        });
        req.on('error', function () { resolve(false); });
        req.on('timeout', function () { req.destroy(); resolve(false); });
        req.end();
    });
}

// ==================== 搜索 ====================

/**
 * 搜索剧集：AppleCMS 优先 → B站补充
 * @param {string} showName - 剧名
 * @param {number} episodeNum - 集数
 * @returns {Promise<Array>} 播放源列表
 */
async function searchEpisode(showName, episodeNum) {
    console.log('[VideoSource] 搜索:', showName, '第', episodeNum, '集');
    var results = [];

    // 1. AppleCMS 搜索（并行多站）
    var cmsResults = await searchAppleCMSMulti(showName, episodeNum);
    results = results.concat(cmsResults);

    // 2. B站 搜索（并行）
    try {
        var biliResult = await bilibili.searchBilibiliEpisode(showName, episodeNum);
        if (biliResult) {
            biliResult.priority = 10; // B站优先级低于直链
            results.push(biliResult);
        }
    } catch (e) {
        console.log('[VideoSource] B站搜索失败:', e.message);
    }

    // 排序：有效的 m3u8 优先，然后 iframe
    results.sort(function (a, b) {
        return (a.priority || 5) - (b.priority || 5);
    });

    // 去重
    var seen = {};
    var unique = [];
    for (var i = 0; i < results.length; i++) {
        if (!seen[results[i].url]) {
            seen[results[i].url] = true;
            unique.push(results[i]);
        }
    }

    console.log('[VideoSource] 返回', unique.length, '个播放源');
    return unique.slice(0, 8);
}

/**
 * 多站 AppleCMS 搜索
 */
async function searchAppleCMSMulti(showName, episodeNum) {
    var results = [];

    // 并行搜索全部站点
    var sites = api.SITES;

    var promises = sites.map(function (site) {
        return api.searchVideos(site, showName)
            .then(function (videos) {
                var siteResults = [];
                for (var i = 0; i < videos.length; i++) {
                    var v = videos[i];
                    // 名称匹配
                    if (!isShowMatch(v.vod_name, showName)) continue;

                    // 解析播放地址
                    var playInfo = api.getEpisodePlayUrl(
                        v.vod_play_url || '',
                        v.vod_play_from || '',
                        episodeNum
                    );

                    if (!playInfo || !playInfo.url) continue;

                    var isM3u8 = playInfo.url.indexOf('.m3u8') !== -1;

                    siteResults.push({
                        type: 'direct',
                        url: playInfo.url,
                        title: v.vod_name + ' 第' + episodeNum + '集',
                        source: 'applecms',
                        sourceLabel: site.name + '·' + playInfo.sourceName,
                        priority: isM3u8 ? 1 : 3,
                        extra: {
                            siteName: site.name,
                            sourceName: playInfo.sourceName,
                            isM3u8: isM3u8,
                            vodId: v.vod_id,
                            vodRemarks: v.vod_remarks || '',
                            referer: site.apiUrl.replace(/\/api\.php.*$/, '')
                        }
                    });
                }
                return siteResults;
            })
            .catch(function (err) {
                console.log('[VideoSource]', site.name, '搜索失败:', err.message);
                return [];
            });
    });

    var allSiteResults = await Promise.all(promises);
    for (var j = 0; j < allSiteResults.length; j++) {
        results = results.concat(allSiteResults[j]);
    }

    // 并行验证前3个m3u8 URL（不阻塞）
    var urlsToValidate = [];
    for (var k = 0; k < Math.min(results.length, 3); k++) {
        if (results[k].type === 'direct' && results[k].extra && results[k].extra.isM3u8) {
            urlsToValidate.push(k);
        }
    }
    if (urlsToValidate.length > 0) {
        await Promise.all(urlsToValidate.map(function (idx) {
            return validateUrl(results[idx].url).then(function (valid) {
                if (!valid) {
                    results[idx]._invalid = true;
                    console.log('[VideoSource] 无效URL:', results[idx].sourceLabel, results[idx].url.substring(0, 60));
                }
            });
        }));
    }

    // 过滤无效URL
    results = results.filter(function (r) { return !r._invalid; });

    return results;
}

function isShowMatch(vodName, searchName) {
    if (!vodName || !searchName) return false;
    var v = vodName.toLowerCase().replace(/\s+/g, '');
    var s = searchName.toLowerCase().replace(/\s+/g, '');
    return v.indexOf(s) !== -1;
}

// ==================== 获取详情 ====================

/**
 * 获取剧集详情（优先精确匹配）
 */
async function getShowDetail(showName) {
    var allResults = [];

    // 搜索所有站点
    for (var i = 0; i < api.SITES.length; i++) {
        try {
            var videos = await api.searchVideos(api.SITES[i], showName);
            for (var j = 0; j < videos.length; j++) {
                if (!isShowMatch(videos[j].vod_name, showName)) continue;

                var detail = videos[j];
                var sources = api.parseAllPlaySources(
                    detail.vod_play_url || '',
                    detail.vod_play_from || ''
                );

                var epCount = sources.length > 0 ? sources[0].count : 0;

                allResults.push({
                    id: detail.vod_id,
                    name: detail.vod_name,
                    image: detail.vod_pic || '',
                    summary: (detail.vod_content || detail.vod_blurb || '').replace(/<[^>]*>/g, ''),
                    genres: (detail.vod_class || detail.type_name || '').split(/[,，]/),
                    rating: parseFloat(detail.vod_douban_score) || parseFloat(detail.vod_score) || null,
                    year: detail.vod_year || '',
                    area: detail.vod_area || '',
                    remarks: detail.vod_remarks || '',
                    totalEpisodes: epCount,
                    playSources: sources,
                    siteName: api.SITES[i].name,
                    _score: (detail.vod_name.trim() === showName.trim() ? 100 : 50) + epCount
                });
            }
        } catch (e) { /* next site */ }
    }

    // 排序：精确匹配+集数多的优先
    allResults.sort(function (a, b) { return b._score - a._score; });

    return allResults.length > 0 ? allResults[0] : null;
}

// ==================== 获取首页数据 ====================

/**
 * 获取首页视频列表
 */
async function getHomeFeed() {
    try {
        var homeData = await api.getHomeData();
        if (!homeData.site) return { categories: [], videos: [] };

        return {
            categories: homeData.categories,
            videos: homeData.videos.map(formatVideoItem),
            total: homeData.total,
            siteName: homeData.site.name
        };
    } catch (e) {
        console.log('[VideoSource] 首页获取失败:', e.message);
        return { categories: [], videos: [] };
    }
}

/**
 * 获取分类视频列表
 */
async function getCategoryVideos(categoryId, page) {
    try {
        var homeData = await api.getHomeData();
        if (!homeData.site) return { videos: [], total: 0 };

        var result = await api.getVideoList(homeData.site, categoryId, page || 1);
        return {
            videos: result.list.map(formatVideoItem),
            total: result.total,
            pagecount: result.pagecount,
            categories: result.class || []
        };
    } catch (e) {
        return { videos: [], total: 0 };
    }
}

function formatVideoItem(item) {
    return {
        id: item.vod_id,
        name: item.vod_name || '',
        image: item.vod_pic || '',
        genres: (item.type_name || '').split(/[,，]/),
        rating: parseFloat(item.vod_douban_score) || parseFloat(item.vod_score) || null,
        year: item.vod_year || '',
        remarks: item.vod_remarks || '',
        typeName: item.type_name || '',
        typeId: item.type_id || 0
    };
}

module.exports = {
    searchEpisode: searchEpisode,
    getShowDetail: getShowDetail,
    getHomeFeed: getHomeFeed,
    getCategoryVideos: getCategoryVideos,
    validateUrl: validateUrl
};
