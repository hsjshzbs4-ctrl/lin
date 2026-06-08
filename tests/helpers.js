// tests/helpers.js - E2E 测试辅助函数

var path = require('path');

/**
 * 启动 Electron 应用并返回第一个窗口的 Page 对象
 * @param {Object} electronApp - electron.launch() 的返回值
 * @returns {Promise<Page>}
 */
async function waitForAppWindow(electronApp) {
    var page = await electronApp.firstWindow();
    // Electron firstWindow() 返回时 DOM 可能已加载完，domcontentloaded 事件已触发
    // 用 waitForTimeout 确保页面完全就绪（避免 "Target closed" 错误）
    await page.waitForTimeout(2000);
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

module.exports = {
    waitForAppWindow: waitForAppWindow,
    waitForText: waitForText,
    navigateTo: navigateTo
};
