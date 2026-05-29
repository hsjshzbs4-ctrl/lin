// data-source.js - 数据源模块
// 职责：合并 TVmaze API（海外剧）+ 本地数据库（国产剧），统一对外接口

var TV_MAZE_API = 'https://api.tvmaze.com';

/**
 * 判断 ID 是否为国产剧（负数 ID）
 * @param {number} id
 * @returns {boolean}
 */
function isChineseShowId(id) {
    return id < 0;
}

/**
 * 获取热门剧集列表（国产剧 + 海外剧合并，国产剧在前）
 * @returns {Promise<Array>} 剧集列表数组
 */
function getShowList() {
    // 先加入国产剧
    var chineseList = getChineseShowList();

    // 尝试获取海外剧
    var url = TV_MAZE_API + '/shows?page=0';
    return fetch(url)
        .then(function (response) {
            if (!response.ok) {
                // 海外 API 挂了也不影响国产剧展示
                return [];
            }
            return response.json();
        })
        .then(function (shows) {
            shows.sort(function (a, b) {
                return (b.rating.average || 0) - (a.rating.average || 0);
            });
            var overseas = shows.slice(0, 30).map(formatShowItem);
            // 国产剧在前，海外剧在后
            return chineseList.concat(overseas);
        })
        .catch(function () {
            // 网络故障时，至少返回国产剧
            return chineseList;
        });
}

/**
 * 搜索剧集（同时搜索国产剧和海外剧）
 * @param {string} keyword - 搜索关键词
 * @returns {Promise<Array>} 搜索结果列表
 */
function searchShows(keyword) {
    // 先搜索国产剧
    var chineseResults = searchChineseShows(keyword);

    // 同时搜索海外剧
    var url = TV_MAZE_API + '/search/shows?q=' + encodeURIComponent(keyword);
    return fetch(url)
        .then(function (response) {
            if (!response.ok) {
                return chineseResults;
            }
            return response.json();
        })
        .then(function (results) {
            var overseas = results.map(function (item) {
                return formatShowItem(item.show);
            });
            // 国产匹配在前
            return chineseResults.concat(overseas);
        })
        .catch(function () {
            return chineseResults;
        });
}

/**
 * 获取剧集详情（包含分集列表）
 * @param {number} showId - 剧集 ID（负数为国产剧）
 * @returns {Promise<Object>} 剧集详情对象
 */
function getShowDetail(showId) {
    // 国产剧走本地数据库
    if (isChineseShowId(showId)) {
        return getChineseShowDetail(showId);
    }

    // 海外剧走 TVmaze API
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
            source: 'overseas',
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
 * 将 TVmaze API 返回的原始剧集数据格式化为统一结构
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
        premieredDate: show.premiered || '',
        source: 'overseas'
    };
}
