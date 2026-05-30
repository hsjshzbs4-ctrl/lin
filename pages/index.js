// index.js - 首页（本地目录+在线API混合 三板块TOP10）
(function () {
    'use strict';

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

        // 后台在线API丰富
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

    // ===== 本地数据 =====
    function loadLocalTV() {
        window.app.getTypeCatalog('tv', 'cn').then(function (items) {
            if (items && items.length > 0) {
                var row = document.getElementById('tvRow');
                row.innerHTML = items.slice(0, 10).map(function (v) {
                    return buildCard({ name: v.name, image: '', rating: v.rating, remarks: (v.genres||[])[0] + ' · ' + v.year });
                }).join('');
                bindClicks(row);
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
            var row = document.getElementById('movieRow');
            row.innerHTML = all.slice(0, 10).map(function (v) {
                return buildCard({ name: v.name, image: '', rating: v.rating, remarks: (v.genres||[])[0] + ' · ' + v.year });
            }).join('');
            bindClicks(row);
        });
    }

    function loadLocalAnime() {
        window.app.getAnimeCatalog('all').then(function (items) {
            if (items && items.length > 0) {
                var row = document.getElementById('animeRow');
                row.innerHTML = items.slice(0, 10).map(function (v) {
                    return buildCard({ name: v.name || '', image: '', rating: null, remarks: v.year || '' });
                }).join('');
                bindClicks(row);
            }
        }).catch(function () {});
    }

    // ===== 在线数据 =====
    function loadOnline(catId, rowId) {
        window.app.getCategoryVideos(catId, 1).then(function (d) {
            if (d && d.videos && d.videos.length > 0) {
                var row = document.getElementById(rowId);
                if (row) {
                    row.innerHTML = d.videos.sort(function (a, b) { return (b.rating||0) - (a.rating||0); }).slice(0, 10).map(buildCard).join('');
                    bindClicks(row);
                }
            }
        }).catch(function () {});
    }

    function loadOnlineAnime() {
        window.app.getCategoryVideos(40, 1).then(function (d) {
            if (d && d.videos && d.videos.length > 0) {
                var row = document.getElementById('animeRow');
                if (row && d.videos.length > 5) {
                    row.innerHTML = d.videos.slice(0, 10).map(function (v) {
                        return buildCard({ name: v.name||'', image: v.image||'', rating: v.rating, remarks: v.remarks||'' });
                    }).join('');
                    bindClicks(row);
                }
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
                return '<div class="poster-card" data-name="' + (h.showName||'') + '">' +
                    (h.showImage ? '<img class="poster-img" src="' + h.showImage + '">' : '<div class="poster-placeholder">📺</div>') +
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
        return '<div class="poster-card" data-name="' + (v.name || '') + '">' +
            (v.image ? '<img class="poster-img" src="' + v.image + '" loading="lazy">' : '<div class="poster-placeholder">🎬</div>') +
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
