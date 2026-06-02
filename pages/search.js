// search.js - 搜索页逻辑
// 职责：处理搜索输入，展示搜索结果

(function () {
    'use strict';

    function init() {
        initNav();
        setActiveNav('search');

        var mainContent = document.getElementById('mainContent');
        if (!mainContent) {
            return;
        }

        mainContent.innerHTML =
            '<h1 class="page-title">搜索剧集</h1>' +
            '<div class="search-box">' +
            '<span class="search-icon">🔍</span>' +
            '<input type="text" id="searchInput" placeholder="输入剧名搜索...">' +
            '</div>' +
            '<div id="searchResults"></div>';

        // 绑定搜索输入（防抖处理）
        var searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', debounce(handleSearch, 400));
            // 自动聚焦
            searchInput.focus();
        }
    }

    function handleSearch() {
        var keyword = document.getElementById('searchInput').value.trim();
        var resultsEl = document.getElementById('searchResults');

        if (!keyword) {
            resultsEl.innerHTML =
                '<div class="empty-state">' +
                '<div class="empty-icon">🔍</div>' +
                '<div class="empty-text">输入关键词开始搜索</div>' +
                '</div>';
            return;
        }

        showLoading(true);
        searchShows(keyword)
            .then(function (results) {
                showLoading(false);
                if (results.length === 0) {
                    resultsEl.innerHTML =
                        '<div class="empty-state">' +
                        '<div class="empty-icon">😕</div>' +
                        '<div class="empty-text">没有找到相关剧集</div>' +
                        '</div>';
                    return;
                }
                renderResults(results);
            })
            .catch(function (error) {
                showLoading(false);
                showError(resultsEl, '搜索失败，请检查网络', function () {
                    handleSearch();
                });
            });
    }

    function renderResults(results) {
        var resultsEl = document.getElementById('searchResults');
        var html = '<div class="show-grid">';
        for (var i = 0; i < results.length; i++) {
            var s = results[i];
            var ratingText = s.rating ? '⭐ ' + s.rating.toFixed(1) : '';
            html +=
                '<div class="show-card" data-id="' + s.id + '" data-name="' + s.name + '">' +
                '<img class="card-image" src="' + s.image + '" alt="' + s.name + '" loading="lazy">' +
                '<div class="card-info">' +
                '<div class="card-title" title="' + s.name + '">' + s.name + '</div>' +
                '<div class="card-meta">' +
                '<span class="rating-star">' + ratingText + '</span>' +
                '</div>' +
                '</div>' +
                '</div>';
        }
        html += '</div>';
        resultsEl.innerHTML = html;

        // 绑定卡片点击 → 跳转播放页
        var cards = resultsEl.querySelectorAll('.show-card');
        for (var c = 0; c < cards.length; c++) {
            cards[c].addEventListener('click', function () {
                var showId = this.getAttribute('data-id');
                var showName = this.getAttribute('data-name') || '';
                window.location.href = getPagePrefix() + 'play.html?name=' + encodeURIComponent(showName) + '&id=' + showId;
            });
        }
    }

    function showLoading(show) {
        var resultsEl = document.getElementById('searchResults');
        if (show) {
            resultsEl.innerHTML =
                '<div class="loading-spinner"><div class="spinner"></div></div>';
        }
    }

    function showError(container, message, retryCallback) {
        container.innerHTML =
            '<div class="error-banner">' +
            '<span>' + message + '</span>' +
            '<button id="retryButton">重试</button>' +
            '</div>';
        var retryBtn = document.getElementById('retryButton');
        if (retryBtn && retryCallback) {
            retryBtn.addEventListener('click', function () {
                if (retryCallback) {
                    retryCallback();
                }
            });
        }
    }

    init();
})();
