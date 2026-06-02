// tests/search-play.spec.js - 搜索 + 播放页 E2E 测试
var { test, expect, _electron: electron } = require('@playwright/test');
var path = require('path');
var helpers = require('./helpers.js');

var ELECTRON_PATH = path.join(__dirname, '..', 'node_modules', 'electron', 'dist', 'electron.exe');
var APP_DIR = path.join(__dirname, '..');

test.describe('搜索和播放', function () {
    var electronApp;
    var page;

    test.beforeEach(async function () {
        electronApp = await electron.launch({
            executablePath: ELECTRON_PATH,
            args: [APP_DIR]
        });
        page = await helpers.waitForAppWindow(electronApp);
        await helpers.mockLogin(page);
    });

    test.afterEach(async function () {
        if (electronApp) await electronApp.close();
    });

    test('搜索页应正确加载', async function () {
        await page.goto('file:///' + APP_DIR.replace(/\\/g, '/') + '/pages/search.html');
        await page.waitForLoadState('domcontentloaded');
        await page.waitForTimeout(1500);

        var title = await page.title();
        expect(title).toContain('搜索');
    });

    test('搜索页应有搜索框', async function () {
        await page.goto('file:///' + APP_DIR.replace(/\\/g, '/') + '/pages/search.html');
        await page.waitForLoadState('domcontentloaded');
        await page.waitForTimeout(1500);

        // 搜索框可能在不同位置
        var searchBoxes = page.locator('input[type="text"], input:not([type])');
        var count = await searchBoxes.count();
        expect(count).toBeGreaterThanOrEqual(1);
    });

    test('播放页应能加载', async function () {
        // 用本地文件参数打开播放页
        await page.goto('file:///' + APP_DIR.replace(/\\/g, '/') + '/pages/play.html');
        await page.waitForLoadState('domcontentloaded');
        await page.waitForTimeout(2000);

        var title = await page.title();
        expect(title).toContain('播放');
    });

    test('播放页应显示空状态提示', async function () {
        await page.goto('file:///' + APP_DIR.replace(/\\/g, '/') + '/pages/play.html');
        await page.waitForLoadState('domcontentloaded');
        await page.waitForTimeout(2000);

        var bodyText = await page.evaluate(function () {
            return document.body.innerText;
        });
        // 没有参数时显示"未指定剧集"
        expect(bodyText).toContain('未指定');
    });

    test('设置页应正确加载', async function () {
        await page.goto('file:///' + APP_DIR.replace(/\\/g, '/') + '/pages/settings.html');
        await page.waitForLoadState('domcontentloaded');
        await page.waitForTimeout(1500);

        var title = await page.title();
        expect(title).toContain('设置');
    });

    test('我的页面应正确加载', async function () {
        await page.goto('file:///' + APP_DIR.replace(/\\/g, '/') + '/pages/user.html');
        await page.waitForLoadState('domcontentloaded');
        await page.waitForTimeout(1500);

        var title = await page.title();
        expect(title).toContain('我的');
    });
});
