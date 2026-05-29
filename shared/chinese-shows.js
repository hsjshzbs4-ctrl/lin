// chinese-shows.js - 国产电视剧本地数据库
// 职责：提供热门国产剧的元数据和分集信息
// 使用负数 ID 区分于 TVmaze 的正数 ID

/**
 * 国产剧数据库
 * 每部剧包含：id(负数), name, image, summary, genres, rating, status, episodes
 */
var CHINESE_SHOWS = [
    {
        id: -1,
        name: '庆余年 第一季',
        image: 'https://img3.doubanio.com/view/photo/s_ratio_poster/public/p2572817712.jpg',
        summary: '范闲，一个患有重症肌无力的现代青年，穿越到古代庆国，凭借现代知识和过人智慧，在朝堂与江湖之间周旋，揭开身世之谜。',
        genres: ['古装', '权谋', '奇幻'],
        rating: 7.9,
        status: '已完结',
        premieredDate: '2019-11-26',
        totalEpisodes: 46
    },
    {
        id: -2,
        name: '狂飙',
        image: 'https://img1.doubanio.com/view/photo/s_ratio_poster/public/p2886451500.jpg',
        summary: '京海市一线刑警安欣与鱼贩高启强，从相识到对立，横跨二十年的正邪较量，展现扫黑除恶的艰难历程。',
        genres: ['刑侦', '犯罪', '剧情'],
        rating: 8.5,
        status: '已完结',
        premieredDate: '2023-01-14',
        totalEpisodes: 39
    },
    {
        id: -3,
        name: '三体',
        image: 'https://img9.doubanio.com/view/photo/s_ratio_poster/public/p2885134236.jpg',
        summary: '纳米科学家汪淼被警官史强带入一个神秘组织，发现了地球基础科学被锁死的真相，以及来自三体文明的威胁。',
        genres: ['科幻', '悬疑', '剧情'],
        rating: 8.0,
        status: '已完结',
        premieredDate: '2023-01-15',
        totalEpisodes: 30
    },
    {
        id: -4,
        name: '漫长的季节',
        image: 'https://img9.doubanio.com/view/photo/s_ratio_poster/public/p2891538196.jpg',
        summary: '出租车司机王响和妹夫龚彪在追查套牌车事件时，意外发现了18年前碎尸案的线索，三人组开始了一段跨越时空的追凶旅程。',
        genres: ['悬疑', '犯罪', '剧情'],
        rating: 9.4,
        status: '已完结',
        premieredDate: '2023-04-22',
        totalEpisodes: 12
    },
    {
        id: -5,
        name: '琅琊榜',
        image: 'https://img3.doubanio.com/view/photo/s_ratio_poster/public/p2263405862.jpg',
        summary: '麒麟才子梅长苏以病弱之躯回归金陵，搅动朝堂风云，辅佐靖王夺嫡，为赤焰军七万忠魂洗雪冤屈。',
        genres: ['古装', '权谋', '剧情'],
        rating: 9.4,
        status: '已完结',
        premieredDate: '2015-09-19',
        totalEpisodes: 54
    },
    {
        id: -6,
        name: '甄嬛传',
        image: 'https://img1.doubanio.com/view/photo/s_ratio_poster/public/p2239145669.jpg',
        summary: '少女甄嬛入宫为妃，从天真烂漫到深谙权术，在后宫争斗中一步步成长为太后的传奇故事。',
        genres: ['古装', '宫斗', '剧情'],
        rating: 9.3,
        status: '已完结',
        premieredDate: '2011-11-17',
        totalEpisodes: 76
    },
    {
        id: -7,
        name: '隐秘的角落',
        image: 'https://img9.doubanio.com/view/photo/s_ratio_poster/public/p2606889345.jpg',
        summary: '三个孩子在景区游玩时无意间拍摄到了一起谋杀案，从此他们的命运与凶手纠缠在一起，平静的小城暗流涌动。',
        genres: ['悬疑', '犯罪', '剧情'],
        rating: 8.8,
        status: '已完结',
        premieredDate: '2020-06-16',
        totalEpisodes: 12
    },
    {
        id: -8,
        name: '沉默的真相',
        image: 'https://img2.doubanio.com/view/photo/s_ratio_poster/public/p2619393651.jpg',
        summary: '一起看似简单的自杀案背后，隐藏着一个惊天秘密。检察官江阳用十年时间，以生命为代价追寻真相。',
        genres: ['悬疑', '犯罪', '剧情'],
        rating: 9.1,
        status: '已完结',
        premieredDate: '2020-09-16',
        totalEpisodes: 12
    },
    {
        id: -9,
        name: '白夜追凶',
        image: 'https://img3.doubanio.com/view/photo/s_ratio_poster/public/p2497403982.jpg',
        summary: '前刑侦队长关宏峰为帮弟弟关宏宇洗脱灭门案嫌疑，两人共用一个身份，白天黑夜交替出现在警队追查真相。',
        genres: ['悬疑', '犯罪', '剧情'],
        rating: 9.0,
        status: '已完结',
        premieredDate: '2017-08-30',
        totalEpisodes: 32
    },
    {
        id: -10,
        name: '大明王朝1566',
        image: 'https://img2.doubanio.com/view/photo/s_ratio_poster/public/p2635408251.jpg',
        summary: '嘉靖年间，海瑞与严嵩的斗争，以及大明王朝由盛转衰的历史画卷。被誉为中国历史剧的巅峰之作。',
        genres: ['历史', '权谋', '剧情'],
        rating: 9.7,
        status: '已完结',
        premieredDate: '2007-01-08',
        totalEpisodes: 46
    },
    {
        id: -11,
        name: '山海情',
        image: 'https://img2.doubanio.com/view/photo/s_ratio_poster/public/p2628995781.jpg',
        summary: '上世纪九十年代，宁夏西海固地区的贫困群众在政府号召下移民搬迁，在福建对口帮扶下，把干沙滩变成金沙滩的故事。',
        genres: ['农村', '剧情', '励志'],
        rating: 9.2,
        status: '已完结',
        premieredDate: '2021-01-12',
        totalEpisodes: 23
    },
    {
        id: -12,
        name: '觉醒年代',
        image: 'https://img3.doubanio.com/view/photo/s_ratio_poster/public/p2630819342.jpg',
        summary: '从1915年《青年杂志》问世到1921年中国共产党成立，展现新文化运动、五四运动到建党的壮阔历史画卷。',
        genres: ['历史', '剧情', '革命'],
        rating: 9.2,
        status: '已完结',
        premieredDate: '2021-02-01',
        totalEpisodes: 43
    },
    {
        id: -13,
        name: '武林外传',
        image: 'https://img1.doubanio.com/view/photo/s_ratio_poster/public/p2310342938.jpg',
        summary: '同福客栈里一群性格迥异的人——佟湘玉、白展堂、郭芙蓉、吕秀才等发生的爆笑日常，中国情景喜剧的巅峰。',
        genres: ['喜剧', '古装', '武侠'],
        rating: 9.4,
        status: '已完结',
        premieredDate: '2006-01-02',
        totalEpisodes: 80
    },
    {
        id: -14,
        name: '亮剑',
        image: 'https://img1.doubanio.com/view/photo/s_ratio_poster/public/p2638595649.jpg',
        summary: '李云龙率领独立团在抗日战争和解放战争中浴血奋战，以"狭路相逢勇者胜"的亮剑精神书写军人的铁血传奇。',
        genres: ['战争', '历史', '剧情'],
        rating: 9.4,
        status: '已完结',
        premieredDate: '2005-09-12',
        totalEpisodes: 30
    },
    {
        id: -15,
        name: '士兵突击',
        image: 'https://img9.doubanio.com/view/photo/s_ratio_poster/public/p2628742154.jpg',
        summary: '农村娃许三多从笨拙的新兵成长为出色特种兵的故事。"不抛弃，不放弃"的精神感动了无数观众。',
        genres: ['军旅', '剧情', '励志'],
        rating: 9.4,
        status: '已完结',
        premieredDate: '2006-12-24',
        totalEpisodes: 30
    },
    {
        id: -16,
        name: '大江大河',
        image: 'https://img9.doubanio.com/view/photo/s_ratio_poster/public/p2541769596.jpg',
        summary: '改革开放浪潮中，宋运辉、雷东宝、杨巡三个不同出身的年轻人，在时代洪流中各自奋斗、改变命运的故事。',
        genres: ['时代', '剧情', '励志'],
        rating: 8.8,
        status: '已完结',
        premieredDate: '2018-12-10',
        totalEpisodes: 47
    },
    {
        id: -17,
        name: '都挺好',
        image: 'https://img3.doubanio.com/view/photo/s_ratio_poster/public/p2548262192.jpg',
        summary: '苏家三兄妹在母亲去世后，面对父亲苏大强的赡养问题，以及各自家庭矛盾的故事，直面中国式家庭的现实问题。',
        genres: ['家庭', '剧情', '都市'],
        rating: 7.8,
        status: '已完结',
        premieredDate: '2019-03-01',
        totalEpisodes: 46
    },
    {
        id: -18,
        name: '人民的名义',
        image: 'https://img3.doubanio.com/view/photo/s_ratio_poster/public/p2444099652.jpg',
        summary: '最高人民检察院反贪总局侦查处长侯亮平，调查京州市副市长丁义珍涉嫌受贿案，揭开一场惊心动魄的反腐大戏。',
        genres: ['反腐', '剧情', '政治'],
        rating: 8.3,
        status: '已完结',
        premieredDate: '2017-03-28',
        totalEpisodes: 52
    },
    {
        id: -19,
        name: '开端',
        image: 'https://img2.doubanio.com/view/photo/s_ratio_poster/public/p2867638401.jpg',
        summary: '大学生李诗情和游戏架构师肖鹤云在公交车上遭遇爆炸后，陷入时间循环，不断回到爆炸前，努力阻止悲剧、找出真相。',
        genres: ['悬疑', '科幻', '剧情'],
        rating: 7.9,
        status: '已完结',
        premieredDate: '2022-01-11',
        totalEpisodes: 15
    },
    {
        id: -20,
        name: '繁花',
        image: 'https://img9.doubanio.com/view/photo/s_ratio_poster/public/p2897089156.jpg',
        summary: '九十年代的上海，阿宝在改革开放的浪潮中从平凡青年成长为商界翘楚，在股市和黄河路的商战中书写传奇。',
        genres: ['都市', '商战', '剧情'],
        rating: 8.5,
        status: '已完结',
        premieredDate: '2023-12-27',
        totalEpisodes: 30
    },
    {
        id: -21,
        name: '知否知否应是绿肥红瘦',
        image: 'https://img3.doubanio.com/view/photo/s_ratio_poster/public/p2542046092.jpg',
        summary: '盛家庶女明兰在封建大家族中韬光养晦，凭借聪慧和坚韧，一步步掌握自己命运，最终收获爱情与尊重。',
        genres: ['古装', '宅斗', '爱情'],
        rating: 7.9,
        status: '已完结',
        premieredDate: '2018-12-25',
        totalEpisodes: 78
    },
    {
        id: -22,
        name: '陈情令',
        image: 'https://img2.doubanio.com/view/photo/s_ratio_poster/public/p2559580781.jpg',
        summary: '魏无羡和蓝忘机在修仙世界中的冒险故事，十六年前的秘密和今日的危机交织，两人携手揭开真相守护苍生。',
        genres: ['古装', '仙侠', '奇幻'],
        rating: 7.8,
        status: '已完结',
        premieredDate: '2019-06-27',
        totalEpisodes: 50
    },
    {
        id: -23,
        name: '长安十二时辰',
        image: 'https://img2.doubanio.com/view/photo/s_ratio_poster/public/p2552405651.jpg',
        summary: '天宝三年上元节前夕，长安城陷入危机。死囚张小敬被临时释放，与少年李必联手，在十二时辰内拯救长安。',
        genres: ['古装', '悬疑', '动作'],
        rating: 8.2,
        status: '已完结',
        premieredDate: '2019-06-27',
        totalEpisodes: 48
    },
    {
        id: -24,
        name: '乔家的儿女',
        image: 'https://img9.doubanio.com/view/photo/s_ratio_poster/public/p2673183546.jpg',
        summary: '南京乔家五个孩子在母亲去世、父亲不靠谱的情况下，相互扶持长大的故事，横跨三十年展现中国家庭变迁。',
        genres: ['家庭', '剧情', '年代'],
        rating: 7.8,
        status: '已完结',
        premieredDate: '2021-08-17',
        totalEpisodes: 36
    },
    {
        id: -25,
        name: '人世间',
        image: 'https://img2.doubanio.com/view/photo/s_ratio_poster/public/p2864907421.jpg',
        summary: '周家三兄妹在五十年的时代变迁中经历的人生起伏，展现了中国普通家庭在历史大潮中的命运与情感。',
        genres: ['年代', '家庭', '剧情'],
        rating: 8.1,
        status: '已完结',
        premieredDate: '2022-01-28',
        totalEpisodes: 58
    },
    {
        id: -26,
        name: '苍兰诀',
        image: 'https://img2.doubanio.com/view/photo/s_ratio_poster/public/p2877954711.jpg',
        summary: '天界低阶仙女小兰花意外复活了被困昊天塔的魔尊东方青苍，两人因同心咒命运相连，在仙魔纷争中相知相爱。',
        genres: ['仙侠', '爱情', '奇幻'],
        rating: 7.7,
        status: '已完结',
        premieredDate: '2022-08-07',
        totalEpisodes: 36
    },
    {
        id: -27,
        name: '步步惊心',
        image: 'https://img1.doubanio.com/view/photo/s_ratio_poster/public/p2238140557.jpg',
        summary: '现代白领张晓因车祸穿越到清朝康熙年间，成为马尔泰·若曦，在九龙夺嫡的历史洪流中挣扎求生，爱恨交织。',
        genres: ['古装', '穿越', '爱情'],
        rating: 8.3,
        status: '已完结',
        premieredDate: '2011-09-10',
        totalEpisodes: 35
    },
    {
        id: -28,
        name: '父母爱情',
        image: 'https://img1.doubanio.com/view/photo/s_ratio_poster/public/p2178081047.jpg',
        summary: '海军军官江德福和资本家小姐安杰，从五十年代相识相爱，携手走过半个世纪的风雨人生，平凡而温暖的爱情故事。',
        genres: ['家庭', '爱情', '年代'],
        rating: 9.5,
        status: '已完结',
        premieredDate: '2014-02-02',
        totalEpisodes: 44
    },
    {
        id: -29,
        name: '仙剑奇侠传一',
        image: 'https://img1.doubanio.com/view/photo/s_ratio_poster/public/p2230508728.jpg',
        summary: '客栈小伙计李逍遥偶遇女娲后人赵灵儿，为护送灵儿回南诏国，一路结识林月如、阿奴等人，谱写一段凄美的仙侠传奇。',
        genres: ['古装', '仙侠', '爱情'],
        rating: 9.0,
        status: '已完结',
        premieredDate: '2005-01-24',
        totalEpisodes: 34
    },
    {
        id: -30,
        name: '莲花楼',
        image: 'https://img9.doubanio.com/view/photo/s_ratio_poster/public/p2895326146.jpg',
        summary: '曾经的武林第一人李相夷化名李莲花，以游医身份行走江湖，与方多病、笛飞声结伴破案，揭开十年前的一场惊天秘密。',
        genres: ['古装', '武侠', '悬疑'],
        rating: 8.3,
        status: '已完结',
        premieredDate: '2023-07-23',
        totalEpisodes: 40
    }
];

/**
 * 根据国产剧 ID 查找剧集
 * @param {number} showId - 负数 ID
 * @returns {Object|null}
 */
function findChineseShow(showId) {
    for (var i = 0; i < CHINESE_SHOWS.length; i++) {
        if (CHINESE_SHOWS[i].id === showId) {
            return CHINESE_SHOWS[i];
        }
    }
    return null;
}

/**
 * 生成国产剧的分集列表
 * @param {Object} show - 国产剧数据
 * @returns {Array} 分集数组
 */
function buildChineseEpisodes(show) {
    var episodes = [];
    for (var i = 1; i <= show.totalEpisodes; i++) {
        episodes.push({
            id: show.id * 10000 + i,
            season: 1,
            number: i,
            name: '第 ' + i + ' 集',
            summary: show.name + ' 第 ' + i + ' 集',
            airDate: ''
        });
    }
    return episodes;
}

/**
 * 将国产剧数据格式化为统一结构
 * @param {Object} show - 国产剧原始数据
 * @returns {Object} 格式化后的剧集简要信息
 */
function formatChineseShowItem(show) {
    return {
        id: show.id,
        name: show.name,
        image: show.image || '',
        summary: show.summary || '',
        genres: show.genres || [],
        rating: show.rating || null,
        status: show.status || '未知',
        premieredDate: show.premieredDate || '',
        source: 'chinese'
    };
}

/**
 * 获取所有国产剧列表
 * @returns {Array}
 */
function getChineseShowList() {
    return CHINESE_SHOWS.map(formatChineseShowItem);
}

/**
 * 在国产剧中搜索
 * @param {string} keyword - 搜索关键词
 * @returns {Array} 匹配的剧集列表
 */
function searchChineseShows(keyword) {
    var lowerKeyword = keyword.toLowerCase();
    var results = [];
    for (var i = 0; i < CHINESE_SHOWS.length; i++) {
        var show = CHINESE_SHOWS[i];
        var nameMatch = show.name.toLowerCase().indexOf(lowerKeyword) !== -1;
        var summaryMatch = show.summary.toLowerCase().indexOf(lowerKeyword) !== -1;
        var genreMatch = false;
        for (var g = 0; g < show.genres.length; g++) {
            if (show.genres[g].toLowerCase().indexOf(lowerKeyword) !== -1) {
                genreMatch = true;
                break;
            }
        }
        if (nameMatch || summaryMatch || genreMatch) {
            results.push(formatChineseShowItem(show));
        }
    }
    return results;
}

/**
 * 获取国产剧详情（含分集列表）
 * @param {number} showId - 负数 ID
 * @returns {Promise<Object>}
 */
function getChineseShowDetail(showId) {
    return new Promise(function (resolve, reject) {
        var show = findChineseShow(showId);
        if (!show) {
            reject(new Error('未找到该剧集'));
            return;
        }
        resolve({
            id: show.id,
            name: show.name,
            image: show.image || '',
            summary: show.summary || '暂无简介',
            genres: show.genres || [],
            status: show.status || '未知',
            premieredDate: show.premieredDate || '',
            rating: show.rating || null,
            officialSite: '',
            episodes: buildChineseEpisodes(show),
            source: 'chinese'
        });
    });
}
