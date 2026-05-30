// movies.js - 电影板块（热门·国产·韩国·日本·欧美·搜索）
(function () {
    'use strict';

    function init() {
        initNav(); setActiveNav('movies');
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            // 搜索栏
            '<div style="display:flex;gap:12px;margin:16px 0 8px;">' +
            '<div class="search-box" style="flex:1;"><span class="search-icon">🔍</span><input type="text" id="movieSearchInput" placeholder="搜索电影..."></div>' +
            '<button id="movieSearchBtn" style="padding:8px 20px;background:var(--accent);color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:14px;">搜索</button>' +
            '</div>' +
            '<div id="searchResults" style="display:none;"></div>' +

            // 热门电影（首页TOP + 分类筛选）
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🔥 热门电影</span></div><div class="scroll-row-items" id="hotRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +

            // 电影分类快速入口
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

            // 国产电影
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇨🇳 国产电影</span></div><div class="scroll-row-items" id="cnRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +

            // 韩国电影
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇰🇷 韩国电影</span></div><div class="scroll-row-items" id="krRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +

            // 日本电影
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇯🇵 日本电影</span></div><div class="scroll-row-items" id="jpRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +

            // 欧美电影
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🌍 欧美电影</span></div><div class="scroll-row-items" id="usRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +

            '<div id="fullGrid" style="display:none;"></div>';

        // 加载数据
        loadHotMovies();
        loadCnMovies();
        loadKoreanMovies();
        loadJapaneseMovies();
        loadUsMovies();

        // 搜索事件
        var searchInput = document.getElementById('movieSearchInput');
        var searchBtn = document.getElementById('movieSearchBtn');
        function doSearch() {
            var q = searchInput.value.trim();
            if (!q) return;
            var grid = document.getElementById('searchResults');
            grid.style.display = '';
            grid.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
            grid.scrollIntoView({ behavior: 'smooth' });

            // 直接用 searchVideo 搜索（返回电影结果）
            window.app.searchVideo(q, 1).then(function (results) {
                if (!results || results.length === 0) {
                    grid.innerHTML = '<div class="empty-state"><div class="empty-icon">🔍</div><div class="empty-text">未找到「' + q + '」</div></div>';
                    return;
                }
                // 过滤电影类型
                var movieResults = results.filter(function (r) {
                    var t = (r.extra && r.extra.typeName || '').toLowerCase();
                    return t.indexOf('剧') === -1 && t.indexOf('综艺') === -1 && t.indexOf('动漫') === -1;
                });
                if (movieResults.length === 0) movieResults = results; // 没过滤到就用原始结果

                var items = movieResults.slice(0, 20).map(function (r) {
                    return {
                        name: r.title || '',
                        image: '',
                        rating: null,
                        remarks: (r.extra && r.extra.typeName || '') + ' · ' + (r.extra && r.extra.vodYear || '')
                    };
                });
                var unique = {};
                var deduped = [];
                for (var i = 0; i < items.length; i++) {
                    if (!unique[items[i].name]) { unique[items[i].name] = true; deduped.push(items[i]); }
                }
                grid.innerHTML = '<h2 style="color:#fff;margin:16px 0;">🔍 「' + q + '」搜索结果 · ' + deduped.length + '部</h2>' +
                    '<div class="show-grid">' + deduped.map(buildCard).join('') + '</div>';
                bindClicks(grid);
            }).catch(function () {
                grid.innerHTML = '<div class="empty-state"><div class="empty-text">搜索失败，请重试</div></div>';
            });
        }
        searchBtn.addEventListener('click', doSearch);
        searchInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') doSearch(); });

        // 分类标签点击
        document.getElementById('movieGenres').addEventListener('click', function (e) {
            if (!e.target.hasAttribute('data-type')) return;
            var tags = document.querySelectorAll('#movieGenres .genre-tag');
            for (var i = 0; i < tags.length; i++) tags[i].classList.remove('active');
            e.target.classList.add('active');
            var genre = e.target.getAttribute('data-type');
            filterByGenre(genre);
        });
    }

    // ========== 热门电影 ==========
    var allMovies = [];

    function loadHotMovies() {
        window.app.getHomeData().then(function (d) {
            var row = document.getElementById('hotRow');
            if (!row || !d.videos) return;
            // 过滤电影类型
            allMovies = d.videos.filter(function (v) {
                var t = (v.typeName || '').toLowerCase();
                return t.indexOf('剧') === -1 && t.indexOf('综艺') === -1 && t.indexOf('动漫') === -1;
            });
            if (allMovies.length < 5) allMovies = d.videos; // 太少就用原始数据
            renderMovieRow(row, allMovies.slice(0, 12));
        });
    }

    function filterByGenre(genre) {
        var row = document.getElementById('hotRow');
        var filtered = genre ? allMovies.filter(function (v) {
            return (v.typeName || '').indexOf(genre) !== -1 || (v.genres || []).some(function (g) { return g.indexOf(genre) !== -1; });
        }) : allMovies;
        renderMovieRow(row, filtered.slice(0, 12));
    }

    function renderMovieRow(row, items) {
        if (items.length === 0) {
            row.innerHTML = '<div class="empty-state"><div class="empty-text">暂无电影</div></div>';
            return;
        }
        row.innerHTML = items.map(buildCard).join('');
        bindClicks(row);
    }

    // ========== 国产电影（AppleCMS 分类1） ==========
    function loadCnMovies() {
        window.app.getCategoryVideos(1, 1).then(function (d) {
            var row = document.getElementById('cnRow');
            if (!row || !d.videos) return;
            row.innerHTML = d.videos.slice(0, 12).map(buildCard).join('');
            bindClicks(row);
        }).catch(function () {});
    }

    // ========== 韩国电影（本地目录） ==========
    function loadKoreanMovies() {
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
    }

    // ========== 日本电影（PopcornHive目录） ==========
    function loadJapaneseMovies() {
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

    // ========== 欧美电影（AppleCMS 分类16=欧美） ==========
    function loadUsMovies() {
        window.app.getCategoryVideos(16, 1).then(function (d) {
            var row = document.getElementById('usRow');
            if (!row || !d.videos) return;
            row.innerHTML = d.videos.slice(0, 12).map(buildCard).join('');
            bindClicks(row);
        }).catch(function () {});
    }

    // ========== 卡片 ==========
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
