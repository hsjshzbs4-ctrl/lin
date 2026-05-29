// main.js - Electron 主进程
// 职责：创建应用窗口、加载首页、处理视频搜索（Puppeteer 爬虫）

const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const https = require('https');
const scraper = require('./shared/video-scraper.js');

let mainWindow = null;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 900,
        minHeight: 600,
        title: '看剧助手',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            webviewTag: true,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    mainWindow.loadFile(path.join(__dirname, 'pages', 'index.html'));

    mainWindow.on('closed', function () {
        mainWindow = null;
    });
}

// ==================== IPC 视频搜索处理器 ====================

ipcMain.handle('search-video', async function (event, showName, episodeNum) {
    console.log('[主进程] 收到搜索请求:', showName, '第', episodeNum, '集');

    try {
        // 主方案：Puppeteer 爬虫（无头浏览器渲染 + 提取视频地址）
        var result = await scraper.scrapeVideoUrl(showName, episodeNum);
        if (result && result.url && result.type !== 'none' && result.type !== 'error') {
            console.log('[主进程] 爬虫找到视频:', result.type, result.url.substring(0, 80));
            return [result];
        }
        console.log('[主进程] 爬虫未找到，尝试 B站备选...');
    } catch (e) {
        console.log('[主进程] 爬虫出错:', e.message);
    }

    // 备选：B站搜索
    return await searchBilibiliFallback(showName, episodeNum);
});

/**
 * B站搜索备选方案（爬虫失败时使用）
 */
function searchBilibiliFallback(showName, episodeNum) {
    return new Promise(function (resolve) {
        var queries = [
            showName + ' 第' + episodeNum + '集',
            showName + ' ' + episodeNum
        ];

        tryBiliQuery(0);

        function tryBiliQuery(index) {
            if (index >= queries.length) {
                resolve([{
                    type: 'fallback',
                    url: '',
                    title: '未找到可播放视频',
                    source: '无'
                }]);
                return;
            }

            var keyword = encodeURIComponent(queries[index]);
            var apiUrl = 'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=' + keyword + '&page=1';

            httpsGet(apiUrl, function (body) {
                try {
                    var data = JSON.parse(body);
                    if (data.code === 0 && data.data && data.data.result && data.data.result.length > 0) {
                        for (var i = 0; i < data.data.result.length; i++) {
                            var video = data.data.result[i];
                            if (isTitleMatch(showName, video.title || '')) {
                                resolve([{
                                    type: 'bilibili',
                                    url: 'https://player.bilibili.com/player.html?bvid=' + video.bvid + '&page=1&autoplay=1&danmaku=0',
                                    title: video.title || '',
                                    source: 'B站播放器',
                                    bvid: video.bvid
                                }]);
                                return;
                            }
                        }
                    }
                    tryBiliQuery(index + 1);
                } catch (e) {
                    tryBiliQuery(index + 1);
                }
            }, function () {
                tryBiliQuery(index + 1);
            });
        }
    });
}

function isTitleMatch(showName, videoTitle) {
    if (!showName || !videoTitle) return false;
    var lowerShow = showName.toLowerCase();
    var lowerTitle = videoTitle.toLowerCase().replace(/<[^>]*>/g, '');
    if (lowerTitle.indexOf(lowerShow) !== -1) return true;
    var showNoSpace = lowerShow.replace(/\s+/g, '');
    var titleNoSpace = lowerTitle.replace(/\s+/g, '');
    return titleNoSpace.indexOf(showNoSpace) !== -1;
}

function httpsGet(url, onSuccess, onError) {
    https.get(url, function (res) {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            httpsGet(res.headers.location, onSuccess, onError);
            return;
        }
        var chunks = [];
        res.on('data', function (chunk) { chunks.push(chunk); });
        res.on('end', function () {
            onSuccess(Buffer.concat(chunks).toString('utf-8'));
        });
    }).on('error', function (err) {
        if (onError) onError(err);
    });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', async function () {
    await scraper.closeBrowser();
    app.quit();
});

app.on('activate', function () {
    if (mainWindow === null) {
        createWindow();
    }
});
