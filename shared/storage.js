// storage.js - 本地存储模块 + 账号系统
// 职责：账号登录/注册、收藏夹、观看历史，localStorage持久化

var _cfg = (typeof require !== 'undefined' ? require('./config.js') : null) || {};
var ACCOUNTS_KEY = (_cfg.STORAGE_KEYS && _cfg.STORAGE_KEYS.accounts) || 'tv_app_accounts';
var CURRENT_USER_KEY = (_cfg.STORAGE_KEYS && _cfg.STORAGE_KEYS.currentUser) || 'tv_app_current_user';
var FAVORITES_KEY = (_cfg.STORAGE_KEYS && _cfg.STORAGE_KEYS.favorites) || 'tv_app_favorites';
var HISTORY_KEY = (_cfg.STORAGE_KEYS && _cfg.STORAGE_KEYS.history) || 'tv_app_history';
var MAX_HISTORY = (_cfg.STORAGE_LIMITS && _cfg.STORAGE_LIMITS.maxHistory) || 200;
var MAX_INACTIVE_DAYS = (_cfg.STORAGE_LIMITS && _cfg.STORAGE_LIMITS.maxInactiveDays) || 30;

// ==================== 账号系统 ====================

// SHA-256 密码哈希（纯JS实现，兼容渲染进程）
function sha256(str) {
    function rightRotate(v, n) { return (v >>> n) | (v << (32 - n)); }
    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cd3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    var msg = unescape(encodeURIComponent(str));
    var bytes = new Array(msg.length);
    for (var i = 0; i < msg.length; i++) bytes[i] = msg.charCodeAt(i);
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length + 8) % 64 !== 0) bytes.push(0);
    for (var j = 0; j < 8; j++) bytes.push((bitLen >>> (8 * (7 - j))) & 0xff);
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    for (var bi = 0; bi < bytes.length; bi += 64) {
        var W = new Array(64);
        for (var t = 0; t < 16; t++) W[t] = (bytes[bi + t * 4] << 24) | (bytes[bi + t * 4 + 1] << 16) | (bytes[bi + t * 4 + 2] << 8) | bytes[bi + t * 4 + 3];
        for (var u = 16; u < 64; u++) W[u] = (rightRotate(W[u - 2], 17) ^ rightRotate(W[u - 2], 19) ^ (W[u - 2] >>> 10)) + W[u - 7] + (rightRotate(W[u - 15], 7) ^ rightRotate(W[u - 15], 18) ^ (W[u - 15] >>> 3)) + W[u - 16];
        var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
        for (var v = 0; v < 64; v++) {
            var S1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
            var ch = (e & f) ^ (~e & g);
            var temp1 = h + S1 + ch + K[v] + W[v];
            var S0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
            var maj = (a & b) ^ (a & c) ^ (b & c);
            var temp2 = S0 + maj;
            h = g; g = f; f = e; e = (d + temp1) >>> 0;
            d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
        }
        H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
        H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    var hex = '';
    for (var w = 0; w < 8; w++) hex += ('0000000' + H[w].toString(16)).slice(-8);
    return hex;
}

function simpleHash(str) {
    return 'h' + sha256(str).substring(0, 32);
}

// 动态派生密钥（基于运行环境，不硬编码在源码中）
var _cachedKey = null;

function getDynamicKey() {
    if (_cachedKey) return _cachedKey;
    var parts = [
        (typeof navigator !== 'undefined' ? navigator.userAgent : 'node'),
        (typeof window !== 'undefined' && window.location ? window.location.origin : 'electron'),
        'lh_flechazo_v1'
    ];
    // 简单哈希：将组合字符串转为固定长度密钥
    var raw = parts.join('|');
    var hash = 0;
    for (var i = 0; i < raw.length; i++) {
        hash = ((hash << 5) - hash) + raw.charCodeAt(i);
        hash |= 0;
    }
    // 用哈希种子生成密钥
    var seed = Math.abs(hash);
    var key = '';
    var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
    for (var j = 0; j < 32; j++) {
        seed = (seed * 16807 + 0) % 2147483647;
        key += chars.charAt(seed % chars.length);
    }
    _cachedKey = key;
    return key;
}

// XOR+Base64 混淆（密钥由运行环境动态派生，不再硬编码）
function obfuscate(str) {
    var key = getDynamicKey();
    var result = '';
    for (var i = 0; i < str.length; i++) {
        result += String.fromCharCode(str.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    }
    return btoa(unescape(encodeURIComponent(result)));
}

function deobfuscate(encoded) {
    try {
        var key = getDynamicKey();
        var str = decodeURIComponent(escape(atob(encoded)));
        var result = '';
        for (var i = 0; i < str.length; i++) {
            result += String.fromCharCode(str.charCodeAt(i) ^ key.charCodeAt(i % key.length));
        }
        return result;
    } catch (e) {
        return '';
    }
}

// 旧版硬编码密钥（仅用于数据迁移）
var OLD_KEY = 'lh_tv_2025_secret_key_xor';

function tryDecryptWithKey(encoded, key) {
    try {
        var str = decodeURIComponent(escape(atob(encoded)));
        var result = '';
        for (var i = 0; i < str.length; i++) {
            result += String.fromCharCode(str.charCodeAt(i) ^ key.charCodeAt(i % key.length));
        }
        return result;
    } catch (e) { return ''; }
}

function getAccounts() {
    try {
        var raw = localStorage.getItem(ACCOUNTS_KEY) || '';
        if (!raw) return {};
        var decrypted = deobfuscate(raw);
        // 迁移：新密钥解不开就用旧密钥
        if (!decrypted) {
            decrypted = tryDecryptWithKey(raw, OLD_KEY);
            if (decrypted) {
                // 迁移成功，用新密钥重新加密
                localStorage.setItem(ACCOUNTS_KEY, obfuscate(decrypted));
                console.log('[Storage] 账号数据已迁移到新加密方案');
            }
        }
        return decrypted ? JSON.parse(decrypted) : {};
    } catch (e) { return {}; }
}

function saveAccounts(accounts) {
    localStorage.setItem(ACCOUNTS_KEY, obfuscate(JSON.stringify(accounts)));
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

/**
 * 获取剧集的上次播放位置（断点续播）
 * @param {string} showName
 * @param {number} episodeNum
 * @returns {number} 上次播放秒数，0表示从头开始
 */
function getPlaybackPosition(showName, episodeNum) {
    var history = getHistory();
    for (var i = 0; i < history.length; i++) {
        if (history[i].showName === showName && history[i].episodeNumber === episodeNum) {
            return history[i].playbackPosition || 0;
        }
    }
    return 0;
}
