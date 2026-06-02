// user.js - 用户主页（观看历史+收藏）
(function () {
    'use strict';

    function init() {
        initNav(); setActiveNav('user');
        if (!isLoggedIn()) { window.location.href = getPagePrefix() + 'login.html'; return; }

        var user = getCurrentUser();
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<div style="display:flex;align-items:center;gap:16px;padding:20px 0 16px;">' +
            '<div style="width:56px;height:56px;border-radius:50%;background:var(--accent);display:flex;align-items:center;justify-content:center;font-size:24px;">👤</div>' +
            '<div><h2 style="color:#fff;margin:0;">' + (user ? user.username : '') + '</h2>' +
            '<div style="font-size:12px;color:#888;">上次登录: ' + (user ? new Date(user.lastLogin).toLocaleString('zh-CN') : '') + '</div></div>' +
            '<button id="logoutBtn" style="padding:4px 16px;background:transparent;color:#f66;border:1px solid #f66;border-radius:4px;cursor:pointer;font-size:12px;">退出登录</button>' +
            '</div>' +
            '<div style="font-size:11px;color:#555;margin-bottom:20px;">⚠ 超过30天未登录将清除账号数据</div>' +
            '<div class="scroll-row-header"><span class="scroll-row-title">🕐 观看历史</span></div>' +
            '<div id="historyList"></div>' +
            '<div class="scroll-row-header" style="margin-top:24px;"><span class="scroll-row-title">⭐ 我的收藏</span></div>' +
            '<div id="favList"></div>';

        document.getElementById('logoutBtn').addEventListener('click', logout);

        renderHistory();
        renderFavorites();
    }

    function renderHistory() {
        var el = document.getElementById('historyList');
        var history = getHistory().slice(0, 30);
        if (!history.length) { el.innerHTML = '<div class="empty-state"><div class="empty-text">暂无观看记录</div></div>'; return; }
        var html = '';
        for (var i = 0; i < history.length; i++) {
            var h = history[i];
            html += '<div class="library-ep-item" data-show="' + (h.showName||'') + '" style="cursor:pointer;">' +
                '<span>' + (h.showName||'') + '</span><span style="color:#888;font-size:12px;">' + (h.episodeName||'') + '</span>' +
                '<span style="color:#555;font-size:11px;margin-left:auto;">' + fmtTime(h.watchedAt) + '</span></div>';
        }
        el.innerHTML = html;
        el.querySelectorAll('.library-ep-item').forEach(function (item) {
            item.addEventListener('click', function () {
                window.location.href = getPagePrefix() + 'play.html?name=' + encodeURIComponent(this.getAttribute('data-show'));
            });
        });
    }

    function renderFavorites() {
        var el = document.getElementById('favList');
        var favs = getFavorites();
        if (!favs.length) { el.innerHTML = '<div class="empty-state"><div class="empty-text">暂无收藏</div></div>'; return; }
        var html = '<div class="show-grid">';
        for (var i = 0; i < favs.length; i++) {
            var f = favs[i];
            var initial = (f.name||'影').charAt(0);
            var colors = ['#e74c3c','#e67e22','#f1c40f','#2ecc71','#3498db','#9b59b6','#1abc9c','#e91e63'];
            var colorIdx = 0;
            for (var ci = 0; ci < (f.name||'').length; ci++) { colorIdx += (f.name||'').charCodeAt(ci); }
            var bgColor = colors[colorIdx % colors.length];
            html += '<div class="poster-card" data-name="' + (f.name||'') + '">' +
                (f.image ? '<img class="poster-img" src="' + f.image + '" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\';">' +
                '<div class="poster-placeholder" style="display:none;background:' + bgColor + ';font-size:40px;font-weight:700;color:#fff;">' + initial + '</div>' :
                '<div class="poster-placeholder" style="background:' + bgColor + ';font-size:40px;font-weight:700;color:#fff;">' + initial + '</div>') +
                '<div class="poster-title">' + (f.name||'') + '</div></div>';
        }
        html += '</div>';
        el.innerHTML = html;
        el.querySelectorAll('.poster-card').forEach(function (c) {
            c.addEventListener('click', function () {
                window.location.href = getPagePrefix() + 'play.html?name=' + encodeURIComponent(this.getAttribute('data-name'));
            });
        });
    }

    function fmtTime(iso) {
        if (!iso) return '';
        var d = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
        if (d < 1) return '刚刚';
        if (d < 60) return d + '分钟前';
        if (d < 1440) return Math.floor(d / 60) + '小时前';
        return Math.floor(d / 1440) + '天前';
    }

    init();
})();
