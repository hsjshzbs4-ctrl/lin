// anime.js - 动漫板块（本地目录 + 天天动漫 + 樱花动漫 + AppleCMS）
(function () {
    'use strict';

    var currentRemoteSource = 'tiantian'; // tiantian | yinghua | applecms

    function init() {
        initNav(); setActiveNav('anime');
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            // 搜索栏
            '<div style="display:flex;gap:12px;margin:16px 0 8px;">' +
            '<div class="search-box" style="flex:1;"><span class="search-icon">🔍</span><input type="text" id="animeSearchInput" placeholder="搜索动漫..."></div>' +
            '<button id="animeSearchBtn" style="padding:8px 20px;background:var(--accent);color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:14px;">搜索</button>' +
            '</div>' +
            '<div id="searchResults" style="display:none;"></div>' +

            // 数据源切换
            '<div class="genre-tags" id="sourceTabs">' +
            '<span class="genre-tag active" data-src="local">📋 本地目录</span>' +
            '<span class="genre-tag" data-src="tiantian">🌤️ 天天动漫</span>' +
            '<span class="genre-tag" data-src="yinghua">🌸 樱花动漫</span>' +
            '<span class="genre-tag" data-src="applecms">📡 影视源</span>' +
            '</div>' +

            // 内容区
            '<div id="animeContent"></div>';

        // 数据源切换
        document.getElementById('sourceTabs').addEventListener('click', function (e) {
            if (!e.target.hasAttribute('data-src')) return;
            var src = e.target.getAttribute('data-src');
            currentRemoteSource = src;
            var tags = document.querySelectorAll('#sourceTabs .genre-tag');
            for (var i = 0; i < tags.length; i++) tags[i].classList.remove('active');
            e.target.classList.add('active');
            loadContent();
        });

        // 搜索
        var si = document.getElementById('animeSearchInput');
        var sb = document.getElementById('animeSearchBtn');
        function doSearch() {
            var q = si.value.trim();
            if (!q) return;
            var grid = document.getElementById('searchResults');
            grid.style.display = '';
            grid.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
            grid.scrollIntoView({ behavior: 'smooth' });

            // 并行搜索多个源
            Promise.allSettled([
                window.app.searchTiantian ? window.app.searchTiantian(q).catch(function () { return []; }) : Promise.resolve([]),
                window.app.searchAnime ? window.app.searchAnime(q).catch(function () { return []; }) : Promise.resolve([])
            ]).then(function (results) {
                var all = [];
                var seen = {};
                for (var i = 0; i < results.length; i++) {
                    if (results[i].status === 'fulfilled' && Array.isArray(results[i].value)) {
                        for (var j = 0; j < results[i].value.length; j++) {
                            var item = results[i].value[j];
                            var key = item.name || item.id;
                            if (!seen[key]) { seen[key] = true; all.push(item); }
                        }
                    }
                }
                if (all.length === 0) {
                    grid.innerHTML = '<div class="empty-state"><div class="empty-icon">🔍</div><div class="empty-text">未找到「' + q + '」</div></div>';
                    return;
                }
                grid.innerHTML = '<h2 style="color:#fff;margin:16px 0;">🔍 「' + q + '」· ' + all.length + '部</h2>' +
                    '<div class="show-grid">' + all.map(function (v) {
                        return buildCard({ name: v.name || '', image: v.image || '', rating: v.rating, year: v.status || v.year || '' });
                    }).join('') + '</div>';
                bindClicks(grid);
            }).catch(function () {
                grid.innerHTML = '<div class="empty-state"><div class="empty-text">搜索失败</div></div>';
            });
        }
        sb.addEventListener('click', doSearch);
        si.addEventListener('keydown', function (e) { if (e.key === 'Enter') doSearch(); });

        loadContent();
    }

    function loadContent() {
        var container = document.getElementById('animeContent');
        container.innerHTML =
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇨🇳 国产动漫</span></div><div class="scroll-row-items" id="cnRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇯🇵 日本动漫</span></div><div class="scroll-row-items" id="jpRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🎬 动漫剧场</span></div><div class="scroll-row-items" id="thRow" style="min-height:260px;"><div class="loading-spinner"><div class="spinner"></div></div></div></div>';

        if (currentRemoteSource === 'local') {
            loadFromLocal();
        } else if (currentRemoteSource === 'tiantian') {
            loadFromTiantian();
        } else if (currentRemoteSource === 'yinghua') {
            loadFromYinghua();
        } else if (currentRemoteSource === 'applecms') {
            loadFromAppleCMS();
        }
    }

    // ========== 本地目录 ==========
    function loadFromLocal() {
        // 国漫
        window.app.getAnimeCatalog('2').then(function (items) {
            renderToRow('cnRow', items || []);
        });
        // 日漫
        window.app.getAnimeCatalog('1').then(function (items) {
            renderToRow('jpRow', items || []);
        });
        // 剧场版
        window.app.getAnimeCatalog('20').then(function (items) {
            renderToRow('thRow', items || []);
        });
    }

    // ========== 天天动漫 ==========
    function loadFromTiantian() {
        if (!window.app.getTiantianList) {
            document.getElementById('cnRow').innerHTML = '<div class="empty-state"><div class="empty-text">天天动漫源未加载</div></div>';
            return;
        }
        // 国漫 catId=2
        window.app.getTiantianList('2', 1).then(function (d) {
            renderToRow('cnRow', (d && d.list) ? d.list : []);
        }).catch(function () { showRowError('cnRow', '天天动漫-国漫'); });
        // 日漫 catId=1
        window.app.getTiantianList('1', 1).then(function (d) {
            renderToRow('jpRow', (d && d.list) ? d.list : []);
        }).catch(function () { showRowError('jpRow', '天天动漫-日漫'); });
        // 剧场 catId=20
        window.app.getTiantianList('20', 1).then(function (d) {
            renderToRow('thRow', (d && d.list) ? d.list : []);
        }).catch(function () { showRowError('thRow', '天天动漫-剧场'); });
    }

    // ========== 樱花动漫 ==========
    function loadFromYinghua() {
        // 国漫 catId=2
        window.app.getAnimeList('2', 1).then(function (d) {
            renderToRow('cnRow', (d && d.list) ? d.list : []);
        }).catch(function () { showRowError('cnRow', '樱花-国漫'); });
        // 日漫 catId=1
        window.app.getAnimeList('1', 1).then(function (d) {
            renderToRow('jpRow', (d && d.list) ? d.list : []);
        }).catch(function () { showRowError('jpRow', '樱花-日漫'); });
        // 剧场 catId=20
        window.app.getAnimeList('20', 1).then(function (d) {
            renderToRow('thRow', (d && d.list) ? d.list : []);
        }).catch(function () { showRowError('thRow', '樱花-剧场'); });
    }

    // ========== AppleCMS ==========
    function loadFromAppleCMS() {
        loadCMSRow('38', 'cnRow');   // 国产动漫
        loadCMSRow('40', 'jpRow');   // 日本动漫/动漫
        loadCMSRow('40', 'thRow');   // 剧场(用动漫分类)
    }

    function loadCMSRow(catId, rowId) {
        window.app.getCategoryVideos(parseInt(catId), 1).then(function (d) {
            var items = (d.videos || []).slice(0, 12).map(function (v) {
                return { name: v.name || '', image: v.image || '', rating: v.rating, year: v.remarks || v.year || '' };
            });
            renderToRow(rowId, items);
        }).catch(function () { showRowError(rowId, 'AppleCMS'); });
    }

    // ========== 渲染 ==========
    function renderToRow(rowId, items) {
        var row = document.getElementById(rowId);
        if (!row) return;
        if (!items || items.length === 0) {
            row.innerHTML = '<div class="empty-state"><div class="empty-text">暂无数据</div></div>';
            return;
        }
        row.innerHTML = items.slice(0, 12).map(buildCard).join('');
        bindClicks(row);
    }

    function showRowError(rowId, source) {
        var row = document.getElementById(rowId);
        if (row) row.innerHTML = '<div class="empty-state"><div class="empty-text">' + source + ' 加载失败</div></div>';
    }

    function buildCard(v) {
        return '<div class="poster-card" data-name="' + (v.name || '') + '">' +
            (v.image ? '<img class="poster-img" src="' + v.image + '" loading="lazy" onerror="this.parentElement.innerHTML=\\'<div class=\\'poster-placeholder\\'>🎌</div>\\'">' : '<div class="poster-placeholder">🎌</div>') +
            '<div class="poster-title">' + (v.name || '') + '</div>' +
            '<div class="poster-meta">' +
            (v.rating ? '⭐' + (typeof v.rating === 'number' ? v.rating.toFixed(1) : v.rating) + ' ' : '') +
            (v.status || v.year || '') + '</div></div>';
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
