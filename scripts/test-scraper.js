// test-scraper.js - 独立测试 Puppeteer 爬虫，不用启动 Electron

async function test() {
    console.log('=== 启动测试 ===');

    var ppt = await import('puppeteer');
    var browser = await ppt.launch({
        headless: 'new',
        executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
        args: ['--no-sandbox', '--disable-gpu']
    });

    var page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36');

    // 测试 DuckDuckGo 搜索
    var keyword = '庆余年 第1集 在线观看';
    console.log('\n--- 测试 DuckDuckGo:', keyword);

    await page.goto('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(keyword),
        { waitUntil: 'domcontentloaded', timeout: 15000 });

    await new Promise(function (r) { setTimeout(r, 1500); });

    // 截图看搜索结果
    await page.screenshot({ path: 'E:/vsd2026/11/test-bing.png', fullPage: false });
    console.log('Bing 截图已保存');

    // 提取链接（DuckDuckGo 格式）
    var links = await page.evaluate(function () {
        var results = [];
        // 从 result__url 提取域名
        var urlEls = document.querySelectorAll('.result__url');
        for (var i = 0; i < Math.min(10, urlEls.length); i++) {
            var text = (urlEls[i].textContent || '').trim().replace(/\s+/g, '');
            var href = '';
            if (text.indexOf('http') === 0) href = text;
            else if (text) href = 'https://' + text;
            if (href) results.push({ href: href, text: text });
        }
        return results;
    });

    console.log('提取到的链接:');
    for (var i = 0; i < links.length; i++) {
        console.log('  [' + i + '] ' + links[i].text);
    }

    // 测试2: 如果找到链接，访问第一个
    if (links.length > 0) {
        console.log('\n--- 访问第1个结果 ---');
        var videoPage = await browser.newPage();
        await videoPage.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36');

        try {
            await videoPage.goto(links[0].href, {
                waitUntil: 'networkidle2',
                timeout: 15000
            });
            await new Promise(function (r) { setTimeout(r, 3000); });

            // 提取视频/iframe
            var extracted = await videoPage.evaluate(function () {
                var iframes = [];
                var iframeEls = document.querySelectorAll('iframe');
                for (var i = 0; i < iframeEls.length; i++) {
                    var src = iframeEls[i].getAttribute('src') || '';
                    if (src) iframes.push(src.substring(0, 150));
                }

                var videos = [];
                var videoEls = document.querySelectorAll('video, video source');
                for (var j = 0; j < videoEls.length; j++) {
                    var src = videoEls[j].getAttribute('src') || '';
                    if (src) videos.push(src.substring(0, 150));
                }

                return { iframes: iframes, videos: videos, pageTitle: document.title };
            });

            console.log('页面标题:', extracted.pageTitle);
            console.log('Iframe 数量:', extracted.iframes.length);
            for (var k = 0; k < extracted.iframes.length; k++) {
                console.log('  iframe[' + k + ']:', extracted.iframes[k]);
            }
            console.log('Video 数量:', extracted.videos.length);
            for (var m = 0; m < extracted.videos.length; m++) {
                console.log('  video[' + m + ']:', extracted.videos[m]);
            }

        } catch (e) {
            console.log('访问失败:', e.message);
        }
        await videoPage.close();
    }

    await browser.close();
    console.log('\n=== 测试完成 ===');
}

test().catch(function (e) { console.log('测试失败:', e.message); });
