// data-source.js - 数据源模块
// 职责：对接 TVmaze API，获取剧集列表、详情、搜索
// API 文档：https://www.tvmaze.com/api

var TV_MAZE_API = 'https://api.tvmaze.com';

/**
 * 获取热门剧集列表（按评分排序）
 * @returns {Promise<Array>} 剧集列表数组
 */
function getShowList() {
    var url = TV_MAZE_API + '/shows?page=0';
    return fetch(url)
        .then(function (response) {
            if (!response.ok) {
                throw new Error('网络请求失败：' + response.status);
            }
            return response.json();
        })
        .then(function (shows) {
            // 按评分从高到低排序，取前 50 条
            shows.sort(function (a, b) {
                return (b.rating.average || 0) - (a.rating.average || 0);
            });
            return shows.slice(0, 50).map(formatShowItem);
        });
}

/**
 * 搜索剧集
 * @param {string} keyword - 搜索关键词
 * @returns {Promise<Array>} 搜索结果列表
 */
function searchShows(keyword) {
    var url = TV_MAZE_API + '/search/shows?q=' + encodeURIComponent(keyword);
    return fetch(url)
        .then(function (response) {
            if (!response.ok) {
                throw new Error('搜索失败：' + response.status);
            }
            return response.json();
        })
        .then(function (results) {
            return results.map(function (item) {
                return formatShowItem(item.show);
            });
        });
}

/**
 * 获取剧集详情（包含分集列表）
 * @param {number} showId - 剧集 ID
 * @returns {Promise<Object>} 剧集详情对象
 */
function getShowDetail(showId) {
    // 同时获取基本信息 + 分集列表
    var showUrl = TV_MAZE_API + '/shows/' + showId;
    var episodesUrl = TV_MAZE_API + '/shows/' + showId + '/episodes';

    return Promise.all([
        fetch(showUrl).then(function (res) { return res.json(); }),
        fetch(episodesUrl).then(function (res) { return res.json(); })
    ]).then(function (results) {
        var show = results[0];
        var episodes = results[1];

        return {
            id: show.id,
            name: show.name,
            image: getImageUrl(show.image),
            summary: show.summary || '暂无简介',
            genres: show.genres || [],
            status: show.status || '未知',
            premieredDate: show.premiered || '',
            rating: show.rating ? show.rating.average : null,
            officialSite: show.officialSite || '',
            episodes: episodes.map(function (ep) {
                return {
                    id: ep.id,
                    season: ep.season,
                    number: ep.number,
                    name: ep.name || '',
                    summary: ep.summary || '',
                    airDate: ep.airdate || ''
                };
            })
        };
    });
}

/**
 * 获取剧集的海报图片 URL
 * @param {Object|null} imageObj - API 返回的 image 对象
 * @returns {string} 图片 URL（没有则返回占位图）
 */
function getImageUrl(imageObj) {
    if (imageObj && imageObj.medium) {
        return imageObj.medium;
    }
    return 'data:image/svg+xml,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="210" height="295" fill="#ddd">' +
        '<rect width="210" height="295"/><text x="105" y="150" text-anchor="middle" fill="#999" font-size="14">暂无海报</text></svg>'
    );
}

/**
 * 将 API 返回的原始剧集数据格式化为统一结构
 * @param {Object} show - API 原始数据
 * @returns {Object} 格式化后的剧集简要信息
 */
function formatShowItem(show) {
    return {
        id: show.id,
        name: show.name,
        image: getImageUrl(show.image),
        summary: show.summary || '',
        genres: show.genres || [],
        rating: show.rating ? show.rating.average : null,
        status: show.status || '未知',
        premieredDate: show.premiered || ''
    };
}
