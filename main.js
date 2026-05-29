// main.js - Electron 主进程
// 职责：创建应用窗口、加载首页、处理视频搜索

const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const https = require('https');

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

ipcMain.handle('search-video', function (event, showName, episodeNum) {
    return searchVideoFromBilibili(showName, episodeNum);
});

/**
 * 从 B站搜索视频，严格匹配标题
 * 使用 Node.js https 模块，无 CORS 限制
 */
function searchVideoFromBilibili(showName, episodeNum) {
    return new Promise(function (resolve) {
        // 尝试多种搜索关键词
        var queries = [
            showName + ' 第' + episodeNum + '集',
            showName + ' ' + episodeNum,
            showName + ' EP' + episodeNum
        ];

        tryQuery(0);

        function tryQuery(index) {
            if (index >= queries.length) {
                // 所有查询都失败，返回降级结果
                resolve({
                    type: 'fallback',
                    url: '',
                    title: '未找到可播放视频'
                });
                return;
            }

            var keyword = encodeURIComponent(queries[index]);
            var apiUrl = 'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=' + keyword + '&page=1';

            httpsGet(apiUrl, function (body) {
                try {
                    var data = JSON.parse(body);
                    if (data.code !== 0 || !data.data || !data.data.result || data.data.result.length === 0) {
                        tryQuery(index + 1);
                        return;
                    }

                    // 过滤：标题必须包含剧名
                    var results = data.data.result;
                    var bestMatch = null;

                    for (var i = 0; i < results.length; i++) {
                        var video = results[i];
                        var videoTitle = video.title || '';
                        var bvid = video.bvid;

                        // 检查标题匹配度
                        if (isTitleMatch(showName, videoTitle)) {
                            bestMatch = video;
                            break;
                        }
                    }

                    if (bestMatch) {
                        resolve({
                            type: 'bilibili',
                            url: 'https://player.bilibili.com/player.html?bvid=' + bestMatch.bvid + '&page=1&autoplay=1&danmaku=0',
                            title: bestMatch.title || '',
                            bvid: bestMatch.bvid
                        });
                    } else {
                        tryQuery(index + 1);
                    }
                } catch (e) {
                    tryQuery(index + 1);
                }
            }, function () {
                tryQuery(index + 1);
            });
        }
    });
}

/**
 * 检查视频标题是否与剧名匹配
 * 剧名中的每个字都应在标题中出现，或者剧名整体在标题中
 */
function isTitleMatch(showName, videoTitle) {
    if (!showName || !videoTitle) {
        return false;
    }

    var lowerShow = showName.toLowerCase();
    var lowerTitle = videoTitle.toLowerCase();

    // 完全包含即匹配
    if (lowerTitle.indexOf(lowerShow) !== -1) {
        return true;
    }

    // 去掉空格后比较
    var showNoSpace = lowerShow.replace(/\s+/g, '');
    var titleNoSpace = lowerTitle.replace(/\s+/g, '');

    if (titleNoSpace.indexOf(showNoSpace) !== -1) {
        return true;
    }

    // 匹配率检查：剧名中每个字符在标题中出现的比例 >= 80%
    var matchCount = 0;
    for (var i = 0; i < showNoSpace.length; i++) {
        if (titleNoSpace.indexOf(showNoSpace[i]) !== -1) {
            matchCount++;
        }
    }
    var matchRate = matchCount / showNoSpace.length;

    return matchRate >= 0.8;
}

/**
 * Node.js HTTPS GET 请求封装
 */
function httpsGet(url, onSuccess, onError) {
    https.get(url, function (res) {
        var chunks = [];
        res.on('data', function (chunk) {
            chunks.push(chunk);
        });
        res.on('end', function () {
            var body = Buffer.concat(chunks).toString('utf-8');
            onSuccess(body);
        });
    }).on('error', function (err) {
        if (onError) {
            onError(err);
        }
    });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', function () {
    app.quit();
});

app.on('activate', function () {
    if (mainWindow === null) {
        createWindow();
    }
});
