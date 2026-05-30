// movies.js - 电影板块（国产·韩国·日本·美国）
(function () {
    'use strict';

    function init() {
        initNav(); setActiveNav('movies');
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<h1 class="page-title">🎬 电影</h1>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇨🇳 国产电影</span><button class="scroll-row-more" data-cat="1">更多 →</button></div><div class="scroll-row-items" id="cnRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇰🇷 韩国电影</span><button class="scroll-row-more" data-cat="kr">更多 →</button></div><div class="scroll-row-items" id="krRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇯🇵 日本电影</span><button class="scroll-row-more" data-cat="jp">更多 →</button></div><div class="scroll-row-items" id="jpRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇺🇸 美国电影</span><button class="scroll-row-more" data-cat="us">更多 →</button></div><div class="scroll-row-items" id="usRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div id="fullGrid" style="display:none;"></div>';

        loadRow(1, 'cnRow');           // 国产电影 = 电影分类
        loadKoreanMovies();             // 韩国电影（本地目录）
        loadJapaneseMovies();            // 日本电影（popcornhive目录）
        loadRow(16, 'usRow');           // 美国电影 = 欧美分类

        document.addEventListener('click', function (e) {
            if (!e.target.hasAttribute('data-cat')) return;
            var cat = e.target.getAttribute('data-cat');
            var grid = document.getElementById('fullGrid');
            grid.style.display = ''; grid.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
            grid.scrollIntoView({ behavior: 'smooth' });

            var title = e.target.parentElement.querySelector('.scroll-row-title').textContent;

            if (cat === 'kr') {
                window.app.getKrMovies().then(function (catalog) {
                    renderFull(grid, title, catalog.map(function(v){return {name:v.name,image:v.img||'',rating:null,remarks:'🎬 韩影'};}));
                });
            } else if (cat === 'jp') {
                window.app.getJpMovies().then(function (catalog) {
                    renderFull(grid, title, catalog);
                });
            } else {
                var catId = parseInt(cat, 10);
                window.app.getCategoryVideos(catId, 1).then(function (d) {
                    renderFull(grid, title, d.videos || []);
                });
            }
        });
    }

    function loadRow(cat, rowId) {
        window.app.getCategoryVideos(cat, 1).then(function (d) {
            var row = document.getElementById(rowId);
            if (!row || !d.videos) return;
            var items = d.videos.slice(0, 10);
            row.innerHTML = items.map(buildCard).join('');
            bindClicks(row);
        });
    }

    function loadKoreanMovies() {
        window.app.getKrMovies().then(function (catalog) {
            var row = document.getElementById('krRow');
            if (!row || !catalog) return;
            var items = catalog.slice(0, 10);
            row.innerHTML = items.map(function (v) {
                return '<div class="poster-card" data-name="' + (v.name || '') + '">' +
                    (v.img ? '<img class="poster-img" src="' + v.img + '" loading="lazy">' : '<div class="poster-placeholder">🇰🇷</div>') +
                    '<div class="poster-title">' + (v.name || '') + '</div>' +
                    '<div class="poster-meta">' + (v.rating ? '⭐' + v.rating.toFixed(1) : '🎬 韩影') + '</div></div>';
            }).join('');
            bindClicks(row);
        });
    }

    function loadJapaneseMovies() {
        window.app.getJpMovies().then(function (catalog) {
            var row = document.getElementById('jpRow');
            if (!row || !catalog) return;
            var items = catalog.slice(0, 10);
            row.innerHTML = items.map(function (v) {
                return '<div class="poster-card" data-name="' + (v.name || '') + '">' +
                    (v.image ? '<img class="poster-img" src="' + v.image + '" loading="lazy">' : '<div class="poster-placeholder">🎬</div>') +
                    '<div class="poster-title">' + (v.name || '') + '</div>' +
                    '<div class="poster-meta">🍿 popcornhive</div></div>';
            }).join('');
            bindClicks(row);
        });
    }

    function renderFull(grid, title, items) {
        grid.innerHTML = '<h2 style="color:#fff;margin:16px 0;">' + title + ' · ' + items.length + '部</h2>' +
            '<div class="show-grid">' + items.map(buildCard).join('') + '</div>';
        bindClicks(grid);
    }

    function buildCard(v) {
        return '<div class="poster-card" data-name="' + (v.name || '') + '">' +
            (v.image ? '<img class="poster-img" src="' + v.image + '" loading="lazy">' : '<div class="poster-placeholder">🎬</div>') +
            '<div class="poster-title">' + (v.name || '') + '</div>' +
            '<div class="poster-meta">' + (v.rating ? '⭐' + v.rating.toFixed(1) : '') +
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
