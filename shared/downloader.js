// downloader.js - 视频下载器
// 职责：下载 m3u8/mp4 → 本地 MP4 文件，管理下载队列和本地剧集库
// 运行在 Electron 主进程

const { httpGet } = require('./http-client.js');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const log = require('./logger.js').createLogger('Downloader');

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

// ==================== 断点续传 ====================
var RESUME_FILE = path.join(DOWNLOAD_DIR, '_resume.json');

function saveResumeState(taskId, filePath, tempFiles) {
    try {
        var data = {};
        if (fs.existsSync(RESUME_FILE)) {
            data = JSON.parse(fs.readFileSync(RESUME_FILE, 'utf-8'));
        }
        data[taskId] = { filePath: filePath, tempFiles: tempFiles, updatedAt: Date.now() };
        fs.writeFileSync(RESUME_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {}
}

function getResumeState(taskId) {
    try {
        if (fs.existsSync(RESUME_FILE)) {
            var data = JSON.parse(fs.readFileSync(RESUME_FILE, 'utf-8'));
            return data[taskId] || null;
        }
    } catch (e) {}
    return null;
}

function clearResumeState(taskId) {
    try {
        if (fs.existsSync(RESUME_FILE)) {
            var data = JSON.parse(fs.readFileSync(RESUME_FILE, 'utf-8'));
            delete data[taskId];
            fs.writeFileSync(RESUME_FILE, JSON.stringify(data, null, 2), 'utf-8');
        }
    } catch (e) {}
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
            log.info('已存在: ' + filePath);
            resolve(filePath);
            return;
        }

        task._status = 'downloading';
        task._progress = 0;
        task._filePath = filePath;
        activeDownloads[task.id] = task;

        downloadEmitter.emit('progress', task);

        log.info('开始: ' + task.showName + ' ' + task.episodeLabel + ' ' + task.url.substring(0, 60));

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
    httpGet(task.url).then(function (resp) {
        var m3u8Content = resp.data;
        // 解析 m3u8，提取 .ts 片段 URL
        var segments = parseM3u8(m3u8Content, task.url);

        if (segments.length === 0) {
            reject(new Error('m3u8 解析失败：未找到视频片段'));
            return;
        }

        log.info('共 ' + segments.length + ' 个片段');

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
 * 逐个下载片段：每个片段写入临时文件，最后流式合并（避免OOM）
 */
function downloadSegments(task, segments, filePath, resolve, reject) {
    var total = segments.length;
    var completed = 0;
    var failed = false;
    var concurrency = (require('./config.js').DOWNLOAD.concurrency) || 5;
    var index = 0;
    // 临时文件路径数组（替代内存 Buffer 数组）
    var tempFiles = new Array(total);

    function downloadNext() {
        if (failed) return;
        if (index >= total) {
            if (completed >= total) {
                mergeTempFiles();
            }
            return;
        }

        var segIdx = index++;
        downloadSingleSegmentToFile(segments[segIdx], segIdx, function (err, tmpPath) {
            if (failed) return;

            if (err) {
                // 重试一次
                console.log('[下载] 片段', segIdx, '失败，重试...');
                downloadSingleSegmentToFile(segments[segIdx], segIdx, function (err2, tmpPath2) {
                    if (err2) {
                        failed = true;
                        cleanupTempFiles();
                        reject(new Error('片段 ' + segIdx + ' 下载失败'));
                        return;
                    }
                    tempFiles[segIdx] = tmpPath2;
                    completed++;
                    updateProgress(task, completed, total);
                    downloadNext();
                });
                return;
            }

            tempFiles[segIdx] = tmpPath;
            completed++;
            updateProgress(task, completed, total);
            downloadNext();
        });
    }

    // 启动并发下载
    for (var c = 0; c < concurrency; c++) {
        downloadNext();
    }

    function mergeTempFiles() {
        try {
            var writeStream = fs.createWriteStream(filePath);
            var mergeIndex = 0;

            function pipeNext() {
                if (mergeIndex >= tempFiles.length) {
                    writeStream.end();
                    return;
                }
                var tmpPath = tempFiles[mergeIndex];
                if (!tmpPath || !fs.existsSync(tmpPath)) {
                    mergeIndex++;
                    pipeNext();
                    return;
                }
                var readStream = fs.createReadStream(tmpPath);
                readStream.pipe(writeStream, { end: false });
                readStream.on('end', function () {
                    // 删除临时文件
                    try { fs.unlinkSync(tmpPath); } catch (e) {}
                    mergeIndex++;
                    pipeNext();
                });
                readStream.on('error', function (err) {
                    cleanupTempFiles();
                    reject(new Error('合并文件失败: ' + err.message));
                });
            }

            pipeNext();

            writeStream.on('finish', function () {
                task._status = 'completed';
                task._progress = 100;
                delete activeDownloads[task.id];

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
                log.info('完成: ' + filePath);
                resolve(filePath);
            });

            writeStream.on('error', function (err) {
                reject(new Error('写入文件失败: ' + err.message));
            });
        } catch (e) {
            cleanupTempFiles();
            reject(new Error('合并文件失败: ' + e.message));
        }
    }

    function cleanupTempFiles() {
        for (var i = 0; i < tempFiles.length; i++) {
            if (tempFiles[i]) {
                try { fs.unlinkSync(tempFiles[i]); } catch (e) {}
            }
        }
    }
}

function downloadSingleSegmentToFile(url, index, callback) {
    var urlObj;
    try { urlObj = new URL(url); } catch (e) {
        // URL 解析失败时也标记该段为失败，让上层统一清理临时文件
        callback(e);
        return;
    }

    var transport = urlObj.protocol === 'https:' ? require('https') : require('http');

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

        var tmpPath = path.join(DOWNLOAD_DIR, '_tmp_' + Date.now() + '_' + index + '.part');
        var tmpCreated = true;
        var ws = fs.createWriteStream(tmpPath);
        res.pipe(ws);
        ws.on('finish', function () { callback(null, tmpPath); });
        ws.on('error', function (e) {
            // 写入失败时尝试清理该临时文件
            if (tmpCreated) { try { fs.unlinkSync(tmpPath); } catch (e2) {} }
            callback(e);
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
 * 直接下载 mp4 或其他格式（流式写入，避免大文件 OOM）
 */
function downloadDirect(task, filePath, resolve, reject) {
    var urlObj;
    try { urlObj = new URL(task.url); } catch (e) { reject(e); return; }

    var transport = urlObj.protocol === 'https:' ? require('https') : require('http');
    var ws = fs.createWriteStream(filePath);
    var downloaded = 0;

    var req = transport.request({
        hostname: urlObj.hostname,
        path: urlObj.pathname + urlObj.search,
        method: 'GET',
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Referer': urlObj.protocol + '//' + urlObj.host
        },
        timeout: 300000
    }, function (res) {
        if (res.statusCode >= 400) {
            ws.close();
            try { fs.unlinkSync(filePath); } catch (e2) {}
            reject(new Error('HTTP ' + res.statusCode));
            return;
        }

        res.on('data', function (chunk) {
            downloaded += chunk.length;
            task._progress = Math.min(99, Math.round(downloaded / 1024 / 1024)); // MB 进度
            task._detail = Math.round(downloaded / 1024 / 1024) + 'MB';
            downloadEmitter.emit('progress', task);
        });

        res.pipe(ws);

        ws.on('finish', function () {
            task._status = 'completed';
            task._progress = 100;
            task._filePath = filePath;
            delete activeDownloads[task.id];

            completedDownloads.push({
                id: task.id,
                showName: task.showName,
                episodeLabel: task.episodeLabel,
                episodeNum: task.episodeNum,
                filePath: filePath,
                fileSize: fs.existsSync(filePath) ? fs.statSync(filePath).size : 0,
                downloadedAt: new Date().toISOString(),
                sourceUrl: task.url
            });
            saveRecords();

            downloadEmitter.emit('complete', task);
            log.info('完成: ' + filePath);
            resolve(filePath);
        });

        ws.on('error', function (err) {
            try { fs.unlinkSync(filePath); } catch (e2) {}
            reject(new Error('写入文件失败: ' + err.message));
        });
    });

    req.on('error', function (e) {
        try { fs.unlinkSync(filePath); } catch (e2) {}
        reject(e);
    });
    req.on('timeout', function () {
        req.destroy();
        ws.close();
        try { fs.unlinkSync(filePath); } catch (e2) {}
        reject(new Error('下载超时'));
    });
    req.end();
}

// HTTP 请求已迁移至 shared/http-client.js
// 调用方式：httpGet(url) 返回 { status, data, headers }，data 为响应内容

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
    // 安全检查：确保路径在 DOWNLOAD_DIR 内，防止路径遍历攻击
    var resolvedPath = path.resolve(filePath);
    var resolvedBase = path.resolve(DOWNLOAD_DIR);
    if (resolvedPath.indexOf(resolvedBase) !== 0) {
        console.log('[下载] 拒绝删除: 路径不在下载目录内 —', filePath);
        return false;
    }
    if (fs.existsSync(resolvedPath)) {
        fs.unlinkSync(resolvedPath);
    }
    completedDownloads = completedDownloads.filter(function (item) {
        return item.filePath !== filePath && item.filePath !== resolvedPath;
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
cleanupTempFiles();

// 清理残留临时文件（上次崩溃可能留下的 .part 文件）
function cleanupTempFiles() {
    try {
        var files = fs.readdirSync(DOWNLOAD_DIR);
        var now = Date.now();
        var cleaned = 0;
        for (var i = 0; i < files.length; i++) {
            if (files[i].indexOf('_tmp_') === 0 && files[i].indexOf('.part') !== -1) {
                var fp = path.join(DOWNLOAD_DIR, files[i]);
                try {
                    var stat = fs.statSync(fp);
                    // 只清理超过1小时的旧临时文件，避免误删正在进行的下载
                    if (now - stat.mtimeMs > 3600000) {
                        fs.unlinkSync(fp);
                        cleaned++;
                    }
                } catch (e) { /* 无法读取就跳过 */ }
            }
        }
        if (cleaned > 0) console.log('[下载] 清理了 ' + cleaned + ' 个残留临时文件');
    } catch (e) { /* downloads 目录可能不存在 */ }
}

module.exports = {
    downloadEpisode: downloadEpisode,
    getLocalLibrary: getLocalLibrary,
    getLocalShows: getLocalShows,
    deleteLocalEpisode: deleteLocalEpisode,
    getDownloadStatus: getDownloadStatus,
    getDownloadEmitter: getDownloadEmitter,
    DOWNLOAD_DIR: DOWNLOAD_DIR
};
