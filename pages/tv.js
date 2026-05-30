// tv.js - 电视剧板块（国产剧·韩剧·美剧）
(function () {
    'use strict';
    var currentCat = 13;
    var allVideos = [];

    function init() {
        initNav(); setActiveNav('tv');
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<h1 class="page-title">📺 电视剧</h1>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇨🇳 国产剧</span><button class="scroll-row-more" data-cat="13">更多 →</button></div><div class="scroll-row-items" id="cnRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇰🇷 韩剧</span><button class="scroll-row-more" data-cat="15">更多 →</button></div><div class="scroll-row-items" id="krRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇺🇸 美剧</span><button class="scroll-row-more" data-cat="16">更多 →</button></div><div class="scroll-row-items" id="usRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div id="fullGrid" style="display:none;"></div>';

        loadRow(13, 'cnRow');
        loadRow(15, 'krRow');
        loadRow(16, 'usRow');

        document.addEventListener('click', function (e) {
            if (e.target.hasAttribute('data-cat')) {
                var cat = parseInt(e.target.getAttribute('data-cat'), 10);
                currentCat = cat;
                var grid = document.getElementById('fullGrid');
                grid.style.display = ''; grid.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
                window.app.getCategoryVideos(cat, 1).then(function (d) {
                    allVideos = d.videos || [];
                    grid.innerHTML = '<h2 style="color:#fff;margin:16px 0;">' + e.target.parentElement.querySelector('.scroll-row-title').textContent + ' · ' + d.total + '部</h2><div class="show-grid">' +
                        allVideos.map(buildCard).join('') + '</div>';
                    bindClicks(grid);
                });
                grid.scrollIntoView({ behavior: 'smooth' });
            }
        });
    }

    function loadRow(cat, rowId) {
        window.app.getCategoryVideos(cat, 1).then(function (d) {
            var row = document.getElementById(rowId);
            if (!row || !d.videos) return;
            row.innerHTML = d.videos.slice(0, 10).map(buildCard).join('');
            bindClicks(row);
        });
    }

    function buildCard(v) {
        return '<div class="poster-card" data-name="' + (v.name || '') + '">' +
            (v.image ? '<img class="poster-img" src="' + v.image + '" loading="lazy">' : '<div class="poster-placeholder">📺</div>') +
            '<div class="poster-title">' + (v.name || '') + '</div>' +
            '<div class="poster-meta">' + (v.rating ? '⭐' + v.rating.toFixed(1) : '') + (v.remarks ? ' · ' + v.remarks : '') + '</div></div>';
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
