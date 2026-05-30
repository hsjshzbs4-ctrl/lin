// anime.js - 动漫板块（本地目录秒开 → 后台加载在线源）
(function () {
    'use strict';

    var currentRemoteSource = 'local'; // local先秒开，再切在线源

    function init() {
        initNav(); setActiveNav('anime');
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<div style="display:flex;gap:12px;margin:16px 0 8px;">' +
            '<div class="search-box" style="flex:1;"><span class="search-icon">🔍</span><input type="text" id="animeSearchInput" placeholder="搜索动漫..."></div>' +
            '<button id="animeSearchBtn" style="padding:8px 20px;background:var(--accent);color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:14px;">搜索</button>' +
            '</div>' +
            '<div id="searchResults" style="display:none;"></div>' +

            '<div class="genre-tags" id="sourceTabs">' +
            '<span class="genre-tag active" data-src="local">📋 本地目录</span>' +
            '<span class="genre-tag" data-src="tiantian">🌤️ 天天动漫</span>' +
            '<span class="genre-tag" data-src="yinghua">🌸 樱花动漫</span>' +
            '<span class="genre-tag" data-src="applecms">📡 影视源</span>' +
            '</div>' +
            '<div id="animeContent"></div>';

        // 源切换
        document.getElementById('sourceTabs').addEventListener('click', function (e) {
            if (!e.target.hasAttribute('data-src')) return;
            currentRemoteSource = e.target.getAttribute('data-src');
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

            var p1 = window.app.searchTiantian ? window.app.searchTiantian(q).catch(function(){return[];}) : Promise.resolve([]);
            var p2 = window.app.searchAnime ? window.app.searchAnime(q).catch(function(){return[];}) : Promise.resolve([]);

            Promise.all([p1, p2]).then(function (results) {
                var all = [];
                var seen = {};
                for (var i = 0; i < results.length; i++) {
                    for (var j = 0; results[i] && j < results[i].length; j++) {
                        var key = results[i][j].name || results[i][j].id;
                        if (!seen[key]) { seen[key] = true; all.push(results[i][j]); }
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

        // 本地目录秒开
        loadContent();
    }

    function loadContent() {
        var container = document.getElementById('animeContent');
        container.innerHTML =
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇨🇳 国产动漫</span></div><div class="scroll-row-items" id="cnRow"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇯🇵 日本动漫</span></div><div class="scroll-row-items" id="jpRow"><div class="loading-spinner"><div class="spinner"></div></div></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🎬 动漫剧场</span></div><div class="scroll-row-items" id="thRow"><div class="loading-spinner"><div class="spinner"></div></div></div></div>';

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
        window.app.getAnimeCatalog('2').then(function (items) { renderToRow('cnRow', items || []); });
        window.app.getAnimeCatalog('1').then(function (items) { renderToRow('jpRow', items || []); });
        window.app.getAnimeCatalog('20').then(function (items) { renderToRow('thRow', items || []); });
    }

    // ========== 天天动漫 ==========
    function loadFromTiantian() {
        if (!window.app.getTiantianList) { showRowError('cnRow', '源未加载，请刷新页面'); return; }
        var timeout = setTimeout(function () {
            showRowError('cnRow', '加载超时，请切回本地目录');
            showRowError('jpRow', '加载超时，请切回本地目录');
            showRowError('thRow', '加载超时，请切回本地目录');
        }, 15000);

        var done = 0;
        function finish() { done++; if (done >= 3) clearTimeout(timeout); }

        window.app.getTiantianList('2', 1).then(function (d) { renderToRow('cnRow', d && d.list ? d.list : []); finish(); }).catch(function () { showRowError('cnRow', '天天-国漫'); finish(); });
        window.app.getTiantianList('1', 1).then(function (d) { renderToRow('jpRow', d && d.list ? d.list : []); finish(); }).catch(function () { showRowError('jpRow', '天天-日漫'); finish(); });
        window.app.getTiantianList('20', 1).then(function (d) { renderToRow('thRow', d && d.list ? d.list : []); finish(); }).catch(function () { showRowError('thRow', '天天-剧场'); finish(); });
    }

    // ========== 樱花动漫 ==========
    function loadFromYinghua() {
        var timeout = setTimeout(function () {
            showRowError('cnRow', '加载超时'); showRowError('jpRow', '加载超时'); showRowError('thRow', '加载超时');
        }, 15000);
        var done = 0; function finish() { done++; if (done >= 3) clearTimeout(timeout); }

        window.app.getAnimeList('2', 1).then(function (d) { renderToRow('cnRow', d && d.list ? d.list : []); finish(); }).catch(function () { showRowError('cnRow', '樱花-国漫'); finish(); });
        window.app.getAnimeList('1', 1).then(function (d) { renderToRow('jpRow', d && d.list ? d.list : []); finish(); }).catch(function () { showRowError('jpRow', '樱花-日漫'); finish(); });
        window.app.getAnimeList('20', 1).then(function (d) { renderToRow('thRow', d && d.list ? d.list : []); finish(); }).catch(function () { showRowError('thRow', '樱花-剧场'); finish(); });
    }

    // ========== AppleCMS ==========
    function loadFromAppleCMS() {
        loadCMSRow('38', 'cnRow');   // 国产动漫
        loadCMSRow('40', 'jpRow');   // 日本动漫
        loadCMSRow('40', 'thRow');   // 剧场
    }

    function loadCMSRow(catId, rowId) {
        window.app.getCategoryVideos(parseInt(catId), 1).then(function (d) {
            renderToRow(rowId, (d.videos || []).slice(0, 12).map(function (v) {
                return { name: v.name || '', image: v.image || '', rating: v.rating, year: v.remarks || v.year || '' };
            }));
        }).catch(function () { showRowError(rowId, '影视源'); });
    }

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

    function showRowError(rowId, msg) {
        var row = document.getElementById(rowId);
        if (row) row.innerHTML = '<div class="empty-state"><div class="empty-text">' + msg + '</div></div>';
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
