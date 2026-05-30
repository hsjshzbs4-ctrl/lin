// index.js - 首页（TOP10三板块 + 左右翻页）
(function () {
    'use strict';

    function init() {
        initNav(); setActiveNav('index');
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<div class="scroll-row" id="continueWatching" style="display:none;">' +
            '<div class="scroll-row-header"><span class="scroll-row-title">🕐 继续观看</span></div>' +
            '<div class="scroll-row-items" id="continueRow" style="min-height:260px;"></div>' +
            '</div>' +
            '<div class="scroll-row">' +
            '<div class="scroll-row-header"><span class="scroll-row-title">📺 电视剧 · 年度TOP10</span></div>' +
            '<div class="scroll-wrapper" id="tvWrapper">' +
            '<button class="scroll-arrow scroll-left" data-row="tv">‹</button>' +
            '<div class="scroll-row-items" id="tvRow"></div>' +
            '<button class="scroll-arrow scroll-right" data-row="tv">›</button>' +
            '</div>' +
            '<div class="scroll-hint" id="tvHint"></div>' +
            '</div>' +
            '<div class="scroll-row">' +
            '<div class="scroll-row-header"><span class="scroll-row-title">🎬 电影 · 年度TOP10</span></div>' +
            '<div class="scroll-wrapper" id="movieWrapper">' +
            '<button class="scroll-arrow scroll-left" data-row="movie">‹</button>' +
            '<div class="scroll-row-items" id="movieRow"></div>' +
            '<button class="scroll-arrow scroll-right" data-row="movie">›</button>' +
            '</div>' +
            '<div class="scroll-hint" id="movieHint"></div>' +
            '</div>' +
            '<div class="scroll-row">' +
            '<div class="scroll-row-header"><span class="scroll-row-title">🎌 动漫 · 年度TOP10</span></div>' +
            '<div class="scroll-wrapper" id="animeWrapper">' +
            '<button class="scroll-arrow scroll-left" data-row="anime">‹</button>' +
            '<div class="scroll-row-items" id="animeRow"></div>' +
            '<button class="scroll-arrow scroll-right" data-row="anime">›</button>' +
            '</div>' +
            '<div class="scroll-hint" id="animeHint"></div>' +
            '</div>';

        loadTopTV();
        loadTopMovies();
        loadTopAnime();
		loadContinueWatching();

        // 翻页按钮事件委托
        document.addEventListener('click', function (e) {
            if (!e.target.classList.contains('scroll-arrow')) return;
            var rowName = e.target.getAttribute('data-row');
            var row = document.getElementById(rowName + 'Row');
            if (!row) return;

            var cardWidth = 172; // poster-card 160px + 12px gap
            var cardsPerClick = 4;
            var scrollAmount = cardWidth * cardsPerClick;
            var isLeft = e.target.classList.contains('scroll-left');

            if (isLeft) {
                row.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
            } else {
                // 检查是否到底
                var maxScroll = row.scrollWidth - row.clientWidth - 5;
                if (row.scrollLeft >= maxScroll) {
                    var hint = document.getElementById(rowName + 'Hint');
                    if (hint) {
                        hint.textContent = '小主，到底了!!!';
                        hint.style.display = '';
                        setTimeout(function () { hint.style.display = 'none'; }, 2500);
                    }
                    return;
                }
                row.scrollBy({ left: scrollAmount, behavior: 'smooth' });
            }
        });
    }

    function buildCard(v) {
        var name = v.name || v.title || '';
        var img = v.image || '';
        return '<div class="poster-card" data-name="' + name + '">' +
            (img ? '<img class="poster-img" src="' + img + '" loading="lazy">' : '<div class="poster-placeholder">🎬</div>') +
            '<div class="poster-title">' + name + '</div>' +
            '<div class="poster-meta">' + (v.rating ? '⭐' + v.rating.toFixed(1) : '') +
            (v.remarks ? ' · ' + v.remarks : '') + '</div></div>';
    }

    function bindClicks(row) {
        row.querySelectorAll('.poster-card').forEach(function (c) {
            c.addEventListener('click', function () {
                window.location.href = getPagePrefix() + 'play.html?name=' + encodeURIComponent(this.getAttribute('data-name'));
            });
        });
    }

    function loadTopTV() {
        window.app.getCategoryVideos(13, 1).then(function (data) {
            var row = document.getElementById('tvRow');
            if (!row || !data.videos) return;
            var sorted = data.videos.sort(function (a, b) { return (b.rating || 0) - (a.rating || 0); }).slice(0, 10);
            row.innerHTML = sorted.map(buildCard).join('');
            bindClicks(row);
        });
    }

    function loadTopMovies() {
        window.app.getCategoryVideos(1, 1).then(function (data) {
            var row = document.getElementById('movieRow');
            if (!row || !data.videos) return;
            var sorted = data.videos.sort(function (a, b) { return (b.rating || 0) - (a.rating || 0); }).slice(0, 10);
            row.innerHTML = sorted.map(buildCard).join('');
            bindClicks(row);
        });
    }

    function loadTopAnime() {
        window.app.getAnimeCatalog('all').then(function (data) {
            var row = document.getElementById('animeRow');
            if (!row || !data) return;
            var items = data.slice(0, 10);
            row.innerHTML = items.map(buildCard).join('');
            bindClicks(row);
        });
    }

    init();
})();

    function loadContinueWatching() {
        try {
            var history = JSON.parse(localStorage.getItem('tv_app_history') || '[]');
            if (!history.length) return;
            var section = document.getElementById('continueWatching');
            if (!section) return;
            var row = document.getElementById('continueRow');
            if (!row) return;
            var items = history.slice(0, 10).map(function (h) {
                var progress = h.playbackPosition ? Math.round(h.playbackPosition / 60) + 'min' : '';
                return '<div class="poster-card" data-name="' + (h.showName || '') + '">' +
                    (h.showImage ? '<img class="poster-img" src="' + h.showImage + '">' : '<div class="poster-placeholder">📺</div>') +
                    '<div class="poster-title">' + (h.showName || '') + '</div>' +
                    '<div class="poster-meta">' + (h.episodeName || '') + (progress ? ' · ' + progress : '') + '</div></div>';
            }).join('');
            row.innerHTML = items;
            section.style.display = '';
            var cards = row.querySelectorAll('.poster-card');
            for (var c = 0; c < cards.length; c++) {
                cards[c].addEventListener('click', function () {
                    window.location.href = getPagePrefix() + 'play.html?name=' + encodeURIComponent(this.getAttribute('data-name'));
                });
            }
        } catch (e) {}
    }
