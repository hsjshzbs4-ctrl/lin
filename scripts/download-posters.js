// download-posters.js — 海报下载+补充完整脚本
// 1. 从 _poster_cache.json 读取 URL，下载到 downloads/posters/
// 2. 更新缓存指向本地文件路径
// 3. 补充缺失的海报（从 Bing 重新搜索）

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const POSTER_DIR = path.join(__dirname, 'downloads', 'posters');
const CACHE_FILE = path.join(__dirname, 'downloads', '_poster_cache.json');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

// ========== 工具函数 ==========

function safeFileName(name) {
    return (name || 'unknown').replace(/[<>:"/\\|?*]/g, '_').replace(/\s+/g, '_').substring(0, 80);
}

function ensureDir(dir) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// ========== 下载单张图片 ==========

function downloadImage(url, filePath) {
    return new Promise(function (resolve, reject) {
        var transport = url.startsWith('https') ? https : http;
        var req = transport.get(url, { timeout: 15000 }, function (res) {
            if (res.statusCode === 301 || res.statusCode === 302) {
                downloadImage(res.headers.location, filePath).then(resolve).catch(reject);
                return;
            }
            if (res.statusCode !== 200) {
                reject(new Error('HTTP ' + res.statusCode));
                return;
            }
            var file = fs.createWriteStream(filePath);
            res.pipe(file);
            file.on('finish', function () { file.close(); resolve(true); });
            file.on('error', reject);
        });
        req.on('error', reject);
        req.on('timeout', function () { req.destroy(); reject(new Error('timeout')); });
    });
}

// ========== 主流程 ==========

async function main() {
    console.log('\n=== 海报下载到本地 ===\n');
    ensureDir(POSTER_DIR);

    // 1. 加载缓存
    var cache = {};
    if (fs.existsSync(CACHE_FILE)) {
        cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'));
    }
    var keys = Object.keys(cache);
    console.log('缓存总数:', keys.length);

    // 2. 筛选需要下载的（远程 URL 而非本地文件）
    var toDownload = [];
    var alreadyLocal = 0;
    for (var i = 0; i < keys.length; i++) {
        var url = cache[keys[i]];
        if (!url) continue;
        if (url.startsWith('file://') || url.startsWith('/') || url.startsWith('E:')) {
            alreadyLocal++;
            continue;
        }
        if (url.startsWith('http')) {
            var fileName = safeFileName(keys[i]) + '.jpg';
            var filePath = path.join(POSTER_DIR, fileName);
            // 检查是否已下载
            if (fs.existsSync(filePath)) {
                alreadyLocal++;
                // 更新缓存指向本地文件
                cache[keys[i]] = 'file:///' + filePath.replace(/\\/g, '/');
                continue;
            }
            toDownload.push({ key: keys[i], url: url, filePath: filePath, fileName: fileName });
        }
    }

    console.log('已本地:', alreadyLocal);
    console.log('需下载:', toDownload.length);

    // 3. 批量下载
    var success = 0;
    var fail = 0;
    var startTime = Date.now();

    for (var i = 0; i < toDownload.length; i++) {
        var item = toDownload[i];
        try {
            process.stdout.write('\r下载 [' + (i + 1) + '/' + toDownload.length + '] ' +
                success + '成功 ' + fail + '失败 — ' + item.fileName.substring(0, 50));
            await downloadImage(item.url, item.filePath);
            // 更新缓存为本地路径
            cache[item.key] = 'file:///' + item.filePath.replace(/\\/g, '/');
            success++;
        } catch (e) {
            fail++;
            // 保留原始 URL 作为后备
        }
        // 每 50 个保存一次缓存
        if ((i + 1) % 50 === 0) {
            fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2), 'utf-8');
        }
    }

    // 4. 保存缓存
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2), 'utf-8');

    var elapsed = Math.round((Date.now() - startTime) / 1000);
    console.log('\n\n=== 下载完成 ===');
    console.log('成功: ' + success + '/' + toDownload.length);
    console.log('失败: ' + fail);
    console.log('本地文件数: ' + (alreadyLocal + success));
    console.log('耗时: ' + elapsed + ' 秒');
    console.log('海报目录: ' + POSTER_DIR);
    console.log('缓存文件: ' + CACHE_FILE);

    // 5. 补充缺失海报（从全部目录中找未缓存的）
    if (fail > 0) {
        console.log('\n=== 补充缺失海报 ===');
        await fillMissingPosters(cache);
    }

    console.log('\n✅ 全部完成！重新启动 APP 即可');
}

// ========== 补充缺失海报 ==========

async function fillMissingPosters(cache) {
    // 收集所有剧集
    var allShows = [];
    var seen = {};

    function addShow(name, year) {
        if (!name || seen[name + '|' + year]) return;
        seen[name + '|' + year] = true;
        allShows.push({ name: name, year: year || '' });
    }

    // year-catalog
    try {
        var yc = require('./shared/year-catalog.js');
        var types = ['tv', 'movie', 'anime'];
        for (var t = 0; t < types.length; t++) {
            var cat = yc.CATALOG[types[t]];
            if (!cat) continue;
            var subs = Object.keys(cat);
            for (var s = 0; s < subs.length; s++) {
                var items = cat[subs[s]];
                if (Array.isArray(items)) {
                    for (var i = 0; i < items.length; i++) addShow(items[i].name, items[i].year);
                }
            }
        }
    } catch (e) {}

    // anime-catalog
    try {
        var ac = require('./shared/anime-catalog.js');
        var all = ac.getAll ? ac.getAll() : [];
        for (var a = 0; a < all.length; a++) addShow(all[a].name, all[a].year);
    } catch (e) {}

    // 筛选缺失的
    var missing = [];
    for (var m = 0; m < allShows.length; m++) {
        var key = allShows[m].name + '::' + (allShows[m].year || '');
        if (!cache[key] || (cache[key].indexOf('file://') === -1 && cache[key].indexOf('http') !== 0)) {
            // 检查是否已有本地文件
            var fn = safeFileName(key) + '.jpg';
            var fp = path.join(POSTER_DIR, fn);
            if (fs.existsSync(fp)) {
                cache[key] = 'file:///' + fp.replace(/\\/g, '/');
                continue;
            }
            missing.push(allShows[m]);
        }
    }

    if (missing.length === 0) {
        console.log('所有海报已完整，无需补充');
        return;
    }

    console.log('需要补充: ' + missing.length + ' 张');

    // 启动 Edge 搜索
    var puppeteer = await import('puppeteer-core');
    var browser = await puppeteer.default.launch({
        headless: true,
        executablePath: EDGE_PATH,
        args: ['--no-sandbox', '--disable-gpu', '--mute-audio']
    });
    var page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36');
    await page.setViewport({ width: 1366, height: 768 });
    await page.setRequestInterception(true);
    page.on('request', function (req) {
        var t = req.resourceType();
        if (t === 'image' || t === 'document' || t === 'xhr' || t === 'fetch') req.continue();
        else req.abort();
    });

    var filled = 0;
    for (var f = 0; f < missing.length; f++) {
        var show = missing[f];
        try {
            var query = encodeURIComponent(show.name + ' ' + show.year + ' 海报');
            var searchUrl = 'https://www.bing.com/images/search?q=' + query + '&form=HDRSC2&first=1';
            await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 12000 });
            await page.waitForSelector('.iusc', { timeout: 5000 }).catch(function () {});

            var urls = await page.evaluate(function () {
                var result = [];
                var els = document.querySelectorAll('.iusc');
                for (var i = 0; i < Math.min(els.length, 5); i++) {
                    try { var m = JSON.parse(els[i].getAttribute('m')); if (m.murl) result.push(m.murl); } catch (e) {}
                }
                return result;
            });

            if (urls.length > 0) {
                var imgUrl = urls[0];
                var key = show.name + '::' + (show.year || '');
                var fn = safeFileName(key) + '.jpg';
                var fp = path.join(POSTER_DIR, fn);
                await downloadImage(imgUrl, fp);
                cache[key] = 'file:///' + fp.replace(/\\/g, '/');
                filled++;
                process.stdout.write('\r补充 [' + (f + 1) + '/' + missing.length + '] ' + filled + '成功 — ' + show.name + '        ');
            }
        } catch (e) {
            process.stdout.write('\r补充 [' + (f + 1) + '/' + missing.length + '] ' + filled + '成功 — ' + show.name + ' (跳过)');
        }

        if (f < missing.length - 1) {
            await new Promise(function (r) { setTimeout(r, 1500); });
        }
    }

    await page.close();
    await browser.close();
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2), 'utf-8');
    console.log('\n补充完成: ' + filled + '/' + missing.length);
}

main().catch(function (err) {
    console.error('错误:', err.message);
    process.exit(1);
});
