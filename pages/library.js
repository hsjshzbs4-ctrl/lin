// library.js - 本地剧集库
// 职责：展示已下载的本地剧集，点击直接播放本地 MP4

(function () {
    'use strict';

    function init() {
        initNav();
        setActiveNav('library');

        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<h1 class="page-title">💾 我的剧集</h1>' +
            '<div id="libraryContent"></div>';

        loadLibrary();
    }

    function loadLibrary() {
        var content = document.getElementById('libraryContent');
        if (!content) return;

        content.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';

        window.app.getLocalShows().then(function (shows) {
            var showNames = Object.keys(shows);

            if (showNames.length === 0) {
                content.innerHTML =
                    '<div class="empty-state">' +
                    '<div class="empty-icon">📭</div>' +
                    '<div class="empty-text">还没有下载的剧集</div>' +
                    '<div style="font-size:13px;color:#888;margin-bottom:16px;">去首页找剧，点击下载按钮即可保存到本地</div>' +
                    '<button data-nav="home">去首页</button>' +
                    '</div>';

                var btn = content.querySelector('button[data-nav]');
                if (btn) btn.addEventListener('click', function () { navigateTo('home'); });
                return;
            }

            var html = '';
            for (var i = 0; i < showNames.length; i++) {
                var showName = showNames[i];
                var episodes = shows[showName];
                var coverImg = episodes[0]._cover || '';

                html += '<div class="library-show">';
                html += '<div class="library-show-header">' +
                    '<span style="font-size:16px;font-weight:600;">📁 ' + showName + '</span>' +
                    '<span style="font-size:13px;color:#888;">' + episodes.length + ' 集已下载</span>' +
                    '</div>';

                html += '<div class="library-episodes">';
                for (var e = 0; e < episodes.length; e++) {
                    var ep = episodes[e];
                    var sizeText = ep.fileSize ? formatFileSize(ep.fileSize) : '';
                    html +=
                        '<div class="library-ep-item" data-path="' + escapeAttr(ep.filePath) + '" data-show="' + escapeAttr(ep.showName) + '" data-ep="' + escapeAttr(ep.episodeLabel) + '">' +
                        '<span class="ep-number">' + (ep.episodeLabel || '第' + (e + 1) + '集') + '</span>' +
                        '<span class="ep-name" style="flex:1;">' + showName + '</span>' +
                        '<span style="font-size:11px;color:#888;">' + sizeText + '</span>' +
                        '<button class="library-del-btn" data-path="' + escapeAttr(ep.filePath) + '" title="删除">🗑</button>' +
                        '</div>';
                }
                html += '</div></div>';
            }

            content.innerHTML = html;

            // 绑定播放点击
            var items = content.querySelectorAll('.library-ep-item');
            for (var j = 0; j < items.length; j++) {
                items[j].addEventListener('click', function (e) {
                    // 忽略删除按钮
                    if (e.target.classList.contains('library-del-btn')) return;

                    var filePath = this.getAttribute('data-path');
                    var showName = this.getAttribute('data-show');
                    var epLabel = this.getAttribute('data-ep');
                    playLocalFile(filePath, showName, epLabel);
                });
            }

            // 绑定删除按钮
            var delBtns = content.querySelectorAll('.library-del-btn');
            for (var d = 0; d < delBtns.length; d++) {
                delBtns[d].addEventListener('click', function (e) {
                    e.stopPropagation();
                    var filePath = this.getAttribute('data-path');
                    if (confirm('确定删除这个文件吗？')) {
                        window.app.deleteLocalEpisode(filePath).then(function () {
                            loadLibrary(); // 刷新
                        });
                    }
                });
            }
        });
    }

    function playLocalFile(filePath, showName, epLabel) {
        // 通过 file:// 协议播放本地文件
        var encodedPath = filePath.replace(/\\/g, '/');
        var playUrl = getPagePrefix() + 'play.html' +
            '?local=' + encodeURIComponent(encodedPath) +
            '&name=' + encodeURIComponent(showName) +
            '&ep=' + encodeURIComponent(epLabel);
        window.location.href = playUrl;
    }

    function formatFileSize(bytes) {
        if (!bytes) return '';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    }

    function escapeAttr(str) {
        return (str || '').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    }

    init();
})();
