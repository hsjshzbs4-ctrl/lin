// tv.js - 电视剧板块（本地目录秒开 + AppleCMS 合并丰富）
(function () {
    'use strict';

    var _onlineCache = {};

    function init() {
        initNav(); setActiveNav('tv');
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<h1 class="page-title">📺 电视剧</h1>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇨🇳 国产剧</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="tv-cn">‹</button>' +
            '<div class="scroll-row-items" id="cnRow"><div class="loading-spinner"><div class="spinner"></div></div></div>' +
            '<button class="scroll-arrow scroll-right" data-row="tv-cn">›</button></div>' +
            '<div class="scroll-hint" id="tv-cnHint"></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇰🇷 韩剧</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="tv-kr">‹</button>' +
            '<div class="scroll-row-items" id="krRow"><div class="loading-spinner"><div class="spinner"></div></div></div>' +
            '<button class="scroll-arrow scroll-right" data-row="tv-kr">›</button></div>' +
            '<div class="scroll-hint" id="tv-krHint"></div></div>' +
            '<div class="scroll-row"><div class="scroll-row-header"><span class="scroll-row-title">🇺🇸 美剧</span></div>' +
            '<div class="scroll-wrapper"><button class="scroll-arrow scroll-left" data-row="tv-us">‹</button>' +
            '<div class="scroll-row-items" id="usRow"><div class="loading-spinner"><div class="spinner"></div></div></div>' +
            '<button class="scroll-arrow scroll-right" data-row="tv-us">›</button></div>' +
            '<div class="scroll-hint" id="tv-usHint"></div></div>';

        // 本地目录秒开
        loadLocal('tv', 'cn', 'cnRow');
        loadLocal('tv', 'kr', 'krRow');
        loadLocal('tv', 'us', 'usRow');

        // 后台在线API合并
        loadOnline(13, 'cnRow');
        loadOnline(15, 'krRow');
        loadOnline(16, 'usRow');

        // 滚动箭头事件
        document.addEventListener('click', function (e) {
            if (!e.target.classList.contains('scroll-arrow')) return;
            var rowName = e.target.getAttribute('data-row');
            var row = document.getElementById(rowName.replace('tv-', '') + 'Row');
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

        var posterMap = {};
        for (var li = 0; li < localItems.length; li++) {
            var ln = (localItems[li].name || '').replace(/\s+/g, '');
            if (localItems[li].image && !posterMap[ln]) posterMap[ln] = localItems[li].image;
        }
        for (var oi = 0; oi < onlineVideos.length; oi++) {
            var on = (onlineVideos[oi].name || '').replace(/\s+/g, '');
            if (onlineVideos[oi].image && !posterMap[on]) posterMap[on] = onlineVideos[oi].image;
        }

        var cards = row.querySelectorAll('.poster-card');
        for (var c = 0; c < cards.length; c++) {
            var card = cards[c];
            var cardName = (card.getAttribute('data-name') || '').replace(/\s+/g, '');
            var img = card.querySelector('img.poster-img');
            var placeholder = card.querySelector('.poster-placeholder');

            if (img && img.style.display !== 'none' && img.src && img.src.length > 5) continue;

            var posterUrl = posterMap[cardName];
            if (posterUrl && posterUrl.indexOf('http') === 0) {
                if (img) {
                    img.src = posterUrl;
                    img.style.display = '';
                    if (placeholder) placeholder.style.display = 'none';
                } else if (placeholder) {
                    var newImg = document.createElement('img');
                    newImg.className = 'poster-img';
                    newImg.src = posterUrl;
                    newImg.loading = 'lazy';
                    newImg.onerror = function () { this.style.display = 'none'; if (this.nextElementSibling) this.nextElementSibling.style.display = 'flex'; };
                    card.insertBefore(newImg, card.firstChild);
                }
            }
        }
    }

    function loadLocal(type, sub, rowId) {
        window.app.getTypeCatalog(type, sub).then(function (items) {
            if (items && items.length > 0) {
                var mapped = items.map(function (v) {
                    return { name: v.name, image: v.image || '', rating: v.rating, remarks: (v.genres||[]).slice(0,2).join('/') + ' · ' + v.year };
                });
                var row = document.getElementById(rowId);
                row._localItems = mapped;
                row.innerHTML = mapped.slice(0, 10).map(buildCard).join('');
                bindClicks(row);
                if (_onlineCache[rowId]) mergeLocalAndOnline(rowId);
            }
        }).catch(function () {});
    }

    function loadOnline(catId, rowId) {
        window.app.getCategoryVideos(catId, 1).then(function (d) {
            if (d && d.videos && d.videos.length > 0) {
                _onlineCache[rowId] = d.videos;
                mergeLocalAndOnline(rowId);
            }
        }).catch(function () {});
    }

    function buildCard(v) {
        var initial = (v.name || '剧').charAt(0);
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

    function bindClicks(el) {
        el.querySelectorAll('.poster-card').forEach(function (c) {
            c.addEventListener('click', function () {
                window.location.href = getPagePrefix() + 'play.html?name=' + encodeURIComponent(this.getAttribute('data-name'));
            });
        });
    }

    init();
})();
