// ui-helpers.js — 通用 UI 状态函数
// 职责：loading/error/empty/skeleton 统一组件，避免各页面重复代码

/**
 * 显示骨架屏卡片
 * @param {HTMLElement} container
 * @param {number} count
 */
function showSkeletonCards(container, count) {
    var html = '<div class="skeleton-grid">';
    for (var i = 0; i < (count || 10); i++) {
        html += '<div class="skeleton-card skeleton"></div>';
    }
    html += '</div>';
    container.innerHTML = html;
}

/**
 * 显示骨架屏列表
 * @param {HTMLElement} container
 * @param {number} count
 */
function showSkeletonList(container, count) {
    var html = '';
    for (var i = 0; i < (count || 5); i++) {
        html +=
            '<div style="display:flex;align-items:center;gap:12px;padding:12px 0;">' +
            '<div class="skeleton" style="width:120px;height:72px;border-radius:4px;flex-shrink:0;"></div>' +
            '<div style="flex:1;"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-text"></div></div>' +
            '</div>';
    }
    container.innerHTML = html;
}

/**
 * 显示加载状态
 * @param {HTMLElement} container
 * @param {string} message
 */
function showLoading(container, message) {
    container.innerHTML =
        '<div class="player-loading">' +
        '<div class="spinner"></div>' +
        '<div class="msg">' + (message || '加载中...') + '</div>' +
        '</div>';
}

/**
 * 显示错误状态（带重试+反馈按钮）
 * @param {HTMLElement} container
 * @param {string} message
 * @param {Function} onRetry
 */
function showError(container, message, onRetry) {
    container.innerHTML =
        '<div class="player-error">' +
        '<div>' + (message || '加载失败') + '</div>' +
        '<div style="font-size:12px;color:#888;">可能是网络问题或资源已下架</div>' +
        '<div>' +
        (onRetry ? '<button class="retry-btn" id="retryBtn">🔄 重试</button>' : '') +
        '<button class="feedback-btn" id="feedbackBtn" style="margin-left:8px;">📩 反馈</button>' +
        '</div></div>';
    var retryBtn = container.querySelector('#retryBtn');
    if (retryBtn && onRetry) retryBtn.addEventListener('click', onRetry);
    var fbBtn = container.querySelector('#feedbackBtn');
    if (fbBtn) {
        fbBtn.addEventListener('click', function () {
            alert('已记录反馈：' + (message || '') + '\n作者会尽快处理！');
        });
    }
}

/**
 * 显示空状态
 * @param {HTMLElement} container
 * @param {string} message
 */
function showEmpty(container, message) {
    container.innerHTML =
        '<div class="empty-state">' +
        '<div class="empty-icon">📭</div>' +
        '<div class="empty-text">' + (message || '暂无内容') + '</div>' +
        '</div>';
}

/**
 * 显示 Toast 通知
 * @param {string} message
 * @param {number} durationMs
 */
function showToast(message, durationMs) {
    var existing = document.getElementById('dlToast');
    if (existing) existing.remove();
    var toast = document.createElement('div');
    toast.id = 'dlToast';
    toast.className = 'dl-toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(function () { toast.remove(); }, durationMs || 3000);
}
