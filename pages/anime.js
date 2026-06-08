// anime.js - 动漫板块（本地目录秒开 + AppleCMS后台丰富）
(function () {
    'use strict';

    function init() {
        initNav(); setActiveNav('anime');
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<h1 class="page-title">🎌 动漫</h1>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇨🇳 国产动漫</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="anime-cn">‹</button>' +
            '<div class="scroll-row-items" id="cnRow"><div class="loading-spinner"><div class="spinner"></div></div></div>' +
            '<button class="scroll-arrow scroll-right" data-row="anime-cn">›</button></div>' +
            '<div class="scroll-hint" id="anime-cnHint"></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇯🇵 日本动漫</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="anime-jp">‹</button>' +
            '<div class="scroll-row-items" id="jpRow"><div class="loading-spinner"><div class="spinner"></div></div></div>' +
            '<button class="scroll-arrow scroll-right" data-row="anime-jp">›</button></div>' +
            '<div class="scroll-hint" id="anime-jpHint"></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🎬 动漫剧场</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="anime-th">‹</button>' +
            '<div class="scroll-row-items" id="thRow"><div class="loading-spinner"><div class="spinner"></div></div></div>' +
            '<button class="scroll-arrow scroll-right" data-row="anime-th">›</button></div>' +
            '<div class="scroll-hint" id="anime-thHint"></div></div>';

        // 本地目录秒开（anime-catalog + year-catalog 合并）
        loadLocalAnime('cn', 'cnRow');
        loadLocalAnime('jp', 'jpRow');
        loadLocalAnime('movie', 'thRow');

        // 后台在线API
        loadOnline(38, 'cnRow');
        loadOnline(40, 'jpRow');
        loadOnline(40, 'thRow');

        // 滚动箭头事件
        document.addEventListener('click', function (e) {
            if (!e.target.classList.contains('scroll-arrow')) return;
            var rowName = e.target.getAttribute('data-row');
            var row = document.getElementById(rowName.replace('anime-', '') + 'Row');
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

    function loadLocalAnime(cat, rowId) {
        // 合并 anime-catalog 本地目录 + year-catalog 数据
        var catMap = { cn: '2', jp: '1', movie: '20' };
        var typeMap = { cn: 'cn', jp: 'jp', movie: 'movie' };

        Promise.all([
            window.app.getAnimeCatalog(catMap[cat] || '1').catch(function () { return []; }),
            window.app.getTypeCatalog('anime', typeMap[cat] || 'jp').catch(function () { return []; })
        ]).then(function (results) {
            var seen = {};
            var merged = [];
            var all = (results[0] || []).concat((results[1] || []).map(function (v) {
                return { name: v.name, image: v.image || '', rating: v.rating, year: v.year || '', status: '' };
            }));
            for (var i = 0; i < all.length; i++) {
                if (!seen[all[i].name]) { seen[all[i].name] = true; merged.push(all[i]); }
            }
            renderRow(rowId, merged.slice(0, 12));
        });
    }

    function loadOnline(catId, rowId) {
        window.app.getCategoryVideos(catId, 1).then(function (d) {
            if (d && d.videos && d.videos.length > 0) {
                var row = document.getElementById(rowId);
                if (row) {
                    row.innerHTML = d.videos.slice(0, 12).map(buildCard).join('');
                    bindCardClicks(row);
                }
            }
        }).catch(function () {});
    }

    function renderRow(rowId, items) {
        var row = document.getElementById(rowId);
        if (!row || !items || items.length === 0) {
            if (row) row.innerHTML = '<div class="empty-state"><div class="empty-text">暂无动漫</div></div>';
            return;
        }
        row.innerHTML = items.map(buildCard).join('');
        bindCardClicks(row);
    }

    init();
})();
