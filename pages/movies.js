// movies.js - 电影板块（本地目录秒开 + 在线API丰富）
(function () {
    'use strict';

    var _onlineCache = {};

    function init() {
        initNav(); setActiveNav('movies');
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<h1 class="page-title">🎬 电影</h1>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇨🇳 国产电影</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="movie-cn">‹</button>' +
            '<div class="scroll-row-items" id="cnRow"><div class="loading-spinner"><div class="spinner"></div></div></div>' +
            '<button class="scroll-arrow scroll-right" data-row="movie-cn">›</button></div>' +
            '<div class="scroll-hint" id="movie-cnHint"></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇰🇷 韩国电影</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="movie-kr">‹</button>' +
            '<div class="scroll-row-items" id="krRow"><div class="loading-spinner"><div class="spinner"></div></div></div>' +
            '<button class="scroll-arrow scroll-right" data-row="movie-kr">›</button></div>' +
            '<div class="scroll-hint" id="movie-krHint"></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇯🇵 日本电影</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="movie-jp">‹</button>' +
            '<div class="scroll-row-items" id="jpRow"><div class="loading-spinner"><div class="spinner"></div></div></div>' +
            '<button class="scroll-arrow scroll-right" data-row="movie-jp">›</button></div>' +
            '<div class="scroll-hint" id="movie-jpHint"></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🌍 欧美电影</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="movie-us">‹</button>' +
            '<div class="scroll-row-items" id="usRow"><div class="loading-spinner"><div class="spinner"></div></div></div>' +
            '<button class="scroll-arrow scroll-right" data-row="movie-us">›</button></div>' +
            '<div class="scroll-hint" id="movie-usHint"></div></div>';

        // 本地目录秒开
        loadLocalMovies('cn', 'cnRow');
        loadLocalMovies('us', 'usRow');
        loadKoreanMovies();
        loadJapaneseMovies();

        // 后台在线API
        loadOnline(1, 'cnRow');
        loadOnline(16, 'usRow');

        // 滚动箭头事件
        document.addEventListener('click', function (e) {
            if (!e.target.classList.contains('scroll-arrow')) return;
            var rowName = e.target.getAttribute('data-row');
            var row = document.getElementById(rowName.replace('movie-', '') + 'Row');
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

    function loadLocalMovies(sub, rowId) {
        window.app.getTypeCatalog('movie', sub).then(function (items) {
            if (items && items.length > 0) {
                var mapped = items.map(function (v) {
                    return { name: v.name, image: v.image || '', rating: v.rating, remarks: (v.genres||[]).slice(0,2).join('/') + ' · ' + v.year };
                });
                renderRow(rowId, mapped.slice(0, 10));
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

    function loadKoreanMovies() {
        window.app.getKrMovies().then(function (catalog) {
            var row = document.getElementById('krRow');
            if (!row || !catalog) return;
            row.innerHTML = catalog.slice(0, 10).map(function (v) {
                var img = v.img || v.image || '';
                return buildCard({ name: v.name, image: img, rating: v.rating, remarks: '韩影' });
            }).join('');
            bindCardClicks(row);
        });
    }

    function loadJapaneseMovies() {
        window.app.getJpMovies().then(function (catalog) {
            var row = document.getElementById('jpRow');
            if (!row || !catalog) return;
            row.innerHTML = catalog.slice(0, 10).map(function (v) {
                return buildCard({ name: v.name, image: v.image || '', rating: v.rating, remarks: '日影' });
            }).join('');
            bindCardClicks(row);
        });
    }

    function renderRow(rowId, items) {
        var row = document.getElementById(rowId);
        if (!row || !items || items.length === 0) {
            if (row) row.innerHTML = '<div class="empty-state"><div class="empty-text">暂无数据</div></div>';
            return;
        }
        // 保存本地数据引用供后续合并
        row._localItems = items;
        // 先显示本地数据（秒开），后续在线数据到达时合并
        row.innerHTML = items.map(buildCard).join('');
        bindCardClicks(row);
        if (_onlineCache[rowId]) {
            mergeLocalAndOnline(row, _onlineCache[rowId]);
        }
    }

    init();
})();
