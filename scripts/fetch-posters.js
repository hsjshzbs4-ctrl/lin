// fetch-posters.js — 独立海报获取脚本
// 用法: node fetch-posters.js
// 从 year-catalog + anime-catalog 读取所有剧集，用 Edge 搜索 Bing 获取海报

const path = require('path');
const fs = require('fs');

// 动态加载目录数据
const CATALOG_DIR = path.join(__dirname, 'shared');

// Edge 路径
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

// 海报缓存
const CACHE_FILE = path.join(__dirname, 'downloads', '_poster_cache.json');
let posterCache = {};

function loadCache() {
    try {
        if (fs.existsSync(CACHE_FILE)) {
            posterCache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'));
            console.log('已加载缓存:', Object.keys(posterCache).length, '条');
        }
    } catch (e) { posterCache = {}; }
    return posterCache;
}

function saveCache() {
    var dir = path.dirname(CACHE_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(CACHE_FILE, JSON.stringify(posterCache, null, 2), 'utf-8');
    console.log('缓存已保存:', Object.keys(posterCache).length, '条');
}

// 收集所有剧集
function getAllShows() {
    var shows = [];
    var seen = {};

    function addShow(name, year) {
        var key = name + '::' + year;
        if (!seen[key] && name) {
            seen[key] = true;
            shows.push({ name: name, year: year || '' });
        }
    }

    // 1. year-catalog.js
    try {
        var yearCatalog = require(CATALOG_DIR + '/year-catalog.js');
        var types = ['tv', 'movie', 'anime'];
        for (var t = 0; t < types.length; t++) {
            var cat = yearCatalog.CATALOG[types[t]];
            if (!cat) continue;
            var subs = Object.keys(cat);
            for (var s = 0; s < subs.length; s++) {
                var items = cat[subs[s]];
                if (Array.isArray(items)) {
                    for (var i = 0; i < items.length; i++) {
                        addShow(items[i].name, items[i].year);
                    }
                }
            }
        }
    } catch (e) {
        console.log('year-catalog 加载失败:', e.message);
    }

    // 2. anime-catalog.js
    try {
        var animeCatalog = require(CATALOG_DIR + '/anime-catalog.js');
        var allAnime = animeCatalog.getAll ? animeCatalog.getAll() : [];
        for (var a = 0; a < allAnime.length; a++) {
            addShow(allAnime[a].name, allAnime[a].year);
        }
    } catch (e) {
        console.log('anime-catalog 加载失败:', e.message);
    }

    // 3. jp-movie-catalog.json
    try {
        var jpMovies = require('./jp-movie-catalog.json');
        for (var j = 0; j < jpMovies.length; j++) {
            addShow(jpMovies[j].name, jpMovies[j].year);
        }
    } catch (e) {}

    // 4. kr-movie-catalog.json
    try {
        var krMovies = require('./kr-movie-catalog.json');
        for (var k = 0; k < krMovies.length; k++) {
            addShow(krMovies[k].name, krMovies[k].year);
        }
    } catch (e) {}

    return shows;
}

// 爬取单张海报
async function fetchOnePoster(page, showName, year) {
    var cacheKey = showName + '::' + (year || '');
    if (posterCache[cacheKey]) return posterCache[cacheKey];

    var query = encodeURIComponent((showName || '') + ' ' + (year || '') + ' 豆瓣 电影海报');
    var searchUrl = 'https://www.bing.com/images/search?q=' + query + '&form=HDRSC2&first=1&qft=+filterui:imagesize-medium';

    try {
        await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
        await page.waitForSelector('.iusc', { timeout: 6000 }).catch(function () {});

        var imageUrls = await page.evaluate(function () {
            var urls = [];
            var elements = document.querySelectorAll('.iusc');
            for (var i = 0; i < Math.min(elements.length, 10); i++) {
                try {
                    var m = elements[i].getAttribute('m');
                    if (m) {
                        var parsed = JSON.parse(m);
                        if (parsed.murl) urls.push(parsed.murl);
                    }
                } catch (e) {}
            }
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

        if (imageUrls.length > 0) {
            // 豆瓣图片排最前
            imageUrls.sort(function (a, b) {
                var aDouban = a.indexOf('douban') !== -1 ? 0 : 1;
                var bDouban = b.indexOf('douban') !== -1 ? 0 : 1;
                return aDouban - bDouban;
            });
            var url = imageUrls[0];
            posterCache[cacheKey] = url;
            saveCache();
            return url;
        }
        return null;
    } catch (e) {
        return null;
    }
}

// 主程序
async function main() {
    console.log('\n=== 影视海报批量获取 ===\n');

    loadCache();
    var shows = getAllShows();
    console.log('共发现 ' + shows.length + ' 部影视作品');

    // 筛选需要获取海报的
    var needFetch = [];
    for (var i = 0; i < shows.length; i++) {
        var key = shows[i].name + '::' + (shows[i].year || '');
        if (!posterCache[key]) {
            needFetch.push(shows[i]);
        }
    }

    console.log('需要获取: ' + needFetch.length + ' 部');
    console.log('已缓存: ' + (shows.length - needFetch.length) + ' 部\n');

    if (needFetch.length === 0) {
        console.log('✅ 所有海报已缓存，无需获取');
        return;
    }

    // 启动 Edge 浏览器
    console.log('启动 Edge 浏览器...');
    var puppeteer = await import('puppeteer-core');
    var browser = await puppeteer.default.launch({
        headless: true,
        executablePath: EDGE_PATH,
        args: [
            '--no-sandbox', '--disable-setuid-sandbox',
            '--disable-dev-shm-usage', '--disable-gpu',
            '--disable-extensions', '--mute-audio'
        ]
    });

    var page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0');
    await page.setViewport({ width: 1366, height: 768 });

    // 禁止不必要的资源加载
    await page.setRequestInterception(true);
    page.on('request', function (req) {
        var type = req.resourceType();
        if (type === 'image' || type === 'document' || type === 'xhr' || type === 'fetch') {
            req.continue();
        } else {
            req.abort();
        }
    });

    var success = 0;
    var fail = 0;
    var startTime = Date.now();

    for (var i = 0; i < needFetch.length; i++) {
        var show = needFetch[i];
        var url = await fetchOnePoster(page, show.name, show.year);

        if (url) {
            success++;
            process.stdout.write('\r✅ [' + (i + 1) + '/' + needFetch.length + '] ' +
                (success + fail) + '完成 ' + success + '成功 ' + fail + '失败 — ' + show.name);
        } else {
            fail++;
            process.stdout.write('\r❌ [' + (i + 1) + '/' + needFetch.length + '] ' +
                (success + fail) + '完成 ' + success + '成功 ' + fail + '失败 — ' + show.name);
        }

        // 间隔 2 秒避免被 Bing 封
        if (i < needFetch.length - 1) {
            await new Promise(function (r) { setTimeout(r, 2000); });
        }
    }

    await page.close();
    await browser.close();

    var elapsed = Math.round((Date.now() - startTime) / 1000);
    console.log('\n\n=== 完成 ===');
    console.log('成功: ' + success + '/' + needFetch.length);
    console.log('失败: ' + fail);
    console.log('总缓存: ' + Object.keys(posterCache).length);
    console.log('耗时: ' + elapsed + ' 秒');
    console.log('缓存位置: ' + CACHE_FILE);
    console.log('\n✅ 海报已缓存，重新启动 APP 即可看到效果');
}

main().catch(function (err) {
    console.error('脚本错误:', err.message);
    process.exit(1);
});
