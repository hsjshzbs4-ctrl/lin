// settings.js - 设置页面
(function () {
    'use strict';
    function init() {
        initNav();
        var main = document.getElementById('mainContent');
        if (!main) return;

        main.innerHTML =
            '<h1 class="page-title">⚙️ 设置</h1>' +
            '<div style="display:flex;flex-direction:column;gap:24px;">' +

            // 下载设置
            '<div style="background:var(--bg-card);border-radius:8px;padding:20px;">' +
            '<h3 style="color:#fff;margin-bottom:12px;">📥 下载设置</h3>' +
            '<div style="font-size:13px;color:#888;margin-bottom:8px;">下载目录: E:\\vsd2026\\11\\downloads</div>' +
            '<button id="openDownloadDir" style="padding:6px 16px;background:var(--accent);color:#fff;border:none;border-radius:4px;cursor:pointer;">打开下载目录</button>' +
            '</div>' +

            // 数据管理
            '<div style="background:var(--bg-card);border-radius:8px;padding:20px;">' +
            '<h3 style="color:#fff;margin-bottom:12px;">💾 数据管理</h3>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button id="exportBtn" style="padding:6px 16px;background:#4caf50;color:#fff;border:none;border-radius:4px;cursor:pointer;">导出收藏+历史</button>' +
            '<button id="importBtn" style="padding:6px 16px;background:#2196f3;color:#fff;border:none;border-radius:4px;cursor:pointer;">导入数据</button>' +
            '<button id="clearCache" style="padding:6px 16px;background:#f44336;color:#fff;border:none;border-radius:4px;cursor:pointer;">清除搜索缓存</button>' +
            '</div>' +
            '<input type="file" id="importFile" style="display:none;" accept=".json">' +
            '<div id="dataMsg" style="font-size:12px;color:#4caf50;margin-top:8px;display:none;"></div>' +
            '</div>' +

            // 播放设置
            '<div style="background:var(--bg-card);border-radius:8px;padding:20px;">' +
            '<h3 style="color:#fff;margin-bottom:12px;">🎬 播放设置</h3>' +
            '<label style="display:flex;align-items:center;gap:8px;color:#ccc;font-size:13px;cursor:pointer;">' +
            '<input type="checkbox" id="autoplayNext" checked> 自动播放下一集</label>' +
            '<label style="display:flex;align-items:center;gap:8px;color:#ccc;font-size:13px;margin-top:8px;cursor:pointer;">' +
            '<input type="checkbox" id="skipIntro"> 跳过片头（实验性）</label>' +
            '</div>' +

            // 关于
            '<div style="background:var(--bg-card);border-radius:8px;padding:20px;">' +
            '<h3 style="color:#fff;margin-bottom:12px;">ℹ️ 关于</h3>' +
            '<div style="font-size:13px;color:#888;line-height:1.8;">' +
            '<div>LH 影视 v1.0.0 Beta</div>' +
            '<div>数据来源: AppleCMS资源站 + 樱花动漫 + PopcornHive</div>' +
            '<div>技术栈: Electron + HLS.js</div>' +
            '<div>更新日志: 2026-05-30 初始版本</div>' +
            '</div></div>' +
            '</div>';

        // 绑定事件
        document.getElementById('openDownloadDir').addEventListener('click', function () {
            window.app.openDownloadDir();
        });
        document.getElementById('exportBtn').addEventListener('click', function () {
            var data = { favorites: getFavorites(), history: getHistory(), exportedAt: new Date().toISOString() };
            var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'lh-backup.json'; a.click();
            showMsg('✅ 数据已导出');
        });
        document.getElementById('importBtn').addEventListener('click', function () {
            document.getElementById('importFile').click();
        });
        document.getElementById('importFile').addEventListener('change', function (e) {
            var file = e.target.files[0];
            if (!file) return;
            var reader = new FileReader();
            reader.onload = function (ev) {
                try {
                    var data = JSON.parse(ev.target.result);
                    if (data.favorites) localStorage.setItem('tv_app_favorites', JSON.stringify(data.favorites));
                    if (data.history) localStorage.setItem('tv_app_history', JSON.stringify(data.history));
                    showMsg('✅ 数据已导入，共' + (data.favorites || []).length + '收藏，' + (data.history || []).length + '历史');
                } catch (ex) { showMsg('❌ 文件格式错误'); }
            };
            reader.readAsText(file);
        });
        document.getElementById('clearCache').addEventListener('click', function () {
            if (confirm('确定清除搜索缓存？')) { window.app.clearSearchCache(); showMsg('✅ 缓存已清除'); }
        });
        // 保存播放设置
        var autoNext = localStorage.getItem('lh_autoplay_next') !== 'false';
        document.getElementById('autoplayNext').checked = autoNext;
        document.getElementById('autoplayNext').addEventListener('change', function () {
            localStorage.setItem('lh_autoplay_next', this.checked);
        });

    }

    function showMsg(msg) {
        var el = document.getElementById('dataMsg');
        el.textContent = msg; el.style.display = '';
        setTimeout(function () { el.style.display = 'none'; }, 3000);
    }

    init();
})();
