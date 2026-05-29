// storage.js - 本地存储模块
// 职责：管理收藏夹和观看历史，使用 localStorage 持久化

var FAVORITES_KEY = 'tv_app_favorites';
var HISTORY_KEY = 'tv_app_history';
var MAX_HISTORY = 200;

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
