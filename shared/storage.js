// storage.js - 本地存储模块 + 账号系统
// 职责：账号登录/注册、收藏夹、观看历史，localStorage持久化

var ACCOUNTS_KEY = 'tv_app_accounts';
var CURRENT_USER_KEY = 'tv_app_current_user';
var FAVORITES_KEY = 'tv_app_favorites';
var HISTORY_KEY = 'tv_app_history';
var MAX_HISTORY = 200;
var MAX_INACTIVE_DAYS = 30;

// ==================== 账号系统 ====================

function simpleHash(str) {
    var hash = 0;
    for (var i = 0; i < str.length; i++) {
        var c = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + c;
        hash = hash & hash;
    }
    return 'h' + Math.abs(hash).toString(16);
}

function getAccounts() {
    try { return JSON.parse(localStorage.getItem(ACCOUNTS_KEY)) || {}; } catch (e) { return {}; }
}

function saveAccounts(accounts) {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function registerAccount(username, password) {
    var accounts = getAccounts();
    if (accounts[username]) return { success: false, error: '用户名已存在' };
    accounts[username] = { password: simpleHash(password), createdAt: Date.now(), lastLogin: Date.now() };
    saveAccounts(accounts);
    localStorage.setItem(CURRENT_USER_KEY, username);
    return { success: true };
}

function loginAccount(username, password) {
    var accounts = getAccounts();
    var acc = accounts[username];
    if (!acc) return { success: false, error: '用户名不存在' };
    if (acc.password !== simpleHash(password)) return { success: false, error: '密码错误' };
    acc.lastLogin = Date.now();
    saveAccounts(accounts);
    localStorage.setItem(CURRENT_USER_KEY, username);
    return { success: true };
}

function isLoggedIn() { return !!localStorage.getItem(CURRENT_USER_KEY); }

function getCurrentUser() {
    var uname = localStorage.getItem(CURRENT_USER_KEY);
    if (!uname) return null;
    var accounts = getAccounts();
    return accounts[uname] ? { username: uname, lastLogin: accounts[uname].lastLogin } : null;
}

function clearAccountData() {
    localStorage.removeItem(CURRENT_USER_KEY);
    localStorage.removeItem(FAVORITES_KEY);
    localStorage.removeItem(HISTORY_KEY);
}

function logout() {
    localStorage.removeItem(CURRENT_USER_KEY);
    window.location.href = getPagePrefix ? getPagePrefix() + 'login.html' : 'login.html';
}

// ==================== 收藏功能 ====================

/**
 * 获取全部收藏列表
 * @returns {Array}
 */
function getFavorites() {
    var data = localStorage.getItem(FAVORITES_KEY);
    if (!data) {
        return [];
    }
    try {
        return JSON.parse(data);
    } catch (e) {
        return [];
    }
}

/**
 * 添加收藏
 * @param {Object} show - 剧集简要信息 { id, name, image, genres, rating }
 */
function addFavorite(show) {
    var favorites = getFavorites();
    // 检查是否已收藏（不重复添加）
    for (var i = 0; i < favorites.length; i++) {
        if (favorites[i].id === show.id) {
            return; // 已收藏，静默忽略
        }
    }
    favorites.unshift({
        id: show.id,
        name: show.name,
        image: show.image || '',
        genres: show.genres || [],
        rating: show.rating || null,
        addedAt: new Date().toISOString()
    });
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
}

/**
 * 取消收藏
 * @param {number} showId - 剧集 ID
 */
function removeFavorite(showId) {
    var favorites = getFavorites();
    var newList = favorites.filter(function (item) {
        return item.id !== showId;
    });
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(newList));
}

/**
 * 检查某部剧是否已收藏
 * @param {number} showId - 剧集 ID
 * @returns {boolean}
 */
function isFavorited(showId) {
    var favorites = getFavorites();
    for (var i = 0; i < favorites.length; i++) {
        if (favorites[i].id === showId) {
            return true;
        }
    }
    return false;
}

// ==================== 观看历史 ====================

/**
 * 获取观看历史列表
 * @returns {Array}
 */
function getHistory() {
    var data = localStorage.getItem(HISTORY_KEY);
    if (!data) {
        return [];
    }
    try {
        return JSON.parse(data);
    } catch (e) {
        return [];
    }
}

/**
 * 添加观看记录
 * @param {Object} show - 剧集信息
 * @param {Object} episode - 分集信息 { id, season, number, name }
 */
function addHistory(show, episode) {
    var history = getHistory();
    // 如果已有同一剧集同一集的记录，先移除
    history = history.filter(function (item) {
        return !(item.showId === show.id && item.episodeId === episode.id);
    });
    // 新记录放在最前面
    history.unshift({
        showId: show.id,
        showName: show.name,
        showImage: show.image || '',
        episodeId: episode.id,
        episodeName: episode.name || '',
        season: episode.season,
        episodeNumber: episode.number,
        watchedAt: new Date().toISOString()
    });
    // 限制最大条数
    if (history.length > MAX_HISTORY) {
        history = history.slice(0, MAX_HISTORY);
    }
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}
