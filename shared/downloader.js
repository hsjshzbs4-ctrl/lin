// downloader.js - 视频下载器
// 职责：下载 m3u8/mp4 → 本地 MP4 文件，管理下载队列和本地剧集库
// 运行在 Electron 主进程

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');

// 下载目录
var DOWNLOAD_DIR = path.join(__dirname, '..', 'downloads');

// 确保下载目录存在
function ensureDownloadDir() {
    if (!fs.existsSync(DOWNLOAD_DIR)) {
        fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
    }
}

// 剧集下载目录: downloads/剧名/
function getShowDir(showName) {
    var dir = path.join(DOWNLOAD_DIR, sanitizeFileName(showName));
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
}

function sanitizeFileName(name) {
    return (name || 'unknown').replace(/[<>:"/\\|?*]/g, '_').trim();
}

// ==================== 下载状态跟踪 ====================

var downloadQueue = [];        // 待下载列表
var activeDownloads = {};      // 正在下载的任务 {id: DownloadTask}
var completedDownloads = [];   // 已完成

var downloadEmitter = new EventEmitter();

// 加载下载记录
var DOWNLOAD_RECORD_FILE = path.join(DOWNLOAD_DIR, '_records.json');

function loadRecords() {
    try {
        if (fs.existsSync(DOWNLOAD_RECORD_FILE)) {
            var data = JSON.parse(fs.readFileSync(DOWNLOAD_RECORD_FILE, 'utf-8'));
            completedDownloads = data.downloads || [];
        }
    } catch (e) {
        completedDownloads = [];
    }
}

function saveRecords() {
    try {
        fs.writeFileSync(DOWNLOAD_RECORD_FILE, JSON.stringify({
            downloads: completedDownloads,
            updatedAt: new Date().toISOString()
        }, null, 2), 'utf-8');
    } catch (e) {
        console.log('[下载] 保存记录失败:', e.message);
    }
}

// ==================== 下载单集 ====================

/**
 * 下载视频到本地
 * @param {Object} task - { id, showName, episodeLabel, episodeNum, url, type:'m3u8'|'mp4' }
 * @returns {Promise<string>} 本地文件路径
 */
function downloadEpisode(task) {
    return new Promise(function (resolve, reject) {
        ensureDownloadDir();
        var showDir = getShowDir(task.showName);

        var fileName = sanitizeFileName(task.episodeLabel || ('第' + task.episodeNum + '集')) + '.mp4';
        var filePath = path.join(showDir, fileName);

        // 检查是否已下载
        if (fs.existsSync(filePath)) {
            console.log('[下载] 已存在:', filePath);
            resolve(filePath);
            return;
        }

        task._status = 'downloading';
        task._progress = 0;
        task._filePath = filePath;
        activeDownloads[task.id] = task;

        downloadEmitter.emit('progress', task);

        console.log('[下载] 开始:', task.showName, task.episodeLabel, task.url.substring(0, 60));

        if (task.url.indexOf('.m3u8') !== -1) {
            downloadM3u8(task, filePath, resolve, reject);
        } else {
            downloadDirect(task, filePath, resolve, reject);
        }
    });
}

/**
 * 下载 m3u8 → 合并为 mp4
 */
function downloadM3u8(task, filePath, resolve, reject) {
    // 第一步：获取 m3u8 播放列表
    httpGet(task.url).then(function (m3u8Content) {
        // 解析 m3u8，提取 .ts 片段 URL
        var segments = parseM3u8(m3u8Content, task.url);

        if (segments.length === 0) {
            reject(new Error('m3u8 解析失败：未找到视频片段'));
            return;
        }

        console.log('[下载] 共', segments.length, '个片段');

        // 第二步：下载所有片段
        downloadSegments(task, segments, filePath, resolve, reject);
    }).catch(function (err) {
        reject(new Error('获取 m3u8 失败: ' + err.message));
    });
}

/**
 * 解析 m3u8 文件，提取 .ts 或媒体片段 URL
 */
function parseM3u8(content, baseUrl) {
    var lines = content.split('\n');
    var segments = [];
    var basePath = baseUrl.substring(0, baseUrl.lastIndexOf('/') + 1);

    for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        // 跳过注释和标签
        if (line === '' || line[0] === '#') continue;
        // 跳过 #EXT 开头的行
        if (line.indexOf('#') === 0) continue;

        // 构建完整 URL
        var url;
        if (line.indexOf('http') === 0) {
            url = line;
        } else if (line[0] === '/') {
            var urlObj = new URL(baseUrl);
            url = urlObj.protocol + '//' + urlObj.host + line;
        } else {
            url = basePath + line;
        }

        segments.push(url);
    }

    return segments;
}

/**
 * 逐个下载片段并合并
 */
function downloadSegments(task, segments, filePath, resolve, reject) {
    var total = segments.length;
    var completed = 0;
    var buffers = new Array(total);
    var failed = false;

    // 并发下载（最多5个并发）
    var concurrency = 5;
    var index = 0;

    function downloadNext() {
        if (failed) return;
        if (index >= total) {
            // 检查是否全部完成
            if (completed >= total) {
                finishDownload();
            }
            return;
        }

        var segIdx = index++;
        downloadSingleSegment(segments[segIdx], segIdx, function (err, buf) {
            if (failed) return;

            if (err) {
                // 重试一次
                console.log('[下载] 片段', segIdx, '失败，重试...');
                downloadSingleSegment(segments[segIdx], segIdx, function (err2, buf2) {
                    if (err2) {
                        failed = true;
                        reject(new Error('片段 ' + segIdx + ' 下载失败'));
                        return;
                    }
                    buffers[segIdx] = buf2;
                    completed++;
                    updateProgress(task, completed, total);
                    downloadNext();
                });
                return;
            }

            buffers[segIdx] = buf;
            completed++;
            updateProgress(task, completed, total);
            downloadNext();
        });
    }

    // 启动并发下载
    for (var c = 0; c < concurrency; c++) {
        downloadNext();
    }

    function finishDownload() {
        // 合并所有缓冲区写入文件
        try {
            var writeStream = fs.createWriteStream(filePath);
            for (var i = 0; i < buffers.length; i++) {
                writeStream.write(buffers[i]);
            }
            writeStream.end();

            writeStream.on('finish', function () {
                task._status = 'completed';
                task._progress = 100;
                delete activeDownloads[task.id];

                // 加入完成列表
                completedDownloads.push({
                    id: task.id,
                    showName: task.showName,
                    episodeLabel: task.episodeLabel,
                    episodeNum: task.episodeNum,
                    filePath: filePath,
                    fileSize: fs.statSync(filePath).size,
                    downloadedAt: new Date().toISOString(),
                    sourceUrl: task.url
                });
                saveRecords();

                downloadEmitter.emit('complete', task);
                console.log('[下载] 完成:', filePath);
                resolve(filePath);
            });

            writeStream.on('error', function (err) {
                reject(new Error('写入文件失败: ' + err.message));
            });
        } catch (e) {
            reject(new Error('合并文件失败: ' + e.message));
        }
    }
}

function downloadSingleSegment(url, index, callback) {
    var urlObj;
    try { urlObj = new URL(url); } catch (e) { callback(e); return; }

    var transport = urlObj.protocol === 'https:' ? https : http;

    var req = transport.request({
        hostname: urlObj.hostname,
        path: urlObj.pathname + urlObj.search,
        method: 'GET',
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Referer': urlObj.protocol + '//' + urlObj.host
        },
        timeout: 30000
    }, function (res) {
        if (res.statusCode >= 400) {
            callback(new Error('HTTP ' + res.statusCode));
            return;
        }

        var chunks = [];
        res.on('data', function (c) { chunks.push(c); });
        res.on('end', function () {
            callback(null, Buffer.concat(chunks));
        });
    });

    req.on('error', function (e) { callback(e); });
    req.on('timeout', function () { req.destroy(); callback(new Error('超时')); });
    req.end();
}

function updateProgress(task, completed, total) {
    task._progress = Math.round((completed / total) * 100);
    task._detail = completed + '/' + total;
    downloadEmitter.emit('progress', task);
}

/**
 * 直接下载 mp4 或其他格式
 */
function downloadDirect(task, filePath, resolve, reject) {
    httpGet(task.url, { binary: true }).then(function (buffer) {
        if (!Buffer.isBuffer(buffer)) {
            buffer = Buffer.from(buffer, 'binary');
        }
        fs.writeFileSync(filePath, buffer);
        resolve(filePath);
    }).catch(reject);
}

// ==================== HTTP 工具 ====================

function httpGet(url, options) {
    return new Promise(function (resolve, reject) {
        var urlObj = new URL(url);
        var transport = urlObj.protocol === 'https:' ? https : http;
        var opts = options || {};

        var req = transport.request({
            hostname: urlObj.hostname,
            path: urlObj.pathname + urlObj.search,
            method: 'GET',
            headers: Object.assign({
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }, opts.headers || {}),
            timeout: opts.timeout || 15000
        }, function (res) {
            if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                httpGet(res.headers.location, options).then(resolve).catch(reject);
                return;
            }
            var chunks = [];
            res.on('data', function (c) { chunks.push(c); });
            res.on('end', function () {
                var buf = Buffer.concat(chunks);
                resolve(opts.binary ? buf : buf.toString('utf-8'));
            });
        });

        req.on('error', function (e) { reject(e); });
        req.on('timeout', function () { req.destroy(); reject(new Error('超时')); });
        req.end();
    });
}

// ==================== 本地库管理 ====================

/**
 * 获取本地已下载的剧集列表
 * @returns {Array}
 */
function getLocalLibrary() {
    loadRecords();

    // 更新：检查文件是否仍然存在
    var valid = [];
    for (var i = 0; i < completedDownloads.length; i++) {
        var item = completedDownloads[i];
        if (fs.existsSync(item.filePath)) {
            valid.push(item);
        } else {
            item._deleted = true;
        }
    }

    // 如果有文件被删除，更新记录
    if (valid.length !== completedDownloads.length) {
        completedDownloads = valid;
        saveRecords();
    }

    return valid;
}

/**
 * 按剧名分组本地库
 * @returns {Object} { 剧名: [episodes] }
 */
function getLocalShows() {
    var library = getLocalLibrary();
    var shows = {};

    for (var i = 0; i < library.length; i++) {
        var item = library[i];
        var showName = item.showName;
        if (!shows[showName]) {
            shows[showName] = [];
        }
        shows[showName].push(item);
    }

    // 每部剧按集数排序
    var keys = Object.keys(shows);
    for (var k = 0; k < keys.length; k++) {
        shows[keys[k]].sort(function (a, b) {
            return (a.episodeNum || 0) - (b.episodeNum || 0);
        });
    }

    return shows;
}

/**
 * 删除本地剧集文件
 */
function deleteLocalEpisode(filePath) {
    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
    }
    completedDownloads = completedDownloads.filter(function (item) {
        return item.filePath !== filePath;
    });
    saveRecords();
    return true;
}

/**
 * 获取下载进度事件发射器
 */
function getDownloadEmitter() {
    return downloadEmitter;
}

/**
 * 获取当前下载状态
 */
function getDownloadStatus() {
    var active = [];
    var keys = Object.keys(activeDownloads);
    for (var i = 0; i < keys.length; i++) {
        var t = activeDownloads[keys[i]];
        active.push({
            id: t.id,
            showName: t.showName,
            episodeLabel: t.episodeLabel,
            progress: t._progress,
            detail: t._detail
        });
    }
    return { active: active, completed: completedDownloads.length };
}

// 初始化
loadRecords();
ensureDownloadDir();

module.exports = {
    downloadEpisode: downloadEpisode,
    getLocalLibrary: getLocalLibrary,
    getLocalShows: getLocalShows,
    deleteLocalEpisode: deleteLocalEpisode,
    getDownloadStatus: getDownloadStatus,
    getDownloadEmitter: getDownloadEmitter,
    DOWNLOAD_DIR: DOWNLOAD_DIR
};
