// play.js - 播放页逻辑
// 职责：加载剧集详情、选集列表、播放视频、记录观看历史

(function () {
    'use strict';

    var currentShow = null;     // 当前剧集详情
    var currentPlayer = null;   // 当前播放器实例
    var currentEpisode = null;  // 当前播放的分集

    // 从 URL 参数获取 showId
    function getShowIdFromUrl() {
        var urlParams = new URLSearchParams(window.location.search);
        var id = urlParams.get('id');
        if (id) {
            return parseInt(id, 10);
        }
        return null;
    }

    function init() {
        initNav();

        var showId = getShowIdFromUrl();
        if (!showId) {
            showEmptyMessage('未指定剧集');
            return;
        }

        var mainContent = document.getElementById('mainContent');
        if (!mainContent) {
            return;
        }

        mainContent.innerHTML =
            '<div class="player-page">' +
            '<div class="player-container" id="playerContainer">' +
            '<div class="loading-spinner"><div class="spinner"></div></div>' +
            '</div>' +
            '<div class="player-info" id="playerInfo">' +
            '<div class="show-name">加载中...</div>' +
            '</div>' +
            '<div class="episode-list" id="episodeList">' +
            '<div class="loading-spinner"><div class="spinner"></div></div>' +
            '</div>' +
            '</div>';

        loadShowDetail(showId);
    }

    function loadShowDetail(showId) {
        getShowDetail(showId)
            .then(function (detail) {
                currentShow = detail;
                renderPlayerInfo(detail);
                renderEpisodeList(detail.episodes);
                playFirstEpisode(detail.episodes);
            })
            .catch(function (error) {
                showEmptyMessage('加载失败，请返回重试');
            });
    }

    function renderPlayerInfo(show) {
        var infoEl = document.getElementById('playerInfo');
        if (!infoEl) {
            return;
        }
        var genresText = (show.genres || []).join(' · ');
        var isFav = isFavorited(show.id);
        var favButtonHtml = isFav
            ? '<button id="favButton" style="background:#f5a623;color:white;border:none;padding:4px 12px;border-radius:4px;cursor:pointer;">★ 已收藏</button>'
            : '<button id="favButton" style="background:#4a90d9;color:white;border:none;padding:4px 12px;border-radius:4px;cursor:pointer;">☆ 收藏</button>';

        infoEl.innerHTML =
            '<div class="show-name">' + show.name + '</div>' +
            '<div class="episode-name">' + genresText + ' | 评分: ' + (show.rating || '暂无') + '</div>' +
            '<div style="margin-top:8px;">' + favButtonHtml + '</div>';

        var favBtn = document.getElementById('favButton');
        if (favBtn) {
            favBtn.addEventListener('click', function () {
                if (isFavorited(show.id)) {
                    removeFavorite(show.id);
                    favBtn.textContent = '☆ 收藏';
                    favBtn.style.background = '#4a90d9';
                } else {
                    addFavorite({
                        id: show.id,
                        name: show.name,
                        image: show.image || '',
                        genres: show.genres || [],
                        rating: show.rating
                    });
                    favBtn.textContent = '★ 已收藏';
                    favBtn.style.background = '#f5a623';
                }
            });
        }
    }

    function renderEpisodeList(episodes) {
        var listEl = document.getElementById('episodeList');
        if (!listEl) {
            return;
        }

        if (!episodes || episodes.length === 0) {
            listEl.innerHTML =
                '<div class="empty-state">' +
                '<div class="empty-text">暂无分集信息</div>' +
                '</div>';
            return;
        }

        var seasons = {};
        for (var i = 0; i < episodes.length; i++) {
            var ep = episodes[i];
            var season = ep.season;
            if (!seasons[season]) {
                seasons[season] = [];
            }
            seasons[season].push(ep);
        }

        var html = '';
        var seasonKeys = Object.keys(seasons).sort(function (a, b) { return a - b; });
        for (var s = 0; s < seasonKeys.length; s++) {
            var seasonNum = seasonKeys[s];
            var seasonEps = seasons[seasonNum];
            html += '<div class="season-title">第 ' + seasonNum + ' 季（' + seasonEps.length + ' 集）</div>';
            for (var e = 0; e < seasonEps.length; e++) {
                var ep = seasonEps[e];
                html +=
                    '<div class="episode-item" data-ep-id="' + ep.id + '" data-season="' + ep.season + '" data-number="' + ep.number + '">' +
                    '<span class="ep-number">第 ' + ep.number + ' 集</span>' +
                    '<span class="ep-name">' + (ep.name || '第 ' + ep.number + ' 集') + '</span>' +
                    '</div>';
            }
        }

        listEl.innerHTML = html;

        var items = listEl.querySelectorAll('.episode-item');
        for (var j = 0; j < items.length; j++) {
            items[j].addEventListener('click', function () {
                var epId = parseInt(this.getAttribute('data-ep-id'), 10);
                var season = parseInt(this.getAttribute('data-season'), 10);
                var number = parseInt(this.getAttribute('data-number'), 10);
                playEpisode({ id: epId, season: season, number: number, name: this.querySelector('.ep-name').textContent });
            });
        }
    }

    function playFirstEpisode(episodes) {
        if (!episodes || episodes.length === 0) {
            return;
        }
        var firstEp = episodes[0];
        playEpisode(firstEp);
    }

    function playEpisode(episode) {
        currentEpisode = episode;

        var videoUrl = getVideoUrl(episode);

        var playerContainer = document.getElementById('playerContainer');
        if (!playerContainer) {
            return;
        }

        if (currentPlayer) {
            currentPlayer.destroy();
            currentPlayer = null;
        }

        currentPlayer = createPlayer(playerContainer, videoUrl);
        currentPlayer.play();

        currentPlayer.onError(function (errorMsg) {
            showPlayerError(playerContainer, errorMsg, function () {
                var fallbackUrl = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4';
                currentPlayer.destroy();
                currentPlayer = createPlayer(playerContainer, fallbackUrl);
                currentPlayer.play();
            });
        });

        if (currentShow) {
            addHistory(currentShow, episode);
        }

        var infoEl = document.getElementById('playerInfo');
        if (infoEl && currentShow) {
            var epTitle = episode.name || '第 ' + episode.number + ' 集';
            var isFav = isFavorited(currentShow.id);
            var favButtonHtml = isFav
                ? '<button id="favButton" style="background:#f5a623;color:white;border:none;padding:4px 12px;border-radius:4px;cursor:pointer;">★ 已收藏</button>'
                : '<button id="favButton" style="background:#4a90d9;color:white;border:none;padding:4px 12px;border-radius:4px;cursor:pointer;">☆ 收藏</button>';

            infoEl.innerHTML =
                '<div class="show-name">' + currentShow.name + '</div>' +
                '<div class="episode-name">正在播放：S' + episode.season + 'E' + episode.number + ' ' + epTitle + '</div>' +
                '<div style="margin-top:8px;">' + favButtonHtml + '</div>';

            var favBtn = document.getElementById('favButton');
            if (favBtn) {
                favBtn.addEventListener('click', function () {
                    if (isFavorited(currentShow.id)) {
                        removeFavorite(currentShow.id);
                        favBtn.textContent = '☆ 收藏';
                        favBtn.style.background = '#4a90d9';
                    } else {
                        addFavorite({
                            id: currentShow.id,
                            name: currentShow.name,
                            image: currentShow.image || '',
                            genres: currentShow.genres || [],
                            rating: currentShow.rating
                        });
                        favBtn.textContent = '★ 已收藏';
                        favBtn.style.background = '#f5a623';
                    }
                });
            }
        }
    }

    function getVideoUrl(episode) {
        var sampleVideos = [
            'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
            'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
            'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
            'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4'
        ];
        var index = ((episode.number || 1) - 1) % sampleVideos.length;
        return sampleVideos[index];
    }

    function showEmptyMessage(message) {
        var mainContent = document.getElementById('mainContent');
        if (mainContent) {
            mainContent.innerHTML =
                '<div class="empty-state">' +
                '<div class="empty-icon">📺</div>' +
                '<div class="empty-text">' + message + '</div>' +
                '<button onclick="window.history.back()">返回</button>' +
                '</div>';
        }
    }

    init();
})();
