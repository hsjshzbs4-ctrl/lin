// movies.js - 电影板块（本地目录秒开 → 后台API更新）
(function () {
    'use strict';

    function init() {
        initNav(); setActiveNav('movies');
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<div style="display:flex;gap:12px;margin:16px 0 8px;">' +
            '<div class="search-box" style="flex:1;"><span class="search-icon">🔍</span><input type="text" id="movieSearchInput" placeholder="搜索电影..."></div>' +
            '<button id="movieSearchBtn" style="padding:8px 20px;background:var(--accent);color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:14px;">搜索</button>' +
            '</div>' +
            '<div id="searchResults" style="display:none;"></div>' +

            '<div class="genre-tags" id="movieGenres">' +
            '<span class="genre-tag active" data-type="">全部</span>' +
            '<span class="genre-tag" data-type="动作">🥊 动作</span>' +
            '<span class="genre-tag" data-type="喜剧">😂 喜剧</span>' +
            '<span class="genre-tag" data-type="科幻">🚀 科幻</span>' +
            '<span class="genre-tag" data-type="恐怖">👻 恐怖</span>' +
            '<span class="genre-tag" data-type="剧情">🎭 剧情</span>' +
            '<span class="genre-tag" data-type="爱情">💕 爱情</span>' +
            '<span class="genre-tag" data-type="动画">🎨 动画</span>' +
            '</div>' +

            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇨🇳 国产电影</span></div><div class="scroll-row-items" id="cnRow"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇰🇷 韩国电影</span></div><div class="scroll-row-items" id="krRow"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇯🇵 日本电影</span></div><div class="scroll-row-items" id="jpRow"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🌍 欧美电影</span></div><div class="scroll-row-items" id="usRow"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div id="fullGrid" style="display:none;"></div>';

        // 本地目录秒开
        loadLocalCatalog();
        // 后台加载在线API
        loadOnlineAPI();

        // 搜索
        var si = document.getElementById('movieSearchInput');
        var sb = document.getElementById('movieSearchBtn');
        function doSearch() {
            var q = si.value.trim();
            if (!q) return;
            var grid = document.getElementById('searchResults');
            grid.style.display = '';
            grid.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
            grid.scrollIntoView({ behavior: 'smooth' });

            window.app.searchVideo(q, 1).then(function (results) {
                if (!results || results.length === 0) {
                    grid.innerHTML = '<div class="empty-state"><div class="empty-icon">🔍</div><div class="empty-text">未找到「' + q + '」</div></div>';
                    return;
                }
                var movieResults = results.filter(function (r) {
                    var t = (r.extra && r.extra.typeName || '').toLowerCase();
                    return t.indexOf('剧') === -1 && t.indexOf('综艺') === -1 && t.indexOf('动漫') === -1;
                });
                if (movieResults.length === 0) movieResults = results;

                var unique = {};
                var items = [];
                for (var i = 0; i < movieResults.length; i++) {
                    var key = movieResults[i].title || '';
                    if (!unique[key]) { unique[key] = true; items.push({ name: movieResults[i].title || '', image: '', rating: null, remarks: (movieResults[i].extra && movieResults[i].extra.typeName || '') + ' · ' + (movieResults[i].extra && movieResults[i].extra.vodYear || '') }); }
                }
                grid.innerHTML = '<h2 style="color:#fff;margin:16px 0;">🔍 「' + q + '」· ' + items.length + '部</h2>' +
                    '<div class="show-grid">' + items.slice(0, 20).map(buildCard).join('') + '</div>';
                bindClicks(grid);
            }).catch(function () {
                grid.innerHTML = '<div class="empty-state"><div class="empty-text">搜索失败，请重试</div></div>';
            });
        }
        sb.addEventListener('click', doSearch);
        si.addEventListener('keydown', function (e) { if (e.key === 'Enter') doSearch(); });

        // 分类标签
        var allLocalMovies = [];
        document.getElementById('movieGenres').addEventListener('click', function (e) {
            if (!e.target.hasAttribute('data-type')) return;
            var tags = document.querySelectorAll('#movieGenres .genre-tag');
            for (var i = 0; i < tags.length; i++) tags[i].classList.remove('active');
            e.target.classList.add('active');
            var genre = e.target.getAttribute('data-type');
            var row = document.getElementById('cnRow');
            var filtered = genre ? allLocalMovies.filter(function (v) {
                return (v.typeName || v.remarks || '').indexOf(genre) !== -1;
            }) : allLocalMovies;
            renderRow(row, filtered.slice(0, 12));
        });
    }

    // ========== 本地目录（year-catalog.js 秒开） ==========
    function loadLocalCatalog() {
        // 国产电影
        window.app.getTypeCatalog('movie', 'cn').then(function (items) {
            var row = document.getElementById('cnRow');
            allLocalMovies = (items || []).map(function (v) {
                return { name: v.name, image: '', rating: v.rating, typeName: (v.genres || []).join('/'), remarks: v.year || '' };
            });
            renderRow(row, allLocalMovies.slice(0, 12));
        }).catch(function () {
            document.getElementById('cnRow').innerHTML = '<div class="empty-state"><div class="empty-text">暂无数据</div></div>';
        });
        // 欧美电影
        window.app.getTypeCatalog('movie', 'us').then(function (items) {
            var row = document.getElementById('usRow');
            renderRow(row, (items || []).slice(0, 12).map(function (v) {
                return { name: v.name, image: '', rating: v.rating, typeName: (v.genres || []).join('/'), remarks: v.year || '' };
            }));
        }).catch(function () {
            document.getElementById('usRow').innerHTML = '<div class="empty-state"><div class="empty-text">暂无数据</div></div>';
        });
        // 韩国电影
        window.app.getKrMovies().then(function (catalog) {
            var row = document.getElementById('krRow');
            if (!row || !catalog) return;
            row.innerHTML = catalog.slice(0, 12).map(function (v) {
                return '<div class="poster-card" data-name="' + (v.name || '') + '">' +
                    (v.img ? '<img class="poster-img" src="' + v.img + '" loading="lazy">' : '<div class="poster-placeholder">🇰🇷</div>') +
                    '<div class="poster-title">' + (v.name || '') + '</div>' +
                    '<div class="poster-meta">' + (v.rating ? '⭐' + v.rating.toFixed(1) : '🎬 韩影') + '</div></div>';
            }).join('');
            bindClicks(row);
        });
        // 日本电影
        window.app.getJpMovies().then(function (catalog) {
            var row = document.getElementById('jpRow');
            if (!row || !catalog) return;
            row.innerHTML = catalog.slice(0, 12).map(function (v) {
                return '<div class="poster-card" data-name="' + (v.name || '') + '">' +
                    (v.image ? '<img class="poster-img" src="' + v.image + '" loading="lazy">' : '<div class="poster-placeholder">🎬</div>') +
                    '<div class="poster-title">' + (v.name || '') + '</div>' +
                    '<div class="poster-meta">🍿 popcornhive</div></div>';
            }).join('');
            bindClicks(row);
        });
    }

    // ========== 在线API（后台更新，不阻塞） ==========
    function loadOnlineAPI() {
        var timeout = setTimeout(function () {
            // 15s后如果还没更新，不管了（本地数据已经显示了）
        }, 15000);

        // 国产电影
        window.app.getCategoryVideos(1, 1).then(function (d) {
            if (d && d.videos && d.videos.length > 0) {
                var row = document.getElementById('cnRow');
                row.innerHTML = d.videos.slice(0, 12).map(buildCard).join('');
                bindClicks(row);
            }
        }).catch(function () {});

        // 欧美电影
        window.app.getCategoryVideos(16, 1).then(function (d) {
            if (d && d.videos && d.videos.length > 0) {
                var row = document.getElementById('usRow');
                row.innerHTML = d.videos.slice(0, 12).map(buildCard).join('');
                bindClicks(row);
            }
        }).catch(function () {});
    }

    var allLocalMovies = [];

    function renderRow(row, items) {
        if (!row) return;
        if (!items || items.length === 0) {
            row.innerHTML = '<div class="empty-state"><div class="empty-text">暂无电影</div></div>';
            return;
        }
        row.innerHTML = items.map(buildCard).join('');
        bindClicks(row);
    }

    function buildCard(v) {
        return '<div class="poster-card" data-name="' + (v.name || '') + '">' +
            (v.image ? '<img class="poster-img" src="' + v.image + '" loading="lazy" onerror="this.parentElement.innerHTML=\\'<div class=\\'poster-placeholder\\'>🎬</div>\\'">' : '<div class="poster-placeholder">🎬</div>') +
            '<div class="poster-title">' + (v.name || '') + '</div>' +
            '<div class="poster-meta">' +
            (v.rating ? '⭐' + (typeof v.rating === 'number' ? v.rating.toFixed(1) : v.rating) + ' ' : '') +
            (v.typeName || v.remarks || '') + '</div></div>';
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
