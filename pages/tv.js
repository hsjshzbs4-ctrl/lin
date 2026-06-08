// tv.js - 电视剧板块（本地目录秒开 + AppleCMS 合并丰富）
(function () {
    'use strict';

    var _onlineCache = {};

    function init() {
        initNav(); setActiveNav('tv');
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<h1 class="page-title">📺 电视剧</h1>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇨🇳 国产剧</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="tv-cn">‹</button>' +
            '<div class="scroll-row-items" id="cnRow"><div class="loading-spinner"><div class="spinner"></div></div></div>' +
            '<button class="scroll-arrow scroll-right" data-row="tv-cn">›</button></div>' +
            '<div class="scroll-hint" id="tv-cnHint"></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇰🇷 韩剧</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="tv-kr">‹</button>' +
            '<div class="scroll-row-items" id="krRow"><div class="loading-spinner"><div class="spinner"></div></div></div>' +
            '<button class="scroll-arrow scroll-right" data-row="tv-kr">›</button></div>' +
            '<div class="scroll-hint" id="tv-krHint"></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇺🇸 美剧</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="tv-us">‹</button>' +
            '<div class="scroll-row-items" id="usRow"><div class="loading-spinner"><div class="spinner"></div></div></div>' +
            '<button class="scroll-arrow scroll-right" data-row="tv-us">›</button></div>' +
            '<div class="scroll-hint" id="tv-usHint"></div></div>';

        // 本地目录秒开
        loadLocal('tv', 'cn', 'cnRow');
        loadLocal('tv', 'kr', 'krRow');
        loadLocal('tv', 'us', 'usRow');

        // 后台在线API合并
        loadOnline(13, 'cnRow');
        loadOnline(15, 'krRow');
        loadOnline(16, 'usRow');

        // 滚动箭头事件
        document.addEventListener('click', function (e) {
            if (!e.target.classList.contains('scroll-arrow')) return;
            var rowName = e.target.getAttribute('data-row');
            var row = document.getElementById(rowName.replace('tv-', '') + 'Row');
            if (!row) return;
            var amount = 172 * 4;
            if (e.target.classList.contains('scroll-left')) {
                row.scrollBy({ left: -amount, behavior: 'smooth' });
            } else {
                if (row.scrollLeft >= row.scrollWidth - row.clientWidth - 5) {
                    var h = document.getElementById(rowName + 'Hint');
                    if (h) { h.textContent = '小主，到底了!!!'; h.style.display = ''; setTimeout(function () { h.style.display = 'none'; }, 2500); }
                    return;
                }
                row.scrollBy({ left: amount, behavior: 'smooth' });
            }
        });
    }

    function loadLocal(type, sub, rowId) {
        window.app.getTypeCatalog(type, sub).then(function (items) {
            if (items && items.length > 0) {
                var mapped = items.map(function (v) {
                    return { name: v.name, image: v.image || '', rating: v.rating, remarks: (v.genres||[]).slice(0,2).join('/') + ' · ' + v.year };
                });
                var row = document.getElementById(rowId);
                row._localItems = mapped;
                row.innerHTML = mapped.slice(0, 10).map(buildCard).join('');
                bindCardClicks(row);
                if (_onlineCache[rowId]) mergeLocalAndOnline(row, _onlineCache[rowId]);
            }
        }).catch(function () {});
    }

    function loadOnline(catId, rowId) {
        window.app.getCategoryVideos(catId, 1).then(function (d) {
            if (d && d.videos && d.videos.length > 0) {
                _onlineCache[rowId] = d.videos;
                var row = document.getElementById(rowId);
                mergeLocalAndOnline(row, d.videos);
            }
        }).catch(function () {});
    }

    init();
})();
