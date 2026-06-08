// history.js - 历史页逻辑
// 职责：展示观看历史记录

(function () {
    'use strict';

    function init() {
        initNav();
        setActiveNav('history');

        var mainContent = document.getElementById('mainContent');
        if (!mainContent) {
            return;
        }

        mainContent.innerHTML =
            '<h1 class="page-title">🕐 观看历史</h1>' +
            '<div id="historyList"></div>';

        renderHistory();
    }

    function renderHistory() {
        var listEl = document.getElementById('historyList');
        var history = getHistory();

        if (history.length === 0) {
            listEl.innerHTML =
                '<div class="empty-state">' +
                '<div class="empty-icon">📺</div>' +
                '<div class="empty-text">还没有观看记录</div>' +
                '<button data-nav="home">去首页</button>' +
                '</div>';

            var btn = listEl.querySelector('button[data-nav]');
            if (btn) {
                btn.addEventListener('click', function () {
                    navigateTo('home');
                });
            }
            return;
        }

        var html = '';
        for (var i = 0; i < history.length; i++) {
            var h = history[i];
            var timeText = formatTimeAgo(h.watchedAt);
            html +=
                '<div class="episode-item" data-show-name="' + escAttr(h.showName) + '" data-ep-id="' + h.episodeId + '">' +
                '<img src="' + escAttr(h.showImage) + '" style="width:60px;height:84px;border-radius:6px;object-fit:cover;" alt="">' +
                '<div style="flex:1;min-width:0;">' +
                '<div class="ep-name" style="font-weight:500;">' + h.showName + '</div>' +
                '<div class="ep-number">S' + h.season + 'E' + h.episodeNumber + ' - ' + (h.episodeName || '第 ' + h.episodeNumber + ' 集') + '</div>' +
                '<div style="font-size:12px;color:#aaa;">' + timeText + '</div>' +
                '</div>' +
                '</div>';
        }
        listEl.innerHTML = html;

        var items = listEl.querySelectorAll('.episode-item');
        for (var j = 0; j < items.length; j++) {
            items[j].addEventListener('click', function () {
                var showName = this.getAttribute('data-show-name');
                window.location.href = getPagePrefix() + 'play.html?name=' + encodeURIComponent(showName);
            });
        }
    }

    /**
     * 将 ISO 时间格式化为 "x 分钟前" / "x 小时前" / "x 天前"
     */
    function formatTimeAgo(isoString) {
        var now = new Date();
        var then = new Date(isoString);
        var diffMs = now - then;

        var diffMinutes = Math.floor(diffMs / 60000);
        if (diffMinutes < 1) {
            return '刚刚';
        }
        if (diffMinutes < 60) {
            return diffMinutes + ' 分钟前';
        }

        var diffHours = Math.floor(diffMinutes / 60);
        if (diffHours < 24) {
            return diffHours + ' 小时前';
        }

        var diffDays = Math.floor(diffHours / 24);
        if (diffDays < 30) {
            return diffDays + ' 天前';
        }

        return then.toLocaleDateString('zh-CN');
    }

    function escHtml(str) {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function escAttr(str) {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    }

    init();
})();
