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

        // 国产剧：自动搜索并嵌入 B站播放器
        if (currentShow && currentShow.source === 'chinese') {
            playChineseEpisode(playerContainer, currentShow.name, episode);
        } else {
            // 海外剧：用 HTML5 播放器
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
        }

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
        // 国产剧尝试使用公开可用的视频源
        if (currentShow && currentShow.source === 'chinese') {
            return getChineseVideoUrl(currentShow.name, episode);
        }

        // 海外剧使用示例视频
        var sampleVideos = [
            'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
            'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
            'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
            'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4'
        ];
        var index = ((episode.number || 1) - 1) % sampleVideos.length;
        return sampleVideos[index];
    }

    /**
     * 获取国产剧视频 URL
     * 尝试从公开资源获取，不可用时返回空字符串（触发 iframe 模式）
     * @param {string} showName - 剧名
     * @param {Object} episode - 分集信息
     * @returns {string} 视频 URL 或空字符串
     */
    function getChineseVideoUrl(showName, episode) {
        return '';
    }

    /**
     * 播放国产剧：自动搜索视频并嵌入播放器
     * 流程：显示加载 → 调B站API搜索 → 获取视频ID → 嵌入播放器自动播放
     * @param {HTMLElement} container - 播放器容器
     * @param {string} showName - 剧名
     * @param {Object} episode - 分集信息
     */
    function playChineseEpisode(container, showName, episode) {
        var epNum = episode.number || 1;

        // 重置容器样式
        container.style.maxHeight = 'none';
        container.style.aspectRatio = 'auto';
        container.style.height = '65vh';

        // 显示加载状态
        container.innerHTML =
            '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;background:#0a0a14;color:#ccc;">' +
            '<div class="spinner" style="margin-bottom:16px;"></div>' +
            '<div style="font-size:14px;">正在搜索 ' + showName + ' 第' + epNum + '集...（Puppeteer 爬虫）</div>' +
            '</div>';

        // 通过 preload 调用主进程 Puppeteer 爬虫
        window.videoSearch.search(showName, epNum).then(function (results) {
            if (!results || results.length === 0) {
                fallbackToWebview(container, showName, episode);
                return;
            }

            var first = results[0];

            // 爬虫提取到的 iframe/视频直链 → 直接嵌入播放
            if (first.type === 'iframe') {
                embedIframePlayer(container, first.url, first.allUrls || [], showName, episode);
            } else if (first.type === 'direct') {
                embedDirectVideo(container, first.url, showName, episode);
            } else if (first.type === 'webpage') {
                // 视频页面：用 webview 直接加载（是具体集数页，不是搜索页）
                loadWebviewWithResults(container, showName, episode, [first]);
            } else if (first.type === 'bilibili') {
                embedBilibiliPlayer(container, first.url, first.bvid, showName, episode);
            } else {
                fallbackToWebview(container, showName, episode);
            }
        }).catch(function () {
            fallbackToWebview(container, showName, episode);
        });
    }

    /**
     * 嵌入 iframe 播放器（爬虫提取到的视频 iframe 地址）
     * 只嵌入播放器 iframe，不是整个网页
     */
    function embedIframePlayer(container, iframeUrl, allUrls, showName, episode) {
        container.innerHTML = '';
        container.style.background = '#000';

        // 顶部切换条
        var toolbar = document.createElement('div');
        toolbar.style.cssText =
            'background:#1a1a2e;color:#fff;padding:6px 10px;display:flex;align-items:center;justify-content:space-between;font-size:12px;flex-shrink:0;flex-wrap:wrap;gap:4px;';
        var btnHtml = '<span style="white-space:nowrap;">▶ ' + showName + ' 第' + (episode.number || 1) + '集</span>';

        // 多个备选源切换按钮
        if (allUrls && allUrls.length > 1) {
            for (var i = 0; i < allUrls.length; i++) {
                var style = (i === 0) ? ' style="background:#4a90d9;color:#fff;"' : '';
                btnHtml += '<button class="webview-source-btn"' + style +
                    ' data-url="' + allUrls[i] + '">源' + (i + 1) + '</button>';
            }
        }
        toolbar.innerHTML = btnHtml;
        container.appendChild(toolbar);

        // iframe 嵌入视频播放器
        var iframe = document.createElement('iframe');
        iframe.id = 'videoIframe';
        iframe.src = iframeUrl;
        iframe.style.cssText = 'flex:1;width:100%;border:none;';
        iframe.setAttribute('allowfullscreen', 'true');
        iframe.setAttribute('allow', 'autoplay; encrypted-media');
        container.appendChild(iframe);

        // 绑定切换按钮
        var buttons = toolbar.querySelectorAll('.webview-source-btn');
        for (var b = 0; b < buttons.length; b++) {
            buttons[b].addEventListener('click', function () {
                var url = this.getAttribute('data-url');
                var f = document.getElementById('videoIframe');
                if (f) f.src = url;
                var allBtns = toolbar.querySelectorAll('.webview-source-btn');
                for (var a = 0; a < allBtns.length; a++) {
                    allBtns[a].style.background = 'transparent';
                    allBtns[a].style.color = '#4a90d9';
                }
                this.style.background = '#4a90d9';
                this.style.color = '#fff';
            });
        }
    }

    /**
     * 嵌入 mp4/m3u8 直链播放
     */
    function embedDirectVideo(container, videoUrl, showName, episode) {
        // 如果是 m3u8，需要特殊播放器，这里简化处理：用 iframe 包装
        if (videoUrl.indexOf('.m3u8') !== -1) {
            // 用 video.js 或其他 HLS 播放器的 iframe 包装
            var iframeHtml = '<html><body style=\"margin:0;background:#000;\">' +
                '<video src=\"' + videoUrl + '\" controls autoplay ' +
                'style=\"width:100%;height:100%;\" playsinline></video></body></html>';
            container.innerHTML = '';
            container.style.background = '#000';
            var iframe = document.createElement('iframe');
            iframe.src = 'data:text/html;charset=utf-8,' + encodeURIComponent(iframeHtml);
            iframe.style.cssText = 'flex:1;width:100%;border:none;';
            iframe.setAttribute('allowfullscreen', 'true');
            container.appendChild(iframe);
        } else {
            // mp4 直链用 HTML5 播放器
            currentPlayer = createPlayer(container, videoUrl);
            currentPlayer.play();
        }
    }

    /**
     * 用 webview 加载搜索结果页
     * 自动加载第一个结果，顶部提供源切换按钮
     */
    function loadWebviewWithResults(container, showName, episode, results) {
        container.innerHTML = '';
        var epNum = episode.number || 1;

        if (results.length === 0) {
            fallbackToWebview(container, showName, episode);
            return;
        }

        // 顶部源切换工具条
        var toolbar = document.createElement('div');
        toolbar.style.cssText =
            'background:#1a1a2e;color:#fff;padding:6px 10px;display:flex;align-items:center;justify-content:space-between;font-size:12px;flex-shrink:0;overflow-x:auto;';
        var btnHtml = '<span style="margin-right:8px;white-space:nowrap;">▶ ' + showName + ' 第' + epNum + '集</span>';
        for (var i = 0; i < results.length; i++) {
            var activeClass = (i === 0) ? ' style="background:#4a90d9;color:#fff;"' : '';
            btnHtml += '<button class="webview-source-btn"' + activeClass +
                ' data-url="' + results[i].url + '" data-index="' + i + '">' +
                (results[i].source || '源' + (i + 1)) + '</button>';
        }
        // 加一个通用搜索按钮
        var searchQuery = encodeURIComponent(showName + ' 第' + epNum + '集');
        btnHtml += '<button class="webview-source-btn" data-url="https://www.bing.com/search?q=' + searchQuery + '+在线观看" data-index="search">搜索</button>';
        toolbar.innerHTML = btnHtml;
        container.appendChild(toolbar);

        // webview 加载第一个结果
        var webview = document.createElement('webview');
        webview.id = 'videoWebview';
        webview.style.cssText = 'flex:1;width:100%;height:100%;';
        webview.setAttribute('src', results[0].url);
        webview.setAttribute('allowpopups', '');
        container.appendChild(webview);

        // 绑定切换按钮
        var buttons = toolbar.querySelectorAll('.webview-source-btn');
        for (var b = 0; b < buttons.length; b++) {
            buttons[b].addEventListener('click', function () {
                var targetUrl = this.getAttribute('data-url');
                webview.setAttribute('src', targetUrl);
                // 高亮
                var allBtns = toolbar.querySelectorAll('.webview-source-btn');
                for (var a = 0; a < allBtns.length; a++) {
                    allBtns[a].style.background = 'transparent';
                    allBtns[a].style.color = '#4a90d9';
                }
                this.style.background = '#4a90d9';
                this.style.color = '#fff';
            });
        }
    }

    /**
     * 嵌入 B站播放器 iframe
     * @param {HTMLElement} container - 播放器容器
     * @param {string} bvid - B站视频 BV 号
     * @param {string} showName - 剧名
     * @param {Object} episode - 分集信息
     */
    function embedBilibiliPlayer(container, playerUrl, bvid, showName, episode) {
        container.innerHTML = '';
        container.style.background = '#000';

        // 顶部信息条 + 按钮
        var infoBar = document.createElement('div');
        infoBar.style.cssText =
            'background:#1a1a2e;color:#fff;padding:6px 12px;display:flex;align-items:center;justify-content:space-between;font-size:12px;flex-shrink:0;';
        infoBar.innerHTML =
            '<span>▶ ' + showName + ' 第' + (episode.number || 1) + '集</span>' +
            '<span style="display:flex;gap:6px;">' +
            '<button class="webview-source-btn" id="refreshBiliBtn">刷新</button>' +
            '<button class="webview-source-btn" id="fallbackBtn" style="border-color:#f5a623;color:#f5a623;">搜索其他源</button>' +
            '</span>';
        container.appendChild(infoBar);

        // 刷新按钮
        var refreshBtn = infoBar.querySelector('#refreshBiliBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', function () {
                var player = document.getElementById('biliPlayer');
                if (player) {
                    player.src = player.src;
                }
            });
        }

        // 降级按钮
        var fallbackBtn = infoBar.querySelector('#fallbackBtn');
        if (fallbackBtn) {
            fallbackBtn.addEventListener('click', function () {
                fallbackToWebview(container, showName, episode);
            });
        }

        // B站播放器 iframe（使用主进程构造好的完整 URL）
        var iframe = document.createElement('iframe');
        iframe.id = 'biliPlayer';
        iframe.src = playerUrl;
        iframe.style.cssText = 'flex:1;width:100%;border:none;';
        iframe.setAttribute('allowfullscreen', 'true');
        iframe.setAttribute('allow', 'autoplay; encrypted-media');
        container.appendChild(iframe);
    }

    /**
     * 降级方案：webview 搜索模式（API 调用失败时使用）
     * @param {HTMLElement} container - 播放器容器
     * @param {string} showName - 剧名
     * @param {Object} episode - 分集信息
     */
    function fallbackToWebview(container, showName, episode) {
        container.innerHTML = '';
        container.style.maxHeight = 'none';
        container.style.aspectRatio = 'auto';
        container.style.height = '65vh';
        var epNum = episode.number || 1;
        var searchQuery = encodeURIComponent(showName + ' 第' + epNum + '集');

        var toolbar = document.createElement('div');
        toolbar.style.cssText =
            'background:#1a1a2e;color:#fff;padding:6px 12px;display:flex;align-items:center;justify-content:space-between;font-size:12px;flex-shrink:0;';
        toolbar.innerHTML =
            '<span>📺 ' + showName + ' 第' + epNum + '集</span>' +
            '<span style="display:flex;gap:6px;">' +
            '<button class="webview-source-btn" data-src="https://search.bilibili.com/all?keyword=' + searchQuery + '&order=click">B站</button>' +
            '<button class="webview-source-btn" data-src="https://v.qq.com/x/search/?q=' + searchQuery + '">腾讯</button>' +
            '<button class="webview-source-btn" data-src="https://www.iqiyi.com/search/?q=' + searchQuery + '">爱奇艺</button>' +
            '<button class="webview-source-btn" data-src="https://www.bing.com/search?q=' + searchQuery + '+在线观看">搜索</button>' +
            '</span>';
        container.appendChild(toolbar);

        var webview = document.createElement('webview');
        webview.id = 'videoWebview';
        webview.style.cssText = 'flex:1;width:100%;height:100%;';
        webview.setAttribute('src', 'https://search.bilibili.com/all?keyword=' + searchQuery + '&order=click');
        webview.setAttribute('allowpopups', '');
        webview.setAttribute('disablewebsecurity', '');
        container.appendChild(webview);

        var buttons = toolbar.querySelectorAll('.webview-source-btn');
        for (var b = 0; b < buttons.length; b++) {
            buttons[b].addEventListener('click', function () {
                var newSrc = this.getAttribute('data-src');
                webview.setAttribute('src', newSrc);
                var allBtns = toolbar.querySelectorAll('.webview-source-btn');
                for (var a = 0; a < allBtns.length; a++) {
                    allBtns[a].style.background = 'transparent';
                    allBtns[a].style.color = '#4a90d9';
                }
                this.style.background = '#4a90d9';
                this.style.color = '#fff';
            });
        }
        buttons[0].style.background = '#4a90d9';
        buttons[0].style.color = '#fff';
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
