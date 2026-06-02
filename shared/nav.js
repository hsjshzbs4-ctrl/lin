// nav.js - 顶部导航（电视剧·电影·动漫·搜索·用户）
var NAV_ITEMS = [
    { page: 'index',   label: '首页', icon: '🏠' },
    { page: 'tv',      label: '电视剧', icon: '📺' },
    { page: 'movies',  label: '电影', icon: '🎬' },
    { page: 'anime',   label: '动漫', icon: '🎌' },
    { page: 'settings',label: '设置', icon: '⚙️' },
    { page: 'user',    label: '我的', icon: '👤' }
];

function initNav() {
    var html = '<div class="top-nav" id="topNav">';
    html += '<span class="nav-logo" data-page="index" style="font-weight:700;letter-spacing:-1px;">LH</span>';
    html += '<div class="nav-links">';

    var current = getCurrentPage();
    for (var i = 0; i < NAV_ITEMS.length; i++) {
        var item = NAV_ITEMS[i];
        var cls = (item.page === current) ? 'nav-link active' : 'nav-link';
        html += '<button class="' + cls + '" data-page="' + item.page + '">' + item.icon + ' ' + item.label + '</button>';
    }

    html += '</div>';
    html += '<div class="nav-search"><input type="text" id="topSearchInput" placeholder="搜索APP内影视..."></div>';
    html += '<div class="win-controls" style="display:flex;align-items:center;gap:2px;margin-left:12px;-webkit-app-region:no-drag;">' +
        '<button class="win-btn" id="winMin" title="最小化" style="width:32px;height:28px;background:transparent;border:none;color:#aaa;cursor:pointer;font-size:16px;border-radius:4px;">─</button>' +
        '<button class="win-btn" id="winMax" title="最大化" style="width:32px;height:28px;background:transparent;border:none;color:#aaa;cursor:pointer;font-size:14px;border-radius:4px;">□</button>' +
        '<button class="win-btn" id="winClose" title="关闭" style="width:32px;height:28px;background:transparent;border:none;color:#aaa;cursor:pointer;font-size:16px;border-radius:4px;">✕</button>' +
        '</div>';
    html += '</div>';

    var container = document.getElementById('appContainer');
    if (!container) return;
    container.innerHTML = html + '<div class="main-content" id="mainContent"></div>';

    // 导航点击
    var links = document.querySelectorAll('.nav-link, .nav-logo');
    for (var j = 0; j < links.length; j++) {
        links[j].addEventListener('click', function () {
            var page = this.getAttribute('data-page');
            navigateTo(page);
        });
    }

    // 搜索
    var si = document.getElementById('topSearchInput');
    if (si) {
        si.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && this.value.trim()) {
                var prefix = getPagePrefix();
                window.location.href = prefix + 'play.html?name=' + encodeURIComponent(this.value.trim());
            }
        });
    }

    // 窗口控制按钮（frame:false 无边框模式）
    var winMin = document.getElementById('winMin');
    var winMax = document.getElementById('winMax');
    var winClose = document.getElementById('winClose');
    if (winMin) winMin.addEventListener('click', function () { window.app.minimizeWindow(); });
    if (winMax) winMax.addEventListener('click', function () {
        window.app.maximizeWindow().then(function (maximized) {
            winMax.textContent = maximized ? '❐' : '□';
        });
    });
    if (winClose) winClose.addEventListener('click', function () { window.app.closeWindow(); });

    // 未登录重定向
    if (current !== 'login' && current !== 'user' && !isLoggedIn()) {
        window.location.href = getPagePrefix() + 'login.html';
    }
}

function getCurrentPage() {
    // 优先从 body data-page 属性读取
    if (document.body && document.body.getAttribute('data-page')) {
        return document.body.getAttribute('data-page');
    }
    // Fallback: URL 解析
    var path = window.location.pathname || '';
    var file = path.split('/').pop().replace('.html', '');
    if (!file || file === 'index') return 'index';
    return file;
}

function setActiveNav(pageName) {
    var links = document.querySelectorAll('.nav-link');
    for (var i = 0; i < links.length; i++) {
        links[i].classList.remove('active');
        if (links[i].getAttribute('data-page') === pageName) links[i].classList.add('active');
    }
}

function navigateTo(page) {
    var prefix = getPagePrefix();
    var m = {
        'index': prefix + 'index.html',
        'tv': prefix + 'tv.html',
        'movies': prefix + 'movies.html',
        'anime': prefix + 'anime.html',
        'settings': prefix + 'settings.html',
        'user': prefix + 'user.html'
    };
    if (m[page]) window.location.href = m[page];
}

function getPagePrefix() {
    var p = window.location.href;
    var s = p.lastIndexOf('/');
    return s === -1 ? '' : p.substring(0, s + 1);
}
