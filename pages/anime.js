// anime.js - 动漫板块（国产·日本·韩国）
(function () {
    'use strict';

    function init() {
        initNav(); setActiveNav('anime');
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<h1 class="page-title">🎌 动漫</h1>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇨🇳 国产动漫</span><button class="scroll-row-more" data-cat="cn">更多 →</button></div><div class="scroll-row-items" id="cnRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇯🇵 日本动漫</span><button class="scroll-row-more" data-cat="jp">更多 →</button></div><div class="scroll-row-items" id="jpRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇰🇷 韩国动漫</span><button class="scroll-row-more" data-cat="kr">更多 →</button></div><div class="scroll-row-items" id="krRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div id="fullGrid" style="display:none;"></div>';

        loadRow('2', 'cnRow');    // 国产动漫
        loadRow('1', 'jpRow');    // 日本动漫
        loadRow('kr', 'krRow');   // 韩国动漫

        document.addEventListener('click', function (e) {
            if (!e.target.hasAttribute('data-cat')) return;
            var cat = e.target.getAttribute('data-cat');
            var grid = document.getElementById('fullGrid');
            grid.style.display = ''; grid.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
            grid.scrollIntoView({ behavior: 'smooth' });

            var title = e.target.parentElement.querySelector('.scroll-row-title').textContent;

            window.app.getAnimeCatalog(cat === 'cn' ? '2' : cat === 'jp' ? '1' : 'kr').then(function (items) {
                if (items && items.length > 0) {
                    grid.innerHTML = '<h2 style="color:#fff;margin:16px 0;">' + title + ' · ' + items.length + '部</h2>' +
                        '<div class="show-grid">' + items.map(buildCard).join('') + '</div>';
                    bindClicks(grid);
                } else {
                    var appleCat = cat === 'kr' ? '40' : (cat === 'jp' ? '40' : '38');
                    window.app.getCategoryVideos(parseInt(appleCat), 1).then(function (d) {
                        var list = (d.videos || []).map(function (v) {
                            return { name: v.name || '', image: v.image || '', rating: v.rating, year: v.remarks || '' };
                        });
                        grid.innerHTML = '<h2 style="color:#fff;margin:16px 0;">' + title + ' · ' + list.length + '部</h2>' +
                            '<div class="show-grid">' + list.map(buildCard).join('') + '</div>';
                        bindClicks(grid);
                    });
                }
            });
        });
    }

    function loadRow(cat, rowId) {
        window.app.getAnimeCatalog(cat).then(function (items) {
            var row = document.getElementById(rowId);
            if (!row) return;

            if (items && items.length > 0) {
                row.innerHTML = items.slice(0, 10).map(buildCard).join('');
                bindClicks(row);
            } else {
                // 本地目录空 → AppleCMS 动漫分类
                var appleCat = cat === 'kr' ? '40' : (cat === '1' ? '40' : '38');
                window.app.getCategoryVideos(parseInt(appleCat), 1).then(function (d) {
                    items = (d.videos || []).slice(0, 10).map(function (v) {
                        return { name: v.name || '', image: v.image || '', rating: v.rating, year: v.remarks || '' };
                    });
                    row.innerHTML = items.map(buildCard).join('');
                    bindClicks(row);
                }).catch(function () {
                    row.innerHTML = '<div class="empty-state"><div class="empty-text">暂无动漫</div></div>';
                });
            }
        });
    }

    function buildCard(v) {
        return '<div class="poster-card" data-name="' + (v.name || '') + '">' +
            (v.image ? '<img class="poster-img" src="' + v.image + '" loading="lazy">' : '<div class="poster-placeholder">🎌</div>') +
            '<div class="poster-title">' + (v.name || '') + '</div>' +
            '<div class="poster-meta">' + (v.rating ? '⭐' + v.rating.toFixed(1) : '') +
            (v.year ? ' · ' + v.year : '') + '</div></div>';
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
