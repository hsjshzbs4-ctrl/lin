// nav.js - 导航模块
// 职责：创建左侧图标导航栏，负责页面切换

/**
 * 初始化左侧导航栏
 * 将导航 HTML 插入到页面中
 */
function initNav() {
    var navHtml = '<div class="side-nav" id="sideNav">' +
        '<div class="logo">📺</div>' +
        buildNavItem('home', '🏠', '首页', true) +
        buildNavItem('search', '🔍', '搜索', false) +
        buildNavItem('favorites', '⭐', '收藏', false) +
        buildNavItem('history', '🕐', '历史', false) +
        '</div>';

    // 在每个页面的 body 开头插入导航
    var container = document.getElementById('appContainer');
    if (!container) {
        return;
    }
    container.innerHTML = navHtml + '<div class="main-content" id="mainContent"></div>';

    // 绑定点击事件
    bindNavEvents();
}

/**
 * 构建单个导航项 HTML
 */
function buildNavItem(pageName, icon, label, isActive) {
    var activeClass = isActive ? ' active' : '';
    return '<button class="nav-item' + activeClass + '" data-page="' + pageName + '">' +
        '<span class="nav-icon">' + icon + '</span>' +
        '<span class="nav-label">' + label + '</span>' +
        '</button>';
}

/**
 * 绑定导航点击事件
 */
function bindNavEvents() {
    var navItems = document.querySelectorAll('.nav-item');
    for (var i = 0; i < navItems.length; i++) {
        navItems[i].addEventListener('click', function () {
            var page = this.getAttribute('data-page');
            navigateTo(page);
        });
    }
}

/**
 * 切换到指定页面
 * @param {string} page - 页面名称：'home' | 'search' | 'favorites' | 'history'
 */
function navigateTo(page) {
    // 获取当前页面的基础路径前缀
    var prefix = getPagePrefix();

    var pageMap = {
        'home': prefix + 'index.html',
        'search': prefix + 'search.html',
        'favorites': prefix + 'favorites.html',
        'history': prefix + 'history.html'
    };

    var targetUrl = pageMap[page];
    if (targetUrl) {
        window.location.href = targetUrl;
    }
}

/**
 * 获取当前页面路径的前缀
 * 在 Electron file:// 协议下自动适配
 */
function getPagePrefix() {
    // 从当前 URL 提取目录路径
    var currentPath = window.location.href;
    var lastSlash = currentPath.lastIndexOf('/');
    if (lastSlash === -1) {
        return '';
    }
    return currentPath.substring(0, lastSlash + 1);
}

/**
 * 设置当前激活的导航项
 * @param {string} pageName - 当前页面名称
 */
function setActiveNav(pageName) {
    var items = document.querySelectorAll('.nav-item');
    for (var i = 0; i < items.length; i++) {
        items[i].classList.remove('active');
        if (items[i].getAttribute('data-page') === pageName) {
            items[i].classList.add('active');
        }
    }
}
