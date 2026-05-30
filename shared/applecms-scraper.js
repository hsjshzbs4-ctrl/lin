// applecms-scraper.js - AppleCMS V10 聚合站搜索模块
// 职责：搜索多个 AppleCMS V10 资源站，提取 m3u8/mp4 直链
// 运行在 Electron 主进程（Node.js 环境）

const https = require('https');
const http = require('http');

/**
 * AppleCMS 资源站点列表
 * 每个站点包含：name(名称), apiUrl(API基础URL), priority(优先级)
 * 优先级数字越小越优先
 */
var APPLE_CMS_SITES = [
    {
        name: '360资源',
        apiUrl: 'https://360zy.com/api.php/provide/vod/',
        priority: 1
    },
    {
        name: '量子资源',
        apiUrl: 'https://cj.lziapi.com/api.php/provide/vod/',
        priority: 5
    },
    {
        name: '非凡资源',
        apiUrl: 'https://www.feisuzyapi.com/api.php/provide/vod/',
        priority: 6
    },
    {
        name: '樱花资源',
        apiUrl: 'https://www.yinghuacd.com/api.php/provide/vod/',
        priority: 7
    },
    {
        name: '6080资源',
        apiUrl: 'https://www.6080api.com/api.php/provide/vod/',
        priority: 8
    },
    {
        name: '高清资源',
        apiUrl: 'https://api.qianxing.vip/api.php/provide/vod/',
        priority: 6
    }
];

/**
 * 通用 HTTP/HTTPS GET 请求
 * @param {string} url - 请求URL
 * @param {Object} options - 选项 { timeout, headers }
 * @returns {Promise<{status: number, body: string}>}
 */
function httpGet(url, options) {
    return new Promise(function (resolve, reject) {
        var urlObj = new URL(url);
        var transport = urlObj.protocol === 'https:' ? https : http;
        var timeout = options.timeout || 8000;

        var reqOptions = {
            hostname: urlObj.hostname,
            path: urlObj.pathname + urlObj.search,
            method: 'GET',
            headers: Object.assign({
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/json, text/plain, */*'
            }, options.headers || {}),
            timeout: timeout
        };

        var req = transport.request(reqOptions, function (res) {
            // 重定向
            if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                httpGet(res.headers.location, options).then(resolve).catch(reject);
                return;
            }
            var chunks = [];
            res.on('data', function (chunk) { chunks.push(chunk); });
            res.on('end', function () {
                resolve({
                    status: res.statusCode,
                    body: Buffer.concat(chunks).toString('utf-8')
                });
            });
        });

        req.on('error', function (err) { reject(err); });
        req.on('timeout', function () { req.destroy(); reject(new Error('请求超时')); });
        req.end();
    });
}

/**
 * 搜索单个 AppleCMS 站点
 * @param {Object} site - 站点定义 { name, apiUrl, priority }
 * @param {string} keyword - 搜索关键词
 * @returns {Promise<Array>} 搜索结果列表
 */
async function searchSingleSite(site, keyword) {
    var url = site.apiUrl + '?ac=videolist&wd=' + encodeURIComponent(keyword) + '&page=1';
    console.log('[AppleCMS] 搜索', site.name + ':', keyword);

    var resp = await httpGet(url, { timeout: 8000 });

    if (resp.status !== 200) {
        console.log('[AppleCMS]', site.name, 'HTTP状态:', resp.status);
        return [];
    }

    try {
        var data = JSON.parse(resp.body);
    } catch (e) {
        console.log('[AppleCMS]', site.name, 'JSON解析失败');
        return [];
    }

    // AppleCMS 返回格式: { code: 1, msg: "成功", page: 1, pagecount: 1, limit: 20, total: N, list: [...] }
    if (data.code !== 1 || !data.list || data.list.length === 0) {
        console.log('[AppleCMS]', site.name, '无结果, code:', data.code);
        return [];
    }

    console.log('[AppleCMS]', site.name, '找到', data.list.length, '个结果');

    var results = [];
    for (var i = 0; i < data.list.length; i++) {
        var item = data.list[i];
        results.push({
            vod_id: item.vod_id || '',
            vod_name: item.vod_name || '',
            vod_pic: item.vod_pic || '',
            vod_play_from: item.vod_play_from || '',
            vod_play_url: item.vod_play_url || '',
            vod_remarks: item.vod_remarks || '',
            vod_year: item.vod_year || '',
            siteName: site.name,
            sitePriority: site.priority
        });
    }

    return results;
}

/**
 * 解析 AppleCMS 的 vod_play_url 字段
 * 支持多源格式：
 *   vod_play_from: "liangzi$$$lzm3u8"  — 用$$$分隔不同播放源
 *   vod_play_url:  "第1集$url1#第2集$url2$$$第1集$m3u8_1#第2集$m3u8_2"
 * 单个源格式：
 *   "第1集$https://xxx.com/1.m3u8#第2集$https://xxx.com/2.m3u8"
 * @param {string} playUrl - vod_play_url 原始字符串
 * @returns {Array} [ { episodeNumber: number, label: string, url: string } ]
 */
function parseVodPlayUrl(playUrl) {
    if (!playUrl) return [];

    // 先按 $$$ 分隔不同的播放源组
    var sourceGroups = playUrl.split('$$$');
    var bestEpisodes = [];
    var bestScore = -1;

    for (var g = 0; g < sourceGroups.length; g++) {
        var group = sourceGroups[g].trim();
        if (!group) continue;

        var episodes = [];
        var m3u8Count = 0;
        var mp4Count = 0;
        var shareCount = 0;

        // 按 # 分割每个分集
        var segments = group.split('#');

        for (var i = 0; i < segments.length; i++) {
            var seg = segments[i].trim();
            if (!seg) continue;

            // 按 $ 分割标签和URL（注意URL内可能含$，所以取第一个$的位置）
            var dollarIdx = seg.indexOf('$');
            if (dollarIdx === -1) continue;

            var label = seg.substring(0, dollarIdx).trim();
            var url = seg.substring(dollarIdx + 1).trim();

            if (!url || !isVideoUrl(url)) continue;

            // 提取集数
            var epNum = extractEpisodeNumber(label);

            // 统计URL类型
            if (url.indexOf('.m3u8') !== -1) m3u8Count++;
            else if (url.indexOf('.mp4') !== -1) mp4Count++;
            else if (url.indexOf('/share/') !== -1) shareCount++;

            episodes.push({
                episodeNumber: epNum,
                label: label,
                url: url
            });
        }

        // 评分：优先选m3u8/mp4直链多的组
        var score = m3u8Count * 10 + mp4Count * 5 - shareCount * 10;
        if (episodes.length > 0 && score > bestScore) {
            bestScore = score;
            bestEpisodes = episodes;
        }
    }

    return bestEpisodes;
}

/**
 * 检查 URL 是否是视频链接（排除分享页、图片等）
 */
function isVideoUrl(url) {
    if (!url) return false;
    var lower = url.toLowerCase();
    // 排除明显的非视频URL
    if (lower.indexOf('.jpg') !== -1 || lower.indexOf('.png') !== -1) return false;
    if (lower.indexOf('.gif') !== -1 || lower.indexOf('.webp') !== -1) return false;
    if (lower.indexOf('/share/') !== -1 && lower.indexOf('.m3u8') === -1) return false;
    // 必须含 http 或相对路径以 / 开头
    if (lower.indexOf('http') === 0 || lower.indexOf('/') === 0) return true;
    // 看起来像域名路径
    if (lower.indexOf('.com') !== -1 || lower.indexOf('.net') !== -1 || lower.indexOf('.cn') !== -1) return true;
    return false;
}

/**
 * 从标签中提取集数
 * 支持: "第1集", "E01", "EP01", "01", "1"
 * @param {string} label
 * @returns {number} 集数，无法提取返回 0
 */
function extractEpisodeNumber(label) {
    if (!label) return 0;

    // 中文格式: "第X集"
    var cnMatch = label.match(/第\s*(\d+)\s*[集话回]/);
    if (cnMatch) return parseInt(cnMatch[1], 10);

    // 英文格式: "EXX" / "EPXX"
    var enMatch = label.match(/[Ee][Pp]?\s*(\d+)/);
    if (enMatch) return parseInt(enMatch[1], 10);

    // 纯数字
    var numMatch = label.match(/(\d+)/);
    if (numMatch) return parseInt(numMatch[1], 10);

    return 0;
}

/**
 * 从解析好的播放列表中匹配指定集数
 * @param {Array} episodes - parseVodPlayUrl 的返回结果
 * @param {number} targetEpisode - 目标集数
 * @returns {string|null} 匹配到的播放URL
 */
function matchEpisodeFromPlayUrl(episodes, targetEpisode) {
    if (!episodes || episodes.length === 0) return null;

    // 精确匹配
    for (var i = 0; i < episodes.length; i++) {
        if (episodes[i].episodeNumber === targetEpisode) {
            return episodes[i].url;
        }
    }

    // 如果所有集数都没有解析出数字，返回第一个（兜底）
    var allZero = true;
    for (var j = 0; j < episodes.length; j++) {
        if (episodes[j].episodeNumber !== 0) {
            allZero = false;
            break;
        }
    }
    if (allZero && episodes.length >= targetEpisode) {
        return episodes[targetEpisode - 1].url;
    }

    return null;
}

/**
 * 判断剧名是否匹配搜索关键词
 * @param {string} itemName - CMS返回的剧名
 * @param {string} keyword - 搜索关键词（剧名）
 * @returns {boolean}
 */
function isNameMatch(itemName, keyword) {
    if (!itemName || !keyword) return false;
    var cleanItem = itemName.toLowerCase().replace(/\s+/g, '');
    var cleanKey = keyword.toLowerCase().replace(/\s+/g, '');
    return cleanItem.indexOf(cleanKey) !== -1;
}

/**
 * 搜索所有 AppleCMS 站点
 * @param {string} showName - 剧名
 * @param {number} episodeNum - 目标集数
 * @returns {Promise<Array>} 统一结果格式的播放源列表
 */
async function searchAppleCMS(showName, episodeNum) {
    console.log('[AppleCMS] 开始多站搜索:', showName, '第', episodeNum, '集');

    // 并行搜索所有站点
    var searchPromises = APPLE_CMS_SITES.map(function (site) {
        return searchSingleSite(site, showName)
            .then(function (items) {
                return { site: site, items: items };
            })
            .catch(function (err) {
                console.log('[AppleCMS]', site.name, '搜索失败:', err.message);
                return { site: site, items: [] };
            });
    });

    var allSiteResults;
    try {
        // 使用 Promise.any 的等价逻辑：等第一个有结果的
        var timeoutPromise = new Promise(function (resolve) {
            setTimeout(function () { resolve([]); }, 6000);
        });

        allSiteResults = await Promise.race([
            Promise.all(searchPromises),
            timeoutPromise.then(function () { return []; })
        ]);

        // 如果超时返回空，再等一下看有没有结果
        if (!allSiteResults || allSiteResults.length === 0) {
            allSiteResults = await Promise.all(searchPromises);
        }
    } catch (e) {
        console.log('[AppleCMS] 搜索异常:', e.message);
        allSiteResults = [];
    }

    var sources = [];

    for (var i = 0; i < allSiteResults.length; i++) {
        var siteResult = allSiteResults[i];
        if (!siteResult || !siteResult.items || siteResult.items.length === 0) continue;

        var site = siteResult.site;

        for (var j = 0; j < siteResult.items.length; j++) {
            var item = siteResult.items[j];

            // 检查剧名是否匹配
            if (!isNameMatch(item.vod_name, showName)) {
                continue;
            }

            // 解析播放地址
            var episodes = parseVodPlayUrl(item.vod_play_url);
            if (episodes.length === 0) continue;

            // 匹配集数
            var playUrl = matchEpisodeFromPlayUrl(episodes, episodeNum);
            if (!playUrl) continue;

            var isM3u8 = playUrl.indexOf('.m3u8') !== -1 || playUrl.indexOf('m3u8') !== -1;

            sources.push({
                type: 'direct',
                url: playUrl,
                title: item.vod_name + ' 第' + episodeNum + '集',
                source: 'applecms',
                sourceLabel: site.name,
                priority: site.priority,
                extra: {
                    siteName: site.name,
                    isM3u8: isM3u8,
                    vodPic: item.vod_pic || '',
                    vodYear: item.vod_year || '',
                    referer: site.apiUrl.replace(/\/api\.php\/provide\/vod\/?$/, '')
                }
            });

            console.log('[AppleCMS]', site.name, '匹配到:', playUrl.substring(0, 80));
        }
    }

    // 快速验证：检查每个站点的一个URL是否可达
    var validatedSites = {};
    for (var s = 0; s < sources.length; s++) {
        var siteName = sources[s].sourceLabel;
        if (validatedSites[siteName] !== undefined) continue;

        var isValid = await quickValidateUrl(sources[s].url);
        validatedSites[siteName] = isValid;
        if (!isValid) {
            console.log('[AppleCMS]', siteName, '链接无效，跳过该站点全部结果');
        } else {
            console.log('[AppleCMS]', siteName, '链接有效 ✅');
        }
    }

    // 过滤：只保留已验证站点或未验证的低优先级站点（让前端自行判断）
    var filteredSources = [];
    for (var f = 0; f < sources.length; f++) {
        var sn = sources[f].sourceLabel;
        // 已验证的站点：只保留有效的
        if (validatedSites[sn] === false) continue;
        filteredSources.push(sources[f]);
    }

    // 按优先级排序
    filteredSources.sort(function (a, b) { return a.priority - b.priority; });

    // URL 去重
    var seenUrls = {};
    var uniqueSources = [];
    for (var k = 0; k < filteredSources.length; k++) {
        if (!seenUrls[filteredSources[k].url]) {
            seenUrls[filteredSources[k].url] = true;
            uniqueSources.push(filteredSources[k]);
        }
    }

    console.log('[AppleCMS] 验证后剩余', uniqueSources.length, '个可用播放源');
    return uniqueSources;
}

/**
 * 快速验证 URL 是否可访问（GET 请求，只读前几个字节）
 */
function quickValidateUrl(url) {
    return new Promise(function (resolve) {
        var urlObj;
        try {
            urlObj = new URL(url);
        } catch (e) {
            resolve(false);
            return;
        }

        var transport = urlObj.protocol === 'https:' ? https : http;
        var req = transport.request({
            hostname: urlObj.hostname,
            path: urlObj.pathname + urlObj.search,
            method: 'GET',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Range': 'bytes=0-128'
            },
            timeout: 5000
        }, function (res) {
            // 200/206/302 都算有效
            resolve(res.statusCode === 200 || res.statusCode === 206 || res.statusCode === 302 || res.statusCode === 301);
        });

        req.on('error', function () { resolve(false); });
        req.on('timeout', function () { req.destroy(); resolve(false); });
        req.end();
    });
}

module.exports = {
    APPLE_CMS_SITES: APPLE_CMS_SITES,
    searchSingleSite: searchSingleSite,
    searchAppleCMS: searchAppleCMS,
    parseVodPlayUrl: parseVodPlayUrl,
    matchEpisodeFromPlayUrl: matchEpisodeFromPlayUrl,
    httpGet: httpGet
};
