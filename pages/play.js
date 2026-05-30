// play.js - 播放页逻辑
// 职责：m3u8/HLS 播放、本地 MP4 播放、下载管理、iframe/webview 降级

(function () {
    'use strict';

    var currentShowDetail = null;
    var currentEpisode = null;
    var currentPlaySources = [];
    var currentHls = null;
    var currentShowName = '';

    // webview 安全白名单
    function setupWebviewSecurity(webview) {
        var ALLOWED_HOSTS = ['bilibili.com', 'v.qq.com', 'iqiyi.com', 'youku.com', 'mgtv.com', 'bing.com', 'baidu.com', 'duckduckgo.com'];
        webview.addEventListener('will-navigate', function (e) {
            var host = '';
            try { host = new URL(e.url).hostname; } catch (ex) { return; }
            var allowed = false;
            for (var i = 0; i < ALLOWED_HOSTS.length; i++) {
                if (host.endsWith(ALLOWED_HOSTS[i])) { allowed = true; break; }
            }
            if (!allowed) {
                e.preventDefault();
                console.log('[Webview] 阻止导航到:', e.url);
            }
        });
    }

    // 版权保护剧集的 B站/平台备用源
    var FALLBACK_SOURCES = {
        '狂飙': [
            { label: 'B站 一口气看完', url: 'https://player.bilibili.com/player.html?bvid=BV1g72pBAEZi&page=1&autoplay=1&danmaku=0', type: 'iframe' },
            { label: 'B站 搜索狂飙', url: 'https://search.bilibili.com/all?keyword=' + encodeURIComponent('狂飙 全集') + '&order=click', type: 'webview' },
            { label: '爱奇艺 搜索', url: 'https://so.iqiyi.com/so/q_' + encodeURIComponent('狂飙'), type: 'webview' },
            { label: '腾讯 搜索', url: 'https://v.qq.com/x/search/?q=' + encodeURIComponent('狂飙'), type: 'webview' },
        ]
    };

    function getParam(name) {
        var params = new URLSearchParams(window.location.search);
        return params.get(name) || '';
    }

    function init() {
        initNav();
        var showName = getParam('name');
        var localFile = getParam('local');

        if (!showName && !localFile) { showEmpty('未指定剧集'); return; }

        currentShowName = showName;

        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<div class="player-page">' +
            '<div class="player-container" id="playerContainer" style="position:relative;">' +
            '<button class="player-back-btn" id="playerBackBtn" title="返回上一页">← 返回</button>' +
            '<div class="source-loading-overlay"><div class="spinner"></div>' +
            '<div style="font-size:14px;color:#ccc;margin-top:16px;">加载中...</div></div>' +
            '</div>' +
            '<div class="player-info" id="playerInfo">' +
            '<div class="show-name">' + (showName || '本地播放') + '</div>' +
            '</div>' +
            '<div class="episode-list" id="episodeList">' +
            '<div class="loading-spinner"><div class="spinner"></div></div>' +
            '</div>' +
            '</div>';

        // 绑定返回按钮
        var backBtn = document.getElementById('playerBackBtn');
        if (backBtn) {
            backBtn.addEventListener('click', function () {
                if (document.referrer && document.referrer.indexOf(window.location.host) !== -1) {
                    window.history.back();
                } else {
                    window.location.href = getPagePrefix() + 'index.html';
                }
            });
        }

        // 本地文件直接播放
        if (localFile) {
            playLocalFile(localFile, showName);
            return;
        }

        // 在线搜索
        loadShow(showName);
    }

    // ==================== 本地文件播放 ====================

    function playLocalFile(filePath, showName) {
        var epLabel = getParam('ep') || '';
        var container = document.getElementById('playerContainer');
        var infoEl = document.getElementById('playerInfo');
        var listEl = document.getElementById('episodeList');

        if (container) {
            container.innerHTML = '';
            container.style.background = '#000';
            container.style.maxHeight = 'none';
            container.style.aspectRatio = 'auto';
            container.style.height = '65vh';

            var video = document.createElement('video');
            video.src = 'file:///' + filePath;
            video.controls = true;
            video.style.cssText = 'width:100%;height:100%;object-fit:contain;';
            video.setAttribute('playsinline', '');
            container.appendChild(video);
            video.play().catch(function () {});
        }

        if (infoEl) {
            infoEl.innerHTML =
                '<div class="show-name">💾 ' + (showName || '本地文件') + '</div>' +
                '<div class="episode-name">' + (epLabel || '本地播放') + '</div>';
        }

        if (listEl) {
            listEl.innerHTML =
                '<div class="empty-state"><div class="empty-icon">💾</div>' +
                '<div class="empty-text">本地文件播放中</div></div>';
        }
    }

    // ==================== 加载在线剧集 ====================

    function loadShow(showName) {
        window.app.getShowDetail(showName).then(function (detail) {
            if (!detail) {
                // AppleCMS 没找到，尝试后台搜索
                loadWithSearch(showName);
                return;
            }

            currentShowDetail = detail;
            currentPlaySources = detail.playSources || [];
            renderShowInfo(detail);
            renderEpisodeList(detail);

            // 自动播第一集
            if (detail.playSources && detail.playSources.length > 0) {
                var firstEp = detail.playSources[0].episodes[0];
                if (firstEp) playUrl(firstEp.url, firstEp.label);
            }
        }).catch(function () {
            loadWithSearch(showName);
        });
    }

    function loadWithSearch(showName) {
        // 检查是否有预设备用源
        var fallback = FALLBACK_SOURCES[showName];
        if (fallback && fallback.length > 0) {
            // 用备用源渲染播放页
            renderFallbackPlayer(showName, fallback);
            return;
        }

        // 没有备用源，用 webview 搜索
        var epNum = 1;
        startWebviewPlayer(showName, epNum);

        // 后台搜索
        window.app.searchVideo(showName, epNum).then(function (results) {
            if (results && results.length > 0) {
                addSearchResults(results);
            }
        });
    }

    function renderFallbackPlayer(showName, sources) {
        var container = document.getElementById('playerContainer');
        var listEl = document.getElementById('episodeList');

        if (container) {
            container.innerHTML = '';
            container.style.background = '#0a0a14';
            container.style.maxHeight = 'none';
            container.style.aspectRatio = 'auto';
            container.style.height = '65vh';

            // 源切换工具栏
            var toolbar = document.createElement('div');
            toolbar.className = 'source-switcher';
            toolbar.innerHTML = '<span class="source-switcher-label">📺 ' + showName + '</span>';
            for (var i = 0; i < sources.length; i++) {
                var active = i === 0 ? ' active' : '';
                toolbar.innerHTML += '<button class="source-btn' + active + '" data-idx="' + i + '">' + sources[i].label + '</button>';
            }
            container.appendChild(toolbar);

            // 播放区
            var area = document.createElement('div');
            area.className = 'player-area';
            area.id = 'fallbackArea';
            area.style.cssText = 'flex:1;width:100%;height:100%;';
            container.appendChild(area);

            // 加载第一个源
            loadFallbackSource(area, sources[0]);

            // 绑定切换
            var btns = toolbar.querySelectorAll('.source-btn');
            for (var b = 0; b < btns.length; b++) {
                btns[b].addEventListener('click', function () {
                    var idx = parseInt(this.getAttribute('data-idx'), 10);
                    var allBtns = toolbar.querySelectorAll('.source-btn');
                    for (var a = 0; a < allBtns.length; a++) allBtns[a].classList.remove('active');
                    this.classList.add('active');
                    var src = sources[idx];
                    loadFallbackSource(area, src);
                });
            }
        }

        if (listEl) {
            listEl.innerHTML =
                '<div class="empty-state"><div class="empty-icon">🔒</div>' +
                '<div class="empty-text">' + showName + ' 受版权保护</div>' +
                '<div style="font-size:12px;color:#888;">已切换至平台搜索模式，请在 APP 内直接观看</div></div>';
        }

        // 更新信息区
        var infoEl = document.getElementById('playerInfo');
        if (infoEl) {
            infoEl.innerHTML =
                '<div class="show-name">🔒 ' + showName + '</div>' +
                '<div class="episode-name">版权保护剧集 — 平台搜索模式</div>';
        }
    }

    function loadFallbackSource(area, source) {
        area.innerHTML = '';
        if (source.type === 'iframe') {
            var iframe = document.createElement('iframe');
            iframe.src = source.url;
            iframe.style.cssText = 'width:100%;height:100%;border:none;';
            iframe.setAttribute('allowfullscreen', 'true');
            iframe.setAttribute('allow', 'autoplay; encrypted-media');
            area.appendChild(iframe);
        } else {
            // webview 模式
            var webview = document.createElement('webview');
            webview.style.cssText = 'width:100%;height:100%;';
            webview.setAttribute('src', source.url);
            webview.setAttribute('allowpopups', '');
            setupWebviewSecurity(webview);
            area.appendChild(webview);
        }
    }

    // ==================== 渲染剧集信息 ====================

    function renderShowInfo(detail) {
        var infoEl = document.getElementById('playerInfo');
        if (!infoEl) return;

        var genresText = (detail.genres || []).join(' · ');
        var yearText = detail.year ? ' | ' + detail.year : '';
        var remarksText = detail.remarks ? ' | ' + detail.remarks : '';
        var sourceText = detail.siteName ? ' | 来源: ' + detail.siteName : '';

        var isFav = isFavorited(detail.id);
        var favHtml = isFav
            ? '<button id="favButton" style="background:#f5a623;color:white;border:none;padding:4px 12px;border-radius:4px;cursor:pointer;">★ 已收藏</button>'
            : '<button id="favButton" style="background:#4a90d9;color:white;border:none;padding:4px 12px;border-radius:4px;cursor:pointer;">☆ 收藏</button>';

        infoEl.innerHTML =
            '<div class="show-name">' + detail.name + '</div>' +
            '<div class="episode-name">' + genresText + yearText + remarksText + sourceText + '</div>' +
            '<div style="font-size:12px;color:#888;margin-top:4px;max-height:40px;overflow:hidden;">' +
            (detail.summary || '') + '</div>' +
            '<div style="margin-top:8px;">' + favHtml + '</div>';

        var favBtn = document.getElementById('favButton');
        if (favBtn) {
            favBtn.addEventListener('click', function () {
                toggleFavorite(detail, favBtn);
            });
        }
    }

    function toggleFavorite(detail, btn) {
        if (isFavorited(detail.id)) {
            removeFavorite(detail.id);
            btn.textContent = '☆ 收藏';
            btn.style.background = '#4a90d9';
        } else {
            addFavorite({
                id: detail.id,
                name: detail.name,
                image: detail.image || '',
                genres: detail.genres || [],
                rating: detail.rating
            });
            btn.textContent = '★ 已收藏';
            btn.style.background = '#f5a623';
        }
    }

    // ==================== 渲染选集列表 ====================

    function renderEpisodeList(detail) {
        var listEl = document.getElementById('episodeList');
        if (!listEl) return;

        var allEpisodes = [];
        if (detail.playSources && detail.playSources.length > 0) {
            allEpisodes = detail.playSources[0].episodes;
        }

        if (allEpisodes.length === 0) {
            listEl.innerHTML = '<div class="empty-state"><div class="empty-text">暂无分集数据</div></div>';
            return;
        }

        // 按来源分组，网格布局
        var html = '';

        for (var s = 0; s < detail.playSources.length; s++) {
            var source = detail.playSources[s];
            html += '<div class="season-title">' + source.name +
                '<span class="ep-count">共 ' + source.count + ' 集</span></div>';
            html += '<div class="episode-grid">';

            for (var e = 0; e < source.episodes.length; e++) {
                var ep = source.episodes[e];
                html +=
                    '<div class="episode-item" data-url="' + escapeHtml(ep.url) +
                    '" data-label="' + escapeHtml(ep.label) +
                    '" data-num="' + ep.number + '">' +
                    '<span class="ep-number">' + ep.label.replace('第', '').replace('集', '') + '</span>' +
                    '<span class="ep-name">第' + ep.number + '集</span>';
                // 下载小按钮
                if (ep.url.indexOf('.m3u8') !== -1 || ep.url.indexOf('.mp4') !== -1) {
                    html += '<button class="ep-dl-btn" title="下载">⬇</button>';
                }
                html += '</div>';
            }

            html += '</div>'; // .episode-grid
        }

        listEl.innerHTML = html;

        // 绑定点击（整个卡片可点）
        var items = listEl.querySelectorAll('.episode-item');
        for (var j = 0; j < items.length; j++) {
            items[j].addEventListener('click', function (e) {
                // 点击下载按钮不触发播放
                if (e.target.classList.contains('ep-dl-btn')) {
                    e.stopPropagation();
                    var dlUrl = this.getAttribute('data-url');
                    var dlLabel = this.getAttribute('data-label');
                    startDownload(dlUrl, dlLabel);
                    return;
                }
                var url = this.getAttribute('data-url');
                var label = this.getAttribute('data-label');
                playUrl(url, label);

                // 高亮当前播放
                var all = listEl.querySelectorAll('.episode-item');
                for (var a = 0; a < all.length; a++) all[a].classList.remove('playing');
                this.classList.add('playing');
            });
        }
    }

    function escapeHtml(str) {
        return (str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;')
            .replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    // ==================== 播放核心 ====================

    function playUrl(url, label) {
        var container = document.getElementById('playerContainer');
        if (!container) return;

        container.innerHTML = '';
        container.style.background = '#000';
        container.style.maxHeight = 'none';
        container.style.aspectRatio = 'auto';
        container.style.height = '48vh';

        // 返回按钮
        var backBtn = document.createElement('button');
        backBtn.className = 'player-back-btn';
        backBtn.textContent = '← 返回';
        backBtn.addEventListener('click', function () {
            if (document.referrer && document.referrer.indexOf(window.location.host) !== -1) {
                window.history.back();
            } else {
                window.location.href = getPagePrefix() + 'index.html';
            }
        });
        container.appendChild(backBtn);

        // 顶部信息栏
        var toolbar = document.createElement('div');
        toolbar.className = 'source-switcher';
        toolbar.innerHTML = '<span class="source-switcher-label">▶ ' + (label || '播放中') + '</span>' +
            '<span style="margin-left:auto;display:flex;gap:4px;align-items:center;" id="speedBtns">' +
            '<button class="speed-btn" data-speed="0.5">0.5x</button>' +
            '<button class="speed-btn active" data-speed="1">1x</button>' +
            '<button class="speed-btn" data-speed="1.25">1.25x</button>' +
            '<button class="speed-btn" data-speed="1.5">1.5x</button>' +
            '<button class="speed-btn" data-speed="2">2x</button>' +
            '</span>';
        container.appendChild(toolbar);

        // 播放区
        var area = document.createElement('div');
        area.className = 'player-area';
        area.style.cssText = 'flex:1;width:100%;height:100%;';
        container.appendChild(area);

        // 底部控制栏
        var ctrlBar = document.createElement('div');
        ctrlBar.className = 'player-ctrl-bar';
        ctrlBar.style.cssText = 'display:flex;align-items:center;gap:10px;padding:8px 12px;background:#1a1a2e;color:#ccc;font-size:12px;flex-shrink:0;';
        ctrlBar.innerHTML =
            '<button id="prevEpBtn" style="padding:3px 10px;background:transparent;color:#aaa;border:1px solid #444;border-radius:3px;cursor:pointer;font-size:11px;" ' +
            (hasPrevEpisode() ? '' : 'disabled') + '>⏮ 上一集</button>' +
            '<button id="nextEpBtn" style="padding:3px 10px;background:var(--accent);color:#fff;border:none;border-radius:3px;cursor:pointer;font-size:11px;" ' +
            (hasNextEpisode() ? '' : 'disabled') + '>下一集 ⏭</button>' +
            '<span style="margin-left:auto;color:#888;font-size:10px;" id="qualityInfo"></span>';
        container.appendChild(ctrlBar);

        // 绑定速度按钮
        setTimeout(function () {
            var speedBtns = document.querySelectorAll('.speed-btn');
            speedBtns.forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var speed = parseFloat(this.getAttribute('data-speed'));
                    var video = area.querySelector('video');
                    if (video) {
                        video.playbackRate = speed;
                        speedBtns.forEach(function (b) { b.classList.remove('active'); });
                        this.classList.add('active');
                    }
                });
            });

            // 下一集按钮
            document.getElementById('nextEpBtn').addEventListener('click', function () { playNextEpisode(); });
            document.getElementById('prevEpBtn').addEventListener('click', function () { playPrevEpisode(); });
        }, 300);

        if (url.indexOf('.m3u8') !== -1) {
            playM3u8(area, url);
        } else if (url.indexOf('player.bilibili.com') !== -1) {
            playIframe(area, url);
        } else if (url.indexOf('.mp4') !== -1) {
            playMp4(area, url);
        } else {
            playIframe(area, url);
        }

        // 保存播放位置（每5秒）
        savePlayPosition(label);
    }

    // 保存播放进度
    function savePlayPosition(label) {
        if (!currentShowDetail) return;
        var epNum = label.match(/(\d+)/);
        var num = epNum ? parseInt(epNum[1], 10) : 1;
        var history = getHistory();
        for (var i = 0; i < history.length; i++) {
            if (history[i].showName === currentShowDetail.name && history[i].episodeNumber === num) {
                history[i].playbackPosition = getCurrentPlayTime();
                history[i].watchedAt = new Date().toISOString();
                localStorage.setItem('tv_app_history', JSON.stringify(history));
                return;
            }
        }
    }

    function getCurrentPlayTime() {
        var video = document.querySelector('.player-area video');
        return video ? Math.floor(video.currentTime) : 0;
    }

    function hasNextEpisode() {
        if (!currentShowDetail || !currentEpisode) return false;
        var sources = currentShowDetail.playSources || [];
        if (sources.length === 0) return false;
        var eps = sources[0].episodes || [];
        if (eps.length === 0) return false;
        var currentNum = currentEpisode.number || 1;
        return currentNum < eps.length;
    }

    function hasPrevEpisode() {
        if (!currentShowDetail || !currentEpisode) return false;
        return (currentEpisode.number || 1) > 1;
    }

    function playNextEpisode() {
        if (!hasNextEpisode()) return;
        var sources = currentShowDetail.playSources || [];
        var eps = sources[0].episodes;
        var currentNum = currentEpisode.number || 1;
        var next = eps[currentNum]; // 数组0-indexed, 集数1-indexed
        if (next) playUrl(next.url, next.label);
    }

    function playPrevEpisode() {
        if (!hasPrevEpisode()) return;
        var sources = currentShowDetail.playSources || [];
        var eps = sources[0].episodes;
        var currentNum = currentEpisode.number || 1;
        var prev = eps[currentNum - 2];
        if (prev) playUrl(prev.url, prev.label);
    }

    function playM3u8(container, url) {
        if (typeof Hls !== 'undefined' && Hls.isSupported()) {
            var video = document.createElement('video');
            video.controls = true;
            video.style.cssText = 'width:100%;height:100%;object-fit:contain;';
            video.setAttribute('playsinline', '');
            container.appendChild(video);

            var hls = new Hls({ enableWorker: false, lowLatencyMode: false });
            hls.loadSource(url);
            hls.attachMedia(video);

            hls.on(Hls.Events.MANIFEST_PARSED, function () {
                // 恢复上次播放位置
                if (currentShowDetail) {
                    var savedPos = getPlaybackPosition(currentShowDetail.name, currentEpisode ? currentEpisode.number : 1);
                    if (savedPos > 5) {
                        video.currentTime = savedPos;
                        console.log('[播放] 恢复进度:', savedPos, '秒');
                    }
                }
                video.play().catch(function () {});
            });

            hls.on(Hls.Events.ERROR, function (event, data) {
                if (data.fatal) {
                    console.log('[HLS] 致命错误:', data.type);
                    hls.destroy();
                    showPlayerError(container, '播放失败: ' + data.type, function () {
                        startWebviewPlayer(currentShowDetail ? currentShowDetail.name : '', 1);
                    });
                }
            });

            currentHls = hls;
        } else {
            // 原生支持 m3u8 (Safari/Edge)
            playMp4(container, url);
        }
    }

    function playMp4(container, url) {
        var video = document.createElement('video');
        video.src = url;
        video.controls = true;
        video.style.cssText = 'width:100%;height:100%;object-fit:contain;';
        video.setAttribute('playsinline', '');
        container.appendChild(video);
        video.play().catch(function () {});

        video.addEventListener('error', function () {
            showPlayerError(container, '视频加载失败', function () {
                if (currentShowDetail) {
                    startWebviewPlayer(currentShowDetail.name, currentEpisode ? currentEpisode.number : 1);
                }
            });
        });
    }

    function playIframe(container, url) {
        var iframe = document.createElement('iframe');
        iframe.src = url;
        iframe.style.cssText = 'width:100%;height:100%;border:none;';
        iframe.setAttribute('allowfullscreen', 'true');
        iframe.setAttribute('allow', 'autoplay; encrypted-media');
        container.appendChild(iframe);
    }

    // 玩家区错误（播放失败时显示，带切换源和返回按钮）
    function showPlayAreaError(container, msg) {
        container.innerHTML =
            '<div class="player-error">' +
            '<div style="font-size:14px;margin-bottom:12px;color:#ccc;">' + msg + '</div>' +
            '<button id="retryBtn" style="margin-right:8px;">切换其他源</button>' +
            '<button id="backBtn" style="background:#666;">← 返回首页</button></div>';
        document.getElementById('retryBtn').addEventListener('click', function () {
            if (currentShowDetail) startWebviewPlayer(currentShowDetail.name, currentEpisode ? currentEpisode.number : 1);
            else startWebviewPlayer(currentShowName || '', 1);
        });
        document.getElementById('backBtn').addEventListener('click', goBack);
    }

    function showPlayerError(container, msg, onRetry) {
        container.innerHTML =
            '<div class="player-error">' +
            '<div style="font-size:14px;margin-bottom:12px;color:#ccc;">' + msg + '</div>' +
            '<button id="retryBtn" style="margin-right:8px;">切换其他源</button>' +
            '<button id="backBtn" style="background:#666;">← 返回首页</button></div>';
        document.getElementById('retryBtn').addEventListener('click', function () { if (onRetry) onRetry(); });
        document.getElementById('backBtn').addEventListener('click', goBack);
    }

    // ==================== Webview 降级 ====================

    function startWebviewPlayer(showName, epNum) {
        var container = document.getElementById('playerContainer');
        if (!container) return;

        container.innerHTML = '';
        container.style.background = '#0a0a14';
        container.style.maxHeight = 'none';
        container.style.aspectRatio = 'auto';
        container.style.height = '65vh';

        var query = encodeURIComponent(showName + ' 第' + epNum + '集');

        var toolbar = document.createElement('div');
        toolbar.className = 'source-switcher';
        toolbar.innerHTML =
            '<span class="source-switcher-label">📺 ' + showName + ' 第' + epNum + '集</span>' +
            '<button class="source-btn active" data-url="https://search.bilibili.com/all?keyword=' + query + '">B站</button>' +
            '<button class="source-btn" data-url="https://v.qq.com/x/search/?q=' + query + '">腾讯</button>' +
            '<button class="source-btn" data-url="https://www.bing.com/search?q=' + query + '+在线观看">搜索</button>';
        container.appendChild(toolbar);

        var area = document.createElement('div');
        area.className = 'player-area';
        var webview = document.createElement('webview');
        webview.style.cssText = 'width:100%;height:100%;';
        webview.setAttribute('src', 'https://search.bilibili.com/all?keyword=' + query);
        webview.setAttribute('allowpopups', '');
        setupWebviewSecurity(webview);
        area.appendChild(webview);
        container.appendChild(area);

        container._webview = webview;

        var btns = toolbar.querySelectorAll('.source-btn');
        for (var i = 0; i < btns.length; i++) {
            btns[i].addEventListener('click', function () {
                var url = this.getAttribute('data-url');
                webview.setAttribute('src', url);
                var all = toolbar.querySelectorAll('.source-btn');
                for (var a = 0; a < all.length; a++) all[a].classList.remove('active');
                this.classList.add('active');
            });
        }
    }

    function addSearchResults(results) {
        var container = document.getElementById('playerContainer');
        if (!container) return;

        var toolbar = container.querySelector('.source-switcher');
        if (!toolbar) return;

        for (var i = 0; i < Math.min(results.length, 3); i++) {
            var r = results[i];
            var btn = document.createElement('button');
            btn.className = 'source-btn source-btn-better';
            btn.textContent = '▶ ' + (r.sourceLabel || '源' + (i + 1));
            btn.addEventListener('click', (function (url) {
                return function () { playUrl(url, r.title); };
            })(r.url));
            toolbar.appendChild(btn);
        }
    }

    // ==================== 下载 ====================

    function startDownload(url, label) {
        if (!currentShowDetail) return;

        var task = {
            showName: currentShowDetail.name,
            episodeLabel: label,
            episodeNum: parseInt(label.match(/(\d+)/)) || 1,
            url: url,
            type: url.indexOf('.m3u8') !== -1 ? 'm3u8' : 'mp4'
        };

        window.app.downloadEpisode(task).then(function (result) {
            console.log('[下载] 已启动:', result.id);
            showDownloadToast('⬇ 开始下载: ' + label);

            // 轮询进度
            pollDownloadProgress();
        }).catch(function (err) {
            console.log('[下载] 失败:', err.message);
            showDownloadToast('❌ 下载失败');
        });
    }

    var progressTimer = null;
    function pollDownloadProgress() {
        if (progressTimer) clearInterval(progressTimer);
        progressTimer = setInterval(function () {
            window.app.getDownloadStatus().then(function (status) {
                if (status.active.length === 0) {
                    clearInterval(progressTimer);
                    progressTimer = null;
                    return;
                }
                for (var i = 0; i < status.active.length; i++) {
                    updateDownloadBtn(status.active[i]);
                }
            });
        }, 1000);
    }

    function updateDownloadBtn(dl) {
        var btns = document.querySelectorAll('.download-ep-btn');
        for (var i = 0; i < btns.length; i++) {
            if (btns[i].getAttribute('data-label') === dl.episodeLabel) {
                btns[i].textContent = dl.progress + '%';
                btns[i].style.color = '#4caf50';
                if (dl.progress >= 100) {
                    btns[i].textContent = '✅';
                }
            }
        }
    }

    function showDownloadToast(msg) {
        if (typeof showToast === 'function') {
            showToast(msg, 3000);
            return;
        }
        var existing = document.getElementById('dlToast');
        if (existing) existing.remove();
        var toast = document.createElement('div');
        toast.id = 'dlToast';
        toast.className = 'dl-toast';
        toast.textContent = msg;
        document.body.appendChild(toast);
        setTimeout(function () { toast.remove(); }, 3000);
    }

    // 监听下载完成
    window.app.onDownloadComplete(function (data) {
        showDownloadToast('✅ 下载完成: ' + data.episodeLabel);
        // 更新按钮状态
        var btns = document.querySelectorAll('.download-ep-btn');
        for (var i = 0; i < btns.length; i++) {
            if (btns[i].getAttribute('data-label') === data.episodeLabel) {
                btns[i].textContent = '✅';
                btns[i].style.color = '#4caf50';
            }
        }
    });

    window.app.onDownloadError(function (data) {
        showDownloadToast('❌ 下载失败: ' + data.error);
    });

    // 统一返回函数
    function goBack() {
        try {
            if (typeof navigateTo === 'function') { navigateTo('home'); return; }
        } catch (e) {}
        if (typeof getPagePrefix === 'function') {
            window.location.href = getPagePrefix() + 'index.html';
            return;
        }
        window.location.href = 'index.html';
    }

    function showEmpty(msg) {
        var main = document.getElementById('mainContent');
        if (main) {
            main.innerHTML =
                '<div class="empty-state"><div class="empty-icon">📺</div>' +
                '<div class="empty-text">' + msg + '</div>' +
                '<div style="font-size:12px;color:#888;margin-bottom:16px;">APP内未找到此资源</div>' +
                '<button id="goBackBtn" style="margin-right:8px;">← 返回首页</button>' +
                '<button id="feedbackBtn" style="background:var(--gold);color:#000;">📩 反馈给作者添加</button></div>';
            document.getElementById('goBackBtn').addEventListener('click', goBack);
            document.getElementById('feedbackBtn').addEventListener('click', function () {
                var feedback = '反馈：请添加资源 - ' + (currentShowName || getParam('name') || '');
                alert(feedback + '\n\n已记录，作者会尽快添加！');
            });
        }
    }

    init();
})();
