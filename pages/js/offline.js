// offline.js - 离线模式支持
// 职责：检测网络状态、显示离线提示、允许浏览已下载内容

var OfflineMode = {
    isOnline: navigator.onLine,

    init: function () {
        var self = this;
        window.addEventListener('online', function () {
            self.isOnline = true;
            self.hideBanner();
            console.log('[离线模式] 网络已恢复');
        });
        window.addEventListener('offline', function () {
            self.isOnline = false;
            self.showBanner();
            console.log('[离线模式] 网络已断开');
        });
        if (!this.isOnline) {
            this.showBanner();
        }
    },

    showBanner: function () {
        var existing = document.getElementById('offlineBanner');
        if (existing) return;
        var banner = document.createElement('div');
        banner.id = 'offlineBanner';
        banner.className = 'offline-banner';
        banner.textContent = '📡 离线模式 — 仅可播放已下载内容';
        document.body.insertBefore(banner, document.body.firstChild);
    },

    hideBanner: function () {
        var banner = document.getElementById('offlineBanner');
        if (banner) banner.remove();
    }
};
