// index.js - 首页（本地目录秒开 + 在线API合并丰富 三板块TOP10）
(function () {
    'use strict';

    var _onlineCache = {};

    function init() {
        initNav(); setActiveNav('index');
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<div class="scroll-row" id="continueWatching" style="display:none;">' +
            '<div class="scroll-row-header"><span class="scroll-row-title">🕐 继续观看</span></div>' +
            '<div class="scroll-row-items" id="continueRow"></div>' +
            '</div>' +
            '<div class="scroll-row">' +
            '<div class="scroll-row-header"><span class="scroll-row-title">📺 电视剧 · TOP10</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="tv">‹</button>' +
            '<div class="scroll-row-items" id="tvRow"></div>' +
            '<button class="scroll-arrow scroll-right" data-row="tv">›</button></div>' +
            '<div class="scroll-hint" id="tvHint"></div>' +
            '</div>' +
            '<div class="scroll-row">' +
            '<div class="scroll-row-header"><span class="scroll-row-title">🎬 电影 · TOP10</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="movie">‹</button>' +
            '<div class="scroll-row-items" id="movieRow"></div>' +
            '<button class="scroll-arrow scroll-right" data-row="movie">›</button></div>' +
            '<div class="scroll-hint" id="movieHint"></div>' +
            '</div>' +
            '<div class="scroll-row">' +
            '<div class="scroll-row-header"><span class="scroll-row-title">🎌 动漫 · TOP10</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="anime">‹</button>' +
            '<div class="scroll-row-items" id="animeRow"></div>' +
            '<button class="scroll-arrow scroll-right" data-row="anime">›</button></div>' +
            '<div class="scroll-hint" id="animeHint"></div>' +
            '</div>';

        // 本地目录秒开
        loadLocalTV();
        loadLocalMovies();
        loadLocalAnime();
        loadContinueWatching();

        // 后台在线API丰富（合并模式，不覆盖本地数据）
        loadOnline(13, 'tvRow');
        loadOnline(1, 'movieRow');
        loadOnlineAnime();

        // 翻页
        document.addEventListener('click', function (e) {
            if (!e.target.classList.contains('scroll-arrow')) return;
            var rowName = e.target.getAttribute('data-row');
            var row = document.getElementById(rowName + 'Row');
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

    // ===== 增量补充海报（不替换DOM，避免内容闪烁+海报消失） =====
    function mergeLocalAndOnline(rowId) {
        var row = document.getElementById(rowId);
        if (!row || !row._localItems) return;

        var localItems = row._localItems;
        var onlineVideos = _onlineCache[rowId] || [];

        // 建立海报索引 { name→image }：在线数据 + 本地数据
        var posterMap = {};
        for (var li = 0; li < localItems.length; li++) {
            var ln = (localItems[li].name || '').replace(/\s+/g, '');
            if (localItems[li].image && !posterMap[ln]) {
                posterMap[ln] = localItems[li].image;
            }
        }
        for (var oi = 0; oi < onlineVideos.length; oi++) {
            var on = (onlineVideos[oi].name || '').replace(/\s+/g, '');
            if (onlineVideos[oi].image && !posterMap[on]) {
                posterMap[on] = onlineVideos[oi].image;
            }
        }

        // 增量更新：只给缺少海报的卡片补充src，不重建DOM
        var cards = row.querySelectorAll('.poster-card');
        for (var c = 0; c < cards.length; c++) {
            var card = cards[c];
            var cardName = (card.getAttribute('data-name') || '').replace(/\s+/g, '');
            var img = card.querySelector('img.poster-img');
            var placeholder = card.querySelector('.poster-placeholder');

            // 如果已有有效图片显示中，跳过
            if (img && img.style.display !== 'none' && img.src && img.src.length > 5) continue;

            // 尝试用海报索引补充
            var posterUrl = posterMap[cardName];
            if (posterUrl && posterUrl.indexOf('http') === 0) {
                if (img) {
                    img.src = posterUrl;
                    img.style.display = '';
                    if (placeholder) placeholder.style.display = 'none';
                } else if (placeholder) {
                    // 卡片没有img标签，创建img并插入
                    var newImg = document.createElement('img');
                    newImg.className = 'poster-img';
                    newImg.src = posterUrl;
                    newImg.loading = 'lazy';
                    newImg.onerror = function () {
                        this.style.display = 'none';
                        if (this.nextElementSibling) this.nextElementSibling.style.display = 'flex';
                    };
                    card.insertBefore(newImg, card.firstChild);
                }
            }
        }
    }

    // ===== 本地数据 =====
    function loadLocalTV() {
        window.app.getTypeCatalog('tv', 'cn').then(function (items) {
            if (items && items.length > 0) {
                var mapped = items.map(function (v) {
                    return { name: v.name, image: v.image || '', rating: v.rating, remarks: (v.genres||[])[0] + ' · ' + v.year };
                });
                var row = document.getElementById('tvRow');
                row._localItems = mapped;
                row.innerHTML = mapped.slice(0, 10).map(buildCard).join('');
                bindClicks(row);
                if (_onlineCache['tvRow']) mergeLocalAndOnline('tvRow');
            }
        }).catch(function () {});
    }

    function loadLocalMovies() {
        Promise.all([
            window.app.getTypeCatalog('movie', 'cn').catch(function () { return []; }),
            window.app.getTypeCatalog('movie', 'us').catch(function () { return []; })
        ]).then(function (r) {
            var all = (r[0]||[]).concat(r[1]||[]);
            all.sort(function (a, b) { return (b.rating||0) - (a.rating||0); });
            var mapped = all.map(function (v) {
                return { name: v.name, image: v.image || '', rating: v.rating, remarks: (v.genres||[])[0] + ' · ' + v.year };
            });
            var row = document.getElementById('movieRow');
            row._localItems = mapped;
            row.innerHTML = mapped.slice(0, 10).map(buildCard).join('');
            bindClicks(row);
            if (_onlineCache['movieRow']) mergeLocalAndOnline('movieRow');
        });
    }

    function loadLocalAnime() {
        window.app.getAnimeCatalog('all').then(function (items) {
            if (items && items.length > 0) {
                var mapped = items.map(function (v) {
                    return { name: v.name || '', image: v.image || '', rating: null, remarks: v.year || '' };
                });
                var row = document.getElementById('animeRow');
                row._localItems = mapped;
                row.innerHTML = mapped.slice(0, 10).map(buildCard).join('');
                bindClicks(row);
                if (_onlineCache['animeRow']) mergeLocalAndOnline('animeRow');
            }
        }).catch(function () {});
    }

    // ===== 在线数据（缓存并触发合并） =====
    function loadOnline(catId, rowId) {
        window.app.getCategoryVideos(catId, 1).then(function (d) {
            if (d && d.videos && d.videos.length > 0) {
                _onlineCache[rowId] = d.videos;
                mergeLocalAndOnline(rowId);
            }
        }).catch(function () {});
    }

    function loadOnlineAnime() {
        window.app.getCategoryVideos(40, 1).then(function (d) {
            if (d && d.videos && d.videos.length > 0) {
                _onlineCache['animeRow'] = d.videos;
                mergeLocalAndOnline('animeRow');
            }
        }).catch(function () {});
    }

    // ===== 继续观看 =====
    function loadContinueWatching() {
        try {
            var history = JSON.parse(localStorage.getItem('tv_app_history') || '[]');
            if (!history.length) return;
            var section = document.getElementById('continueWatching');
            var row = document.getElementById('continueRow');
            if (!section || !row) return;
            row.innerHTML = history.slice(0, 10).map(function (h) {
                var initial = (h.showName||'影').charAt(0);
                var colors = ['#e74c3c','#e67e22','#f1c40f','#2ecc71','#3498db','#9b59b6','#1abc9c','#e91e63'];
                var colorIdx = 0;
                for (var ci = 0; ci < (h.showName||'').length; ci++) { colorIdx += (h.showName||'').charCodeAt(ci); }
                var bgColor = colors[colorIdx % colors.length];
                return '<div class="poster-card" data-name="' + (h.showName||'') + '">' +
                    (h.showImage ? '<img class="poster-img" src="' + h.showImage + '" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\';">' +
                    '<div class="poster-placeholder" style="display:none;background:' + bgColor + ';font-size:40px;font-weight:700;color:#fff;">' + initial + '</div>' :
                    '<div class="poster-placeholder" style="background:' + bgColor + ';font-size:40px;font-weight:700;color:#fff;">' + initial + '</div>') +
                    '<div class="poster-title">' + (h.showName||'') + '</div>' +
                    '<div class="poster-meta">' + (h.episodeName||'') + '</div></div>';
            }).join('');
            section.style.display = '';
            row.querySelectorAll('.poster-card').forEach(function (c) {
                c.addEventListener('click', function () {
                    window.location.href = getPagePrefix() + 'play.html?name=' + encodeURIComponent(this.getAttribute('data-name'));
                });
            });
        } catch (e) {}
    }

    function buildCard(v) {
        var initial = (v.name || '影').charAt(0);
        var colors = ['#e74c3c','#e67e22','#f1c40f','#2ecc71','#3498db','#9b59b6','#1abc9c','#e91e63'];
        var colorIdx = 0;
        for (var ci = 0; ci < (v.name || '').length; ci++) { colorIdx += (v.name || '').charCodeAt(ci); }
        var bgColor = colors[colorIdx % colors.length];
        var imageHtml = v.image
            ? '<img class="poster-img" src="' + v.image + '" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\';">' +
              '<div class="poster-placeholder" style="display:none;background:' + bgColor + ';font-size:40px;font-weight:700;color:#fff;">' + initial + '</div>'
            : '<div class="poster-placeholder" style="background:' + bgColor + ';font-size:40px;font-weight:700;color:#fff;">' + initial + '</div>';
        return '<div class="poster-card" data-name="' + (v.name || '') + '">' +
            imageHtml +
            '<div class="poster-title">' + (v.name || '') + '</div>' +
            '<div class="poster-meta">' + (v.rating ? '⭐' + (typeof v.rating==='number'?v.rating.toFixed(1):v.rating) : '') +
            (v.remarks ? ' · ' + v.remarks : '') + '</div></div>';
    }

    function bindClicks(row) {
        row.querySelectorAll('.poster-card').forEach(function (c) {
            c.addEventListener('click', function () {
                window.location.href = getPagePrefix() + 'play.html?name=' + encodeURIComponent(this.getAttribute('data-name'));
            });
        });
    }

    init();
})();
