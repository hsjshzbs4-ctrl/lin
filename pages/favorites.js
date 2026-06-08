// favorites.js - 收藏页逻辑
// 职责：展示已收藏剧集

(function () {
    'use strict';

    function init() {
        initNav();
        setActiveNav('favorites');

        var mainContent = document.getElementById('mainContent');
        if (!mainContent) {
            return;
        }

        mainContent.innerHTML =
            '<h1 class="page-title">⭐ 我的收藏</h1>' +
            '<div id="favoriteGrid"></div>';

        renderFavorites();
    }

    function renderFavorites() {
        var gridEl = document.getElementById('favoriteGrid');
        var favorites = getFavorites();

        if (favorites.length === 0) {
            gridEl.innerHTML =
                '<div class="empty-state">' +
                '<div class="empty-icon">📺</div>' +
                '<div class="empty-text">还没有收藏的剧集，去首页逛逛吧~</div>' +
                '<button data-nav="home">去首页</button>' +
                '</div>';

            var btn = gridEl.querySelector('button[data-nav]');
            if (btn) {
                btn.addEventListener('click', function () {
                    navigateTo('home');
                });
            }
            return;
        }

        var html = '<div class="show-grid">';
        for (var i = 0; i < favorites.length; i++) {
            var s = favorites[i];
            html +=
                '<div class="show-card" data-name="' + escAttr(s.name) + '">' +
                '<img class="card-image" src="' + escAttr(s.image) + '" alt="' + escAttr(s.name) + '" loading="lazy">' +
                '<div class="card-info">' +
                '<div class="card-title" title="' + s.name + '">' + s.name + '</div>' +
                '<div class="card-meta">' +
                '<span class="rating-star">' + (s.rating ? '⭐ ' + s.rating.toFixed(1) : '') + '</span>' +
                '</div>' +
                '</div>' +
                '</div>';
        }
        html += '</div>';
        gridEl.innerHTML = html;

        var cards = gridEl.querySelectorAll('.show-card');
        for (var c = 0; c < cards.length; c++) {
            cards[c].addEventListener('click', function () {
                var showName = this.getAttribute('data-name');
                window.location.href = getPagePrefix() + 'play.html?name=' + encodeURIComponent(showName);
            });
        }
    }

    function escHtml(str) {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function escAttr(str) {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    }

    init();
})();
