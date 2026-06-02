// refetch-posters.js — 重新获取失败的海报
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const POSTER_DIR = path.join(__dirname, 'downloads', 'posters');
const CACHE_FILE = path.join(__dirname, 'downloads', '_poster_cache.json');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

function ensureDir(dir) { if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true }); }
function safeFileName(name) { return (name||'x').replace(/[<>:"/\\|?*]/g,'_').replace(/\s+/g,'_').substring(0,80); }

function downloadImage(url, filePath) {
    return new Promise(function (resolve) {
        var transport = url.startsWith('https') ? https : http;
        transport.get(url, { timeout: 15000 }, function (res) {
            if (res.statusCode === 301 || res.statusCode === 302) {
                downloadImage(res.headers.location, filePath).then(resolve);
                return;
            }
            if (res.statusCode !== 200) { resolve(false); return; }
            var file = fs.createWriteStream(filePath);
            res.pipe(file);
            file.on('finish', function () { file.close(); resolve(true); });
            file.on('error', function () { resolve(false); });
        }).on('error', function () { resolve(false); }).on('timeout', function () { resolve(false); });
    });
}

async function main() {
    ensureDir(POSTER_DIR);
    var cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'));

    // 找出远程 URL 条目
    var toRefetch = [];
    Object.keys(cache).forEach(function (k) {
        var v = cache[k];
        if (v && v.startsWith('http')) toRefetch.push(k);
    });

    console.log('需要重新获取: ' + toRefetch.length + ' 张\n');

    if (toRefetch.length === 0) { console.log('全部已本地化！'); process.exit(0); }

    // 启动 Edge
    var puppeteer = await import('puppeteer-core');
    var browser = await puppeteer.default.launch({
        headless: true, executablePath: EDGE_PATH,
        args: ['--no-sandbox','--disable-gpu','--mute-audio']
    });
    var page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36');
    await page.setViewport({ width: 1366, height: 768 });
    await page.setRequestInterception(true);
    page.on('request', function (req) {
        var t = req.resourceType();
        if (t==='image'||t==='document'||t==='xhr'||t==='fetch') req.continue(); else req.abort();
    });

    var success = 0;
    for (var i = 0; i < toRefetch.length; i++) {
        var key = toRefetch[i];
        var parts = key.split('::');
        var name = parts[0], year = parts[1] || '';
        try {
            // 搜索新 URL
            var query = encodeURIComponent(name + ' ' + year + ' 海报 影视');
            await page.goto('https://www.bing.com/images/search?q=' + query + '&form=HDRSC2&first=1', { waitUntil: 'domcontentloaded', timeout: 12000 });
            await page.waitForSelector('.iusc', { timeout: 5000 }).catch(function () {});

            var urls = await page.evaluate(function () {
                var result = [];
                document.querySelectorAll('.iusc').forEach(function (el) {
                    try { var m = JSON.parse(el.getAttribute('m')); if (m.murl) result.push(m.murl); } catch (e) {}
                });
                return result;
            });

            if (urls.length > 0) {
                // 尝试下载前3个 URL
                var downloaded = false;
                for (var u = 0; u < Math.min(urls.length, 3); u++) {
                    var fn = safeFileName(key) + '.jpg';
                    var fp = path.join(POSTER_DIR, fn);
                    var ok = await downloadImage(urls[u], fp);
                    if (ok) {
                        cache[key] = 'file:///' + fp.replace(/\\/g, '/');
                        downloaded = true;
                        break;
                    }
                }
                if (downloaded) {
                    success++;
                    process.stdout.write('\r✅ ' + (i+1) + '/' + toRefetch.length + ' ' + name + '                       ');
                } else {
                    process.stdout.write('\r❌ ' + (i+1) + '/' + toRefetch.length + ' ' + name + ' (下载失败)');
                }
            } else {
                process.stdout.write('\r❌ ' + (i+1) + '/' + toRefetch.length + ' ' + name + ' (无搜索结果)');
            }
        } catch (e) {
            process.stdout.write('\r❌ ' + (i+1) + '/' + toRefetch.length + ' ' + name + ' (错误)');
        }

        if (i < toRefetch.length - 1) await new Promise(function (r) { setTimeout(r, 1500); });
    }

    await page.close(); await browser.close();
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2), 'utf-8');
    console.log('\n\n✅ 完成！本地化: ' + success + '/' + toRefetch.length);
}

main().catch(function (e) { console.error(e); process.exit(1); });
