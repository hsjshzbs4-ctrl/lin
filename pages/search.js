// search.js — 搜索页（自动补全 + 多源聚合 + 海报展示）
(function () {
    'use strict';

    var _allShows = [];         // 所有本地目录条目（year-catalog + anime-catalog）
    var _currentResults = [];   // 当前搜索结果
    var _searchTimeout = null;

    function init() {
        initNav();
        setActiveNav('search');

        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<h1 class="page-title">🔍 搜索影视</h1>' +
            '<div class="search-box" id="searchBox">' +
            '<span class="search-icon">🔍</span>' +
            '<input type="text" id="searchInput" placeholder="输入剧名，自动补全..." autocomplete="off">' +
            '<div class="autocomplete-dropdown" id="autocompleteDropdown" style="display:none;"></div>' +
            '</div>' +
            '<div id="searchResults">' +
            '<div class="empty-state"><div class="empty-icon">📺</div><div class="empty-text">输入关键词搜索影视</div></div>' +
            '</div>';

        var input = document.getElementById('searchInput');
        if (input) {
            input.addEventListener('input', onInput);
            input.addEventListener('keydown', onKeyDown);
            input.addEventListener('focus', function () {
                if (input.value.trim() && _allShows.length > 0) showSuggestions(input.value.trim());
            });
        }

        // 点击页面其他地方关闭下拉
        document.addEventListener('click', function (e) {
            var dd = document.getElementById('autocompleteDropdown');
            if (dd && !e.target.closest('#searchBox')) {
                dd.style.display = 'none';
            }
        });

        // 预加载本地目录（用于自动补全）
        loadLocalCatalog();

        // 检查 URL 参数 ?q=xxx（从导航栏搜索跳转过来）
        var urlQ = getUrlParam('q');
        if (urlQ && input) {
            input.value = urlQ;
            // 先显示本地结果，再后台多源搜索
            doFullSearch(urlQ);
            input.focus();
        } else if (input) {
            input.focus();
        }
    }

    // ==================== 加载本地目录 ====================

    function loadLocalCatalog() {
        // 并行加载 year-catalog + anime-catalog
        Promise.all([
            loadYearCatalog(),
            loadAnimeCatalog()
        ]).then(function (results) {
            var seen = {};
            var merged = [];
            (results[0] || []).concat(results[1] || []).forEach(function (item) {
                var key = (item.name || '').replace(/\s+/g, '');
                if (!seen[key]) {
                    seen[key] = true;
                    merged.push(item);
                }
            });
            _allShows = merged;
            console.log('[搜索] 本地目录已加载: ' + _allShows.length + ' 条');

            // 如果输入框已有内容，显示建议
            var input = document.getElementById('searchInput');
            if (input && input.value.trim()) {
                showSuggestions(input.value.trim());
            }
        });
    }

    function loadYearCatalog() {
        // 搜索所有类型取全部年份
        var types = [
            { type: 'tv', sub: 'cn' }, { type: 'tv', sub: 'kr' }, { type: 'tv', sub: 'us' },
            { type: 'movie', sub: 'cn' }, { type: 'movie', sub: 'kr' }, { type: 'movie', sub: 'us' },
            { type: 'anime', sub: 'cn' }, { type: 'anime', sub: 'jp' }, { type: 'anime', sub: 'movie' }
        ];
        var promises = types.map(function (t) {
            return window.app.getTypeCatalog(t.type, t.sub).catch(function () { return []; });
        });
        return Promise.all(promises).then(function (results) {
            var all = [];
            results.forEach(function (items, idx) {
                (items || []).forEach(function (item) {
                    item._type = types[idx].type;
                    item._sub = types[idx].sub;
                    all.push(item);
                });
            });
            return all;
        });
    }

    function loadAnimeCatalog() {
        return window.app.getAnimeCatalog('all').then(function (items) {
            (items || []).forEach(function (item) {
                item._type = 'anime';
                item._sub = (item.cat === '国漫' ? 'cn' : (item.cat === '韩漫' ? 'kr' : 'jp'));
            });
            return items;
        }).catch(function () { return []; });
    }

    // ==================== 自动补全 ====================

    function onInput() {
        var keyword = document.getElementById('searchInput').value.trim();

        // 清除之前的定时器
        if (_searchTimeout) clearTimeout(_searchTimeout);

        if (!keyword) {
            document.getElementById('autocompleteDropdown').style.display = 'none';
            document.getElementById('searchResults').innerHTML =
                '<div class="empty-state"><div class="empty-icon">📺</div><div class="empty-text">输入关键词搜索影视</div></div>';
            return;
        }

        // 150ms 防抖自动补全
        _searchTimeout = setTimeout(function () {
            showSuggestions(keyword);
        }, 150);
    }

    function showSuggestions(keyword) {
        var lower = keyword.toLowerCase();
        var matches = [];

        for (var i = 0; i < _allShows.length; i++) {
            var show = _allShows[i];
            var name = (show.name || '').toLowerCase();
            if (name.indexOf(lower) !== -1) {
                matches.push(show);
                if (matches.length >= 20) break; // 最多20条建议
            }
        }

        // 按评分排序
        matches.sort(function (a, b) { return (b.rating || 0) - (a.rating || 0); });

        var dd = document.getElementById('autocompleteDropdown');
        if (!dd) return;

        if (matches.length === 0) {
            dd.style.display = 'none';
            return;
        }

        var typeLabels = { tv: '📺', movie: '🎬', anime: '🎌' };
        var subLabels = { cn: '国产', kr: '韩国', jp: '日本', us: '欧美', movie: '剧场' };

        var html = '';
        for (var j = 0; j < matches.length; j++) {
            var m = matches[j];
            var typeIcon = typeLabels[m._type] || '🎬';
            var subLabel = subLabels[m._sub] || '';
            var ratingStr = m.rating ? ' ⭐' + (typeof m.rating === 'number' ? m.rating.toFixed(1) : m.rating) : '';
            var yearStr = m.year ? ' · ' + m.year : '';
            html +=
                '<div class="autocomplete-item" data-name="' + escAttr(m.name) + '" data-type="' + (m._type || '') + '">' +
                '<span class="ac-icon">' + typeIcon + '</span>' +
                '<span class="ac-name">' + highlightMatch(m.name, keyword) + '</span>' +
                '<span class="ac-meta">' + subLabel + yearStr + ratingStr + '</span>' +
                '</div>';
        }

        dd.innerHTML = html;
        dd.style.display = 'block';

        // 绑定点击
        dd.querySelectorAll('.autocomplete-item').forEach(function (item) {
            item.addEventListener('click', function () {
                var name = this.getAttribute('data-name');
                document.getElementById('searchInput').value = name;
                dd.style.display = 'none';
                doFullSearch(name);
            });
        });
    }

    function highlightMatch(text, keyword) {
        var lower = text.toLowerCase();
        var idx = lower.indexOf(keyword.toLowerCase());
        if (idx === -1) return escHtml(text);
        return escHtml(text.substring(0, idx)) +
            '<mark>' + escHtml(text.substring(idx, idx + keyword.length)) + '</mark>' +
            escHtml(text.substring(idx + keyword.length));
    }

    function onKeyDown(e) {
        var dd = document.getElementById('autocompleteDropdown');
        if (!dd || dd.style.display === 'none') {
            if (e.key === 'Enter') {
                e.preventDefault();
                var kw = document.getElementById('searchInput').value.trim();
                if (kw) doFullSearch(kw);
            }
            return;
        }

        var items = dd.querySelectorAll('.autocomplete-item');
        var activeIdx = -1;
        for (var i = 0; i < items.length; i++) {
            if (items[i].classList.contains('active')) { activeIdx = i; break; }
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (activeIdx < items.length - 1) {
                if (activeIdx >= 0) items[activeIdx].classList.remove('active');
                items[activeIdx + 1].classList.add('active');
                items[activeIdx + 1].scrollIntoView({ block: 'nearest' });
            } else if (activeIdx === -1 && items.length > 0) {
                items[0].classList.add('active');
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (activeIdx > 0) {
                items[activeIdx].classList.remove('active');
                items[activeIdx - 1].classList.add('active');
                items[activeIdx - 1].scrollIntoView({ block: 'nearest' });
            } else if (activeIdx === 0) {
                items[0].classList.remove('active');
            }
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (activeIdx >= 0) {
                items[activeIdx].click();
            } else {
                dd.style.display = 'none';
                doFullSearch(document.getElementById('searchInput').value.trim());
            }
        } else if (e.key === 'Escape') {
            dd.style.display = 'none';
        }
    }

    // ==================== 全量搜索 ====================

    function doFullSearch(keyword) {
        if (!keyword) return;

        var resultsEl = document.getElementById('searchResults');
        resultsEl.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';

        _currentResults = [];

        // 并行搜索所有数据源
        Promise.all([
            // 本地 year-catalog（快速）
            window.app.searchYearCatalog(keyword).catch(function () { return []; }),
            // 在线 anime scraper
            window.app.searchAnime(keyword).catch(function () { return []; }),
            // 在线 tiantian scraper
            window.app.searchTiantian(keyword).catch(function () { return []; })
        ]).then(function (results) {
            var yearResults = results[0] || [];
            var animeResults = results[1] || [];
            var tiantianResults = results[2] || [];

            // 合并 + 去重（按名称）
            var seen = {};
            var merged = [];

            // year-catalog 结果优先（已有海报）
            yearResults.forEach(function (item) {
                var key = (item.name || '').replace(/\s+/g, '');
                if (!seen[key]) {
                    seen[key] = true;
                    item._source = item._type === 'anime' ? '动漫目录' : (item._type === 'movie' ? '电影目录' : '电视剧目录');
                    merged.push(item);
                }
            });

            // anime scraper 结果
            animeResults.forEach(function (item) {
                var key = (item.name || '').replace(/\s+/g, '');
                if (!seen[key]) {
                    seen[key] = true;
                    item._source = '樱花动漫';
                    item._type = 'anime';
                    merged.push(item);
                }
            });

            // tiantian scraper 结果
            tiantianResults.forEach(function (item) {
                var key = (item.name || '').replace(/\s+/g, '');
                if (!seen[key]) {
                    seen[key] = true;
                    item._source = '天天动漫';
                    item._type = 'anime';
                    merged.push(item);
                }
            });

            // 再从内存中的本地目录补充
            var lower = keyword.toLowerCase();
            _allShows.forEach(function (item) {
                var key = (item.name || '').replace(/\s+/g, '');
                if (!seen[key] && (item.name || '').toLowerCase().indexOf(lower) !== -1) {
                    seen[key] = true;
                    item._source = '本地目录';
                    merged.push(item);
                }
            });

            _currentResults = merged;

            if (merged.length === 0) {
                resultsEl.innerHTML =
                    '<div class="empty-state"><div class="empty-icon">😕</div>' +
                    '<div class="empty-text">没有找到「' + escHtml(keyword) + '」的相关影视</div>' +
                    '<div class="empty-hint">试试更换关键词或检查拼写</div></div>';
                return;
            }

            renderResults(merged, keyword);
        }).catch(function () {
            resultsEl.innerHTML =
                '<div class="error-banner"><span>搜索失败，请检查网络</span>' +
                '<button onclick="location.reload()">重试</button></div>';
        });
    }

    // ==================== 渲染结果 ====================

    function renderResults(results, keyword) {
        var el = document.getElementById('searchResults');
        var typeLabels = { tv: '📺', movie: '🎬', anime: '🎌' };

        var html = '<div class="search-summary">找到 <strong>' + results.length + '</strong> 个关于「' + escHtml(keyword) + '」的结果</div>';
        html += '<div class="show-grid">';

        for (var i = 0; i < results.length; i++) {
            var s = results[i];
            var posterUrl = s.image || s.img || '';
            var typeIcon = typeLabels[s._type] || '🎬';
            var sourceBadge = s._source ? '<span class="source-badge">' + escHtml(s._source) + '</span>' : '';
            var ratingHtml = s.rating ? '<span class="rating-star">⭐' + (typeof s.rating === 'number' ? s.rating.toFixed(1) : s.rating) + '</span>' : '';
            var yearHtml = s.year ? '<span class="year-tag">' + escHtml(String(s.year)) + '</span>' : '';

            // 无海报时显示首字占位
            var imgHtml;
            if (posterUrl) {
                imgHtml = '<img class="card-image" src="' + escAttr(posterUrl) + '" alt="' + escAttr(s.name) + '" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\';">' +
                    '<div class="poster-placeholder" style="display:none;">' + (s.name || '影').charAt(0) + '</div>';
            } else {
                var initial = (s.name || '影').charAt(0);
                var colors = ['#e74c3c','#e67e22','#f1c40f','#2ecc71','#3498db','#9b59b6','#1abc9c','#e91e63'];
                var ci = 0;
                for (var ck = 0; ck < (s.name || '').length; ck++) ci += s.name.charCodeAt(ck);
                var bg = colors[ci % colors.length];
                imgHtml = '<div class="poster-placeholder" style="background:' + bg + ';">' + initial + '</div>';
            }

            html +=
                '<div class="show-card" data-name="' + escAttr(s.name) + '" data-type="' + (s._type || '') + '">' +
                '<div class="card-poster">' + imgHtml + '</div>' +
                '<div class="card-info">' +
                '<div class="card-title" title="' + escAttr(s.name) + '">' + typeIcon + ' ' + escHtml(s.name) + '</div>' +
                '<div class="card-meta">' +
                ratingHtml + yearHtml + sourceBadge +
                '</div>' +
                '</div>' +
                '</div>';
        }
        html += '</div>';
        el.innerHTML = html;

        // 绑定点击 → 跳转播放页
        el.querySelectorAll('.show-card').forEach(function (card) {
            card.addEventListener('click', function () {
                var name = this.getAttribute('data-name');
                window.location.href = getPagePrefix() + 'play.html?name=' + encodeURIComponent(name);
            });
        });
    }

    // ==================== 工具函数 ====================

    function escHtml(str) {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function escAttr(str) {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function getUrlParam(name) {
        var match = (window.location.search || '').match(new RegExp('[?&]' + name + '=([^&]*)'));
        return match ? decodeURIComponent(match[1]) : '';
    }

    init();
})();
