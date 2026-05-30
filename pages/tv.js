// tv.js - 电视剧板块（本地目录秒开 + AppleCMS 后台丰富）
(function () {
    'use strict';

    function init() {
        initNav(); setActiveNav('tv');
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<h1 class="page-title">📺 电视剧</h1>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇨🇳 国产剧</span></div><div class="scroll-row-items" id="cnRow"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇰🇷 韩剧</span></div><div class="scroll-row-items" id="krRow"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇺🇸 美剧</span></div><div class="scroll-row-items" id="usRow"><div class="loading-spinner"><div class="spinner"></div></div></div></div>';

        // 本地目录秒开
        loadLocal('tv', 'cn', 'cnRow');
        loadLocal('tv', 'kr', 'krRow');
        loadLocal('tv', 'us', 'usRow');

        // 后台在线API丰富
        loadOnline(13, 'cnRow');
        loadOnline(15, 'krRow');
        loadOnline(16, 'usRow');
    }

    function loadLocal(type, sub, rowId) {
        window.app.getTypeCatalog(type, sub).then(function (items) {
            if (items && items.length > 0) {
                var mapped = items.map(function (v) {
                    return { name: v.name, image: '', rating: v.rating, remarks: (v.genres||[]).slice(0,2).join('/') + ' · ' + v.year };
                });
                renderRow(rowId, mapped.slice(0, 10));
            }
        }).catch(function () {});
    }

    function loadOnline(catId, rowId) {
        window.app.getCategoryVideos(catId, 1).then(function (d) {
            if (d && d.videos && d.videos.length > 0) {
                var row = document.getElementById(rowId);
                if (row) {
                    row.innerHTML = d.videos.slice(0, 10).map(buildCard).join('');
                    bindClicks(row);
                }
            }
        }).catch(function () {});
    }

    function renderRow(rowId, items) {
        var row = document.getElementById(rowId);
        if (!row || !items || items.length === 0) {
            if (row) row.innerHTML = '<div class="empty-state"><div class="empty-text">暂无数据</div></div>';
            return;
        }
        row.innerHTML = items.map(buildCard).join('');
        bindClicks(row);
    }

    function buildCard(v) {
        return '<div class="poster-card" data-name="' + (v.name || '') + '">' +
            (v.image ? '<img class="poster-img" src="' + v.image + '" loading="lazy">' : '<div class="poster-placeholder">📺</div>') +
            '<div class="poster-title">' + (v.name || '') + '</div>' +
            '<div class="poster-meta">' + (v.rating ? '⭐' + (typeof v.rating==='number'?v.rating.toFixed(1):v.rating) : '') +
            (v.remarks ? ' · ' + v.remarks : '') + '</div></div>';
    }

    function bindClicks(el) {
        el.querySelectorAll('.poster-card').forEach(function (c) {
            c.addEventListener('click', function () {
                window.location.href = getPagePrefix() + 'play.html?name=' + encodeURIComponent(this.getAttribute('data-name'));
            });
        });
    }

    init();
})();
