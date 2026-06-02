// poster-fetcher.js — 影视海报爬取模块
// 使用 Microsoft Edge 浏览器，从 Bing 图片搜索获取海报 URL
// 运行在 Electron 主进程（Node.js 环境）

const fs = require('fs');
const path = require('path');

// puppeteer-core 是 ESM 模块，需要动态 import
let puppeteerModule = null;

async function getPuppeteer() {
    if (!puppeteerModule) {
        puppeteerModule = await import('puppeteer-core');
    }
    return puppeteerModule;
}

// Edge 浏览器路径
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

// 海报缓存文件
var CACHE_FILE = path.join(__dirname, '..', 'downloads', '_poster_cache.json');
// 海报本地存储目录
var POSTER_DIR = path.join(__dirname, '..', 'downloads', 'posters');

// 海报缓存 { "showName::year": "imageUrl", ... }
var posterCache = {};

// 是否正在运行
var isRunning = false;
var shouldStop = false;

// ==================== 缓存管理 ====================

function loadCache() {
    try {
        if (fs.existsSync(CACHE_FILE)) {
            posterCache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'));
            console.log('[海报] 缓存已加载:', Object.keys(posterCache).length, '条');
        }
    } catch (e) {
        posterCache = {};
    }
}

function saveCache() {
    try {
        var dir = path.dirname(CACHE_FILE);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(CACHE_FILE, JSON.stringify(posterCache, null, 2), 'utf-8');
    } catch (e) {
        console.log('[海报] 缓存保存失败:', e.message);
    }
}

function getCacheKey(showName, year) {
    return (showName || '') + '::' + (year || '');
}

function getCachedPoster(showName, year) {
    return posterCache[getCacheKey(showName, year)] || null;
}

function setCachedPoster(showName, year, url) {
    if (url) {
        posterCache[getCacheKey(showName, year)] = url;
        // 异步下载到本地文件夹
        downloadToLocal(showName, year, url);
    }
}

// URL 解析（Node.js url 模块）
var urlModule = require('url');

// 异步下载海报到本地文件夹
function downloadToLocal(showName, year, url, _redirectCount) {
    if (!url || !url.startsWith('http')) return;
    var redirectCount = _redirectCount || 0;
    if (redirectCount > 5) return; // 防止重定向死循环

    var cacheKey = getCacheKey(showName, year);
    try {
        var safeName = cacheKey.replace(/[<>:"/\\|?*]/g, '_').replace(/\s+/g, '_').substring(0, 80);
        var filePath = path.join(POSTER_DIR, safeName + '.jpg');
        if (fs.existsSync(filePath)) {
            // 检查文件是否有效（非 0 字节）
            try {
                var stat = fs.statSync(filePath);
                if (stat.size > 0) {
                    var localUrl = 'file:///' + filePath.replace(/\\/g, '/');
                    if (posterCache[cacheKey] !== localUrl) {
                        posterCache[cacheKey] = localUrl;
                        saveCache();
                    }
                    return;
                } else {
                    // 0 字节文件，删除后重新下载
                    fs.unlinkSync(filePath);
                }
            } catch (e) {
                fs.unlinkSync(filePath);
            }
        }
        if (!fs.existsSync(POSTER_DIR)) fs.mkdirSync(POSTER_DIR, { recursive: true });

        var parsedUrl = urlModule.parse(url);
        var isHttps = parsedUrl.protocol === 'https:';
        var transport = isHttps ? require('https') : require('http');

        var reqOptions = {
            hostname: parsedUrl.hostname,
            path: parsedUrl.path,
            timeout: 15000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Referer': parsedUrl.protocol + '//' + parsedUrl.hostname + '/',
                'Accept': 'image/avif,image/webp,image/*,*/*;q=0.8'
            }
        };

        var file = fs.createWriteStream(filePath);
        var request = transport.get(reqOptions, function (res) {
            if (res.statusCode === 301 || res.statusCode === 302 || res.statusCode === 307 || res.statusCode === 308) {
                file.close();
                // resolve 相对路径的重定向 URL
                var redirectUrl = urlModule.resolve(url, res.headers.location);
                downloadToLocal(showName, year, redirectUrl, redirectCount + 1);
                return;
            }
            if (res.statusCode === 200) {
                res.pipe(file);
                file.on('finish', function () {
                    file.close();
                    // 只有非空文件才更新缓存
                    try {
                        var fileStat = fs.statSync(filePath);
                        if (fileStat.size > 0) {
                            var localPath = 'file:///' + filePath.replace(/\\/g, '/');
                            posterCache[cacheKey] = localPath;
                            saveCache();
                        } else {
                            fs.unlinkSync(filePath);
                        }
                    } catch (e2) {}
                });
                file.on('error', function (err) {
                    file.close();
                    try { fs.unlinkSync(filePath); } catch (e3) {}
                });
            } else {
                file.close();
                try { fs.unlinkSync(filePath); } catch (e3) {}
            }
        });
        request.on('error', function (err) {
            file.close();
            try { fs.unlinkSync(filePath); } catch (e4) {}
        });
        request.on('timeout', function () {
            request.destroy();
            file.close();
            try { fs.unlinkSync(filePath); } catch (e5) {}
        });
    } catch (e) {
        // 下载失败不影响主流程，缓存中保留远程 URL 作为兜底
    }
}

// ==================== 浏览器实例 ====================

var browser = null;

async function getBrowser() {
    if (browser && browser.connected) return browser;
    console.log('[海报] 启动 Edge 浏览器...');
    var puppeteer = await getPuppeteer();
    browser = await puppeteer.launch({
        headless: true,
        executablePath: EDGE_PATH,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-gpu',
            '--disable-extensions',
            '--disable-background-networking',
            '--mute-audio'
        ]
    });
    return browser;
}

async function closeBrowser() {
    if (browser) {
        try { await browser.close(); } catch (e) {}
        browser = null;
        console.log('[海报] 浏览器已关闭');
    }
}

// ==================== 海报搜索 ====================

/**
 * 从 Bing 图片搜索获取单部剧集的封面图 URL
 * @param {string} showName - 剧名
 * @param {string} year - 年份
 * @returns {Promise<string|null>} 海报图片 URL
 */
async function fetchPosterUrl(showName, year) {
    // 先检查缓存
    var cached = getCachedPoster(showName, year);
    if (cached) return cached;

    var query = encodeURIComponent((showName || '') + ' ' + (year || '') + ' 豆瓣 电影海报');
    var searchUrl = 'https://www.bing.com/images/search?q=' + query + '&form=HDRSC2&first=1&qft=+filterui:imagesize-medium';

    var page = null;
    try {
        var browserInstance = await getBrowser();
        page = await browserInstance.newPage();

        // 设置 User-Agent 模拟正常浏览器
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0');
        await page.setViewport({ width: 1366, height: 768 });

        // 禁止加载不必要的资源，加速搜索
        await page.setRequestInterception(true);
        page.on('request', function (req) {
            var type = req.resourceType();
            if (type === 'image' || type === 'document' || type === 'xhr' || type === 'fetch') {
                req.continue();
            } else {
                req.abort();
            }
        });

        // 导航到搜索结果
        await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });

        // 等待图片加载
        await page.waitForSelector('.iusc', { timeout: 8000 }).catch(function () {});

        // 提取图片 URL（从 Bing 的 m 属性中解析）
        var imageUrls = await page.evaluate(function () {
            var urls = [];
            // Bing 图片搜索结果中的图片元素
            var imgElements = document.querySelectorAll('.iusc');
            for (var i = 0; i < Math.min(imgElements.length, 10); i++) {
                try {
                    var m = imgElements[i].getAttribute('m');
                    if (m) {
                        var parsed = JSON.parse(m);
                        if (parsed.murl) {
                            urls.push(parsed.murl);
                        }
                    }
                } catch (e) {}
            }
            // 备用：直接从 img 标签获取
            if (urls.length === 0) {
                var imgs = document.querySelectorAll('img.mimg');
                for (var j = 0; j < Math.min(imgs.length, 10); j++) {
                    var src = imgs[j].getAttribute('src') || imgs[j].getAttribute('data-src');
                    if (src && src.indexOf('http') === 0 && src.indexOf('bing.com') === -1) {
                        urls.push(src);
                    }
                }
            }
            return urls;
        });

        await page.close();

        // 过滤出有效的海报 URL（优先尺寸较大的图片）
        // Bing 通常会返回缩略图 URL，真实图片在 murl 字段
        if (imageUrls.length > 0) {
            // 过滤掉太小的图片和无关格式
            var validUrls = imageUrls.filter(function (url) {
                var lower = url.toLowerCase();
                return lower.indexOf('http') === 0
                    && lower.indexOf('favicon') === -1
                    && lower.indexOf('icon') === -1
                    && lower.indexOf('logo') === -1
                    && lower.indexOf('avatar') === -1;
            });
            // 豆瓣图片排最前（豆瓣海报=官方标准海报）
            validUrls.sort(function (a, b) {
                var aDouban = a.indexOf('douban') !== -1 ? 0 : 1;
                var bDouban = b.indexOf('douban') !== -1 ? 0 : 1;
                return aDouban - bDouban;
            });
            if (validUrls.length > 0) {
                var url = validUrls[0];
                // 保存到缓存
                setCachedPoster(showName, year, url);
                saveCache();
                console.log('[海报] ✓', showName, year, url.substring(0, 60) + '...');
                return url;
            }
        }

        console.log('[海报] ✗', showName, year, '未找到海报');
        return null;

    } catch (e) {
        console.log('[海报] 搜索失败:', showName, e.message);
        if (page) {
            try { await page.close(); } catch (e2) {}
        }
        return null;
    }
}

/**
 * 批量获取海报（限速处理，避免被 Bing 封禁）
 * @param {Array} shows - [{name, year}] 剧集列表
 * @param {Function} onProgress - 进度回调 (current, total, showName, imageUrl)
 * @param {number} delayMs - 每次搜索间隔
 * @returns {Promise<Object>} {name::year: url, ...}
 */
async function batchFetchPosters(shows, onProgress, delayMs) {
    if (isRunning) {
        console.log('[海报] 已有任务在运行');
        return {};
    }

    isRunning = true;
    shouldStop = false;
    loadCache();

    var results = {};
    var total = shows.length;
    var delay = delayMs || 3000; // 默认 3 秒间隔

    console.log('[海报] 开始批量获取，共 ' + total + ' 部，间隔 ' + delay + 'ms');

    for (var i = 0; i < total; i++) {
        if (shouldStop) {
            console.log('[海报] 任务被中止');
            break;
        }

        var show = shows[i];
        var url = await fetchPosterUrl(show.name, show.year);

        if (url) {
            results[getCacheKey(show.name, show.year)] = url;
        }

        if (onProgress) {
            onProgress(i + 1, total, show.name, url);
        }

        // 限速延迟
        if (i < total - 1 && !shouldStop) {
            await sleep(delay);
        }
    }

    isRunning = false;
    saveCache();
    console.log('[海报] 批量获取完成，成功 ' + Object.keys(results).length + '/' + total);
    return results;
}

/**
 * 为 year-catalog 的剧集列表补充海报
 * @param {Array} catalogItems - 目录条目 [{name, year, ...}]
 * @param {Function} onProgress - 进度回调
 * @returns {Promise<Array>} 补充了 image 字段的条目列表
 */
async function enrichCatalogWithPosters(catalogItems, onProgress) {
    loadCache();

    var total = catalogItems.length;
    var enriched = [];

    for (var i = 0; i < total; i++) {
        var item = Object.assign({}, catalogItems[i]);
        var cacheKey = getCacheKey(item.name, item.year);

        // 如果已有缓存，使用缓存
        if (posterCache[cacheKey]) {
            item.image = posterCache[cacheKey];
        }

        enriched.push(item);

        if (onProgress) {
            onProgress(i + 1, total, item.name, item.image || null);
        }
    }

    return enriched;
}

/**
 * 停止批量任务
 */
function stop() {
    shouldStop = true;
    isRunning = false;
}

function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

/**
 * 获取当前缓存统计
 */
function getCacheStats() {
    var keys = Object.keys(posterCache);
    var localCount = 0;
    var remoteCount = 0;
    keys.forEach(function (k) {
        if (posterCache[k] && posterCache[k].indexOf('file://') === 0) localCount++;
        else remoteCount++;
    });
    return {
        totalCached: keys.length,
        localCount: localCount,
        remoteCount: remoteCount,
        isRunning: isRunning
    };
}

/**
 * 将缓存中的远程 URL 批量下载到本地
 * 只处理尚未本地化的海报
 */
async function localizeAllPosters(delayMs) {
    loadCache();
    var delay = delayMs || 2000;
    var keys = Object.keys(posterCache);
    var toDownload = [];

    for (var i = 0; i < keys.length; i++) {
        var url = posterCache[keys[i]];
        if (url && url.indexOf('file://') !== 0 && url.indexOf('http') === 0) {
            // 解析 key: "showName::year"
            var parts = keys[i].split('::');
            toDownload.push({ key: keys[i], name: parts[0], year: parts[1] || '', url: url });
        }
    }

    if (toDownload.length === 0) {
        console.log('[海报] 所有海报已本地化');
        return { total: 0, downloaded: 0 };
    }

    console.log('[海报] 开始本地化 ' + toDownload.length + ' 张海报...');
    var downloaded = 0;

    for (var j = 0; j < toDownload.length; j++) {
        var item = toDownload[j];
        // 检查是否已经下载了
        var safeName = item.key.replace(/[<>:"/\\|?*]/g, '_').replace(/\s+/g, '_').substring(0, 80);
        var filePath = path.join(POSTER_DIR, safeName + '.jpg');
        if (fs.existsSync(filePath)) {
            try {
                var stat = fs.statSync(filePath);
                if (stat.size > 0) {
                    posterCache[item.key] = 'file:///' + filePath.replace(/\\/g, '/');
                    downloaded++;
                    continue;
                } else {
                    fs.unlinkSync(filePath); // 0 字节，重新下载
                }
            } catch (e) {
                fs.unlinkSync(filePath);
            }
        }

        downloadToLocal(item.name, item.year, item.url);
        // downloadToLocal 是异步的，但不阻塞
        downloaded++;

        if (j % 10 === 0 && j > 0) {
            console.log('[海报] 本地化进度: ' + j + '/' + toDownload.length);
        }

        if (j < toDownload.length - 1) {
            await sleep(delay);
        }
    }

    saveCache();
    console.log('[海报] 本地化完成: ' + downloaded + '/' + toDownload.length);
    return { total: toDownload.length, downloaded: downloaded };
}

// 初始化加载缓存
loadCache();

module.exports = {
    fetchPosterUrl: fetchPosterUrl,
    batchFetchPosters: batchFetchPosters,
    enrichCatalogWithPosters: enrichCatalogWithPosters,
    getCachedPoster: getCachedPoster,
    getCacheStats: getCacheStats,
    localizeAllPosters: localizeAllPosters,
    closeBrowser: closeBrowser,
    stop: stop
};
