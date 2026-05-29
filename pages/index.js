// index.js - 首页逻辑
// 职责：加载并展示热门剧集列表、分类筛选

(function () {
    'use strict';

    var currentGenre = ''; // 当前选中的分类，空字符串代表全部
    var allShows = [];     // 全部剧集数据缓存

    // 页面初始化
    function init() {
        initNav();
        setActiveNav('home');

        var mainContent = document.getElementById('mainContent');
        if (!mainContent) {
            return;
        }

        mainContent.innerHTML =
            '<h1 class="page-title">热门剧集</h1>' +
            '<div class="genre-tags" id="genreTags">' +
            '<span class="genre-tag active" data-genre="">全部</span>' +
            '</div>' +
            '<div id="showGrid"></div>';

        loadShows();
    }

    // 加载剧集数据
    function loadShows() {
        showLoading(true);
        getShowList()
            .then(function (shows) {
                allShows = shows;
                renderGenreTags(shows);
                renderShows(shows);
                showLoading(false);
            })
            .catch(function (error) {
                showError('网络异常，请检查网络', loadShows);
                showLoading(false);
            });
    }

    // 渲染分类标签
    function renderGenreTags(shows) {
        var allGenres = [];
        var seen = {};
        for (var i = 0; i < shows.length; i++) {
            var genres = shows[i].genres || [];
            for (var j = 0; j < genres.length; j++) {
                var g = genres[j];
                if (!seen[g]) {
                    seen[g] = true;
                    allGenres.push(g);
                }
            }
        }
        allGenres.sort();

        var tagsContainer = document.getElementById('genreTags');
        var html = '<span class="genre-tag active" data-genre="">全部</span>';
        for (var k = 0; k < allGenres.length; k++) {
            html += '<span class="genre-tag" data-genre="' + allGenres[k] + '">' + allGenres[k] + '</span>';
        }
        tagsContainer.innerHTML = html;

        // 绑定分类点击事件
        var tags = tagsContainer.querySelectorAll('.genre-tag');
        for (var t = 0; t < tags.length; t++) {
            tags[t].addEventListener('click', function () {
                currentGenre = this.getAttribute('data-genre');
                // 高亮当前标签
                var allTags = document.querySelectorAll('.genre-tag');
                for (var a = 0; a < allTags.length; a++) {
                    allTags[a].classList.remove('active');
                }
                this.classList.add('active');
                filterAndRender();
            });
        }
    }

    // 分类筛选并重新渲染
    function filterAndRender() {
        if (!currentGenre) {
            renderShows(allShows);
            return;
        }
        var filtered = [];
        for (var i = 0; i < allShows.length; i++) {
            var genres = allShows[i].genres || [];
            for (var j = 0; j < genres.length; j++) {
                if (genres[j] === currentGenre) {
                    filtered.push(allShows[i]);
                    break;
                }
            }
        }
        renderShows(filtered);
    }

    // 渲染剧集卡片
    function renderShows(shows) {
        var gridEl = document.getElementById('showGrid');
        if (!gridEl) {
            return;
        }

        if (shows.length === 0) {
            gridEl.innerHTML =
                '<div class="empty-state">' +
                '<div class="empty-icon">📭</div>' +
                '<div class="empty-text">暂无该分类的剧集</div>' +
                '</div>';
            return;
        }

        var html = '<div class="show-grid">';
        for (var i = 0; i < shows.length; i++) {
            var s = shows[i];
            var ratingText = s.rating ? '⭐ ' + s.rating.toFixed(1) : '';
            html +=
                '<div class="show-card" data-id="' + s.id + '">' +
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
        gridEl.innerHTML = html;

        // 绑定卡片点击事件 → 跳转到播放页
        var cards = gridEl.querySelectorAll('.show-card');
        for (var c = 0; c < cards.length; c++) {
            cards[c].addEventListener('click', function () {
                var showId = this.getAttribute('data-id');
                window.location.href = getPagePrefix() + 'play.html?id=' + showId;
            });
        }
    }

    // 显示/隐藏加载动画
    function showLoading(show) {
        var gridEl = document.getElementById('showGrid');
        if (!gridEl) {
            return;
        }
        if (show) {
            gridEl.innerHTML =
                '<div class="loading-spinner"><div class="spinner"></div></div>';
        }
    }

    // 显示错误提示
    function showError(message, retryCallback) {
        var mainContent = document.getElementById('mainContent');
        if (!mainContent) {
            return;
        }
        var banner = document.createElement('div');
        banner.className = 'error-banner';
        banner.innerHTML =
            '<span>' + message + '</span>' +
            '<button id="retryButton">重试</button>';
        mainContent.insertBefore(banner, mainContent.firstChild);

        var retryBtn = document.getElementById('retryButton');
        if (retryBtn) {
            retryBtn.addEventListener('click', function () {
                banner.remove();
                if (retryCallback) {
                    retryCallback();
                }
            });
        }
    }

    // 启动
    init();
})();
