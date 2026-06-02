// tests/helpers.js - E2E 测试辅助函数

var path = require('path');

/**
 * 启动 Electron 应用并返回第一个窗口的 Page 对象
 * @param {Object} electronApp - electron.launch() 的返回值
 * @returns {Promise<Page>}
 */
async function waitForAppWindow(electronApp) {
    var page = await electronApp.firstWindow();
    // 等待页面加载完成
    await page.waitForLoadState('domcontentloaded');
    return page;
}

/**
 * 等待指定文本出现在页面上
 */
async function waitForText(page, text, timeout) {
    await page.waitForFunction(
        function (t) { return document.body.innerText.indexOf(t) !== -1; },
        text,
        { timeout: timeout || 10000 }
    );
}

/**
 * 导航到指定页面（通过点击导航链接）
 */
async function navigateTo(page, pageName) {
    var navLinks = page.locator('.nav-link');
    var count = await navLinks.count();
    for (var i = 0; i < count; i++) {
        var text = await navLinks.nth(i).textContent();
        if (text && text.trim() === pageName) {
            await navLinks.nth(i).click();
            await page.waitForTimeout(1000);
            return true;
        }
    }
    return false;
}

/**
 * 登录（跳过登录页面，直接设置 localStorage 模拟已登录状态）
 */
async function mockLogin(page) {
    await page.evaluate(function () {
        localStorage.setItem('tv_app_current_user', 'test_user');
        var accounts = {};
        accounts['test_user'] = { password: 'test', createdAt: Date.now(), lastLogin: Date.now() };
        // 使用动态密钥加密
        var raw = JSON.stringify(accounts);
        var key = 'test_key_for_e2e';
        var result = '';
        for (var i = 0; i < raw.length; i++) {
            result += String.fromCharCode(raw.charCodeAt(i) ^ key.charCodeAt(i % key.length));
        }
        localStorage.setItem('tv_app_accounts', btoa(unescape(encodeURIComponent(result))));
    });
}

module.exports = {
    waitForAppWindow: waitForAppWindow,
    waitForText: waitForText,
    navigateTo: navigateTo,
    mockLogin: mockLogin
};
