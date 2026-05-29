// player-core.js - 播放器核心模块
// 职责：创建和管理 HTML5 video 播放器

/**
 * 创建播放器实例
 * @param {HTMLElement} container - 播放器容器元素
 * @param {string} videoUrl - 视频文件 URL
 * @returns {Object} 播放器控制对象
 */
function createPlayer(container, videoUrl) {
    // 清空容器
    container.innerHTML = '';

    // 创建 video 元素
    var video = document.createElement('video');
    video.src = videoUrl;
    video.controls = true;
    video.style.width = '100%';
    video.style.height = '100%';
    video.style.objectFit = 'contain';
    video.setAttribute('playsinline', '');
    container.appendChild(video);

    var playerObj = {
        videoElement: video,
        play: function () {
            video.play().catch(function (err) {
                console.log('播放失败:', err.message);
            });
        },
        pause: function () {
            video.pause();
        },
        seek: function (timeInSeconds) {
            video.currentTime = timeInSeconds;
        },
        getCurrentTime: function () {
            return video.currentTime;
        },
        getDuration: function () {
            return video.duration;
        },
        setSource: function (newUrl) {
            video.src = newUrl;
        },
        destroy: function () {
            video.pause();
            video.src = '';
            video.remove();
        },
        onError: function (callback) {
            video.addEventListener('error', function () {
                var errorMessage = '视频加载失败';
                if (video.error) {
                    errorMessage = video.error.message || errorMessage;
                }
                callback(errorMessage);
            });
        },
        onReady: function (callback) {
            video.addEventListener('loadedmetadata', function () {
                callback();
            });
        }
    };

    return playerObj;
}

/**
 * 显示播放器错误界面
 * @param {HTMLElement} container - 播放器容器
 * @param {string} message - 错误信息
 * @param {Function} onRetry - 重试回调
 */
function showPlayerError(container, message, onRetry) {
    container.innerHTML =
        '<div class="player-error">' +
        '<div style="font-size:14px;margin-bottom:12px;">' + message + '</div>' +
        '<button onclick="arguments[0].stopPropagation();" id="retryBtn">切换播放源</button>' +
        '</div>';

    var retryBtn = container.querySelector('#retryBtn');
    if (retryBtn && onRetry) {
        retryBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            onRetry();
        });
    }
}
