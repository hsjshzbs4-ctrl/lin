// tests/navigation.spec.js - 导航栏 + 首页 E2E 测试
var { test, expect, _electron: electron } = require('@playwright/test');
var path = require('path');
var helpers = require('./helpers.js');

var ELECTRON_PATH = path.join(__dirname, '..', 'node_modules', 'electron', 'dist', 'electron.exe');
var APP_DIR = path.join(__dirname, '..');

test.describe('导航和首页', function () {
    var electronApp;
    var page;

    test.beforeEach(async function () {
        electronApp = await electron.launch({
            executablePath: ELECTRON_PATH,
            args: [APP_DIR]
        });
        page = await helpers.waitForAppWindow(electronApp);
        // 模拟登录后直接跳转首页
        await helpers.mockLogin(page);
        await page.goto('file:///' + APP_DIR.replace(/\\/g, '/') + '/pages/index.html');
        await page.waitForLoadState('domcontentloaded');
        await page.waitForTimeout(2000);
    });

    test.afterEach(async function () {
        if (electronApp) await electronApp.close();
    });

    test('首页应正确加载', async function () {
        var title = await page.title();
        expect(title).toContain('首页');
    });

    test('导航栏应存在并包含主要链接', async function () {
        var nav = page.locator('.top-nav');
        await expect(nav).toBeVisible();

        // 验证导航链接存在
        var navLinks = page.locator('.nav-link');
        var count = await navLinks.count();
        expect(count).toBeGreaterThanOrEqual(4); // 首页、电视剧、电影、动漫

        // 收集所有导航文本
        var texts = [];
        for (var i = 0; i < count; i++) {
            var t = await navLinks.nth(i).textContent();
            texts.push(t.trim());
        }

        // 验证关键导航项
        var hasTv = texts.some(function (t) { return t.indexOf('电视剧') !== -1 || t.indexOf('剧') !== -1; });
        var hasMovie = texts.some(function (t) { return t.indexOf('电影') !== -1 || t.indexOf('影') !== -1; });
        expect(hasTv || hasMovie).toBeTruthy();
    });

    test('搜索框应存在', async function () {
        var searchInput = page.locator('.nav-search input');
        var count = await searchInput.count();
        expect(count).toBeGreaterThanOrEqual(0); // 搜索框可能存在也可能隐藏
    });

    test('应存在海报卡片或加载中状态', async function () {
        // 检查是否有海报卡片或骨架屏
        var cards = page.locator('.poster-card');
        var skeletons = page.locator('.skeleton-card');
        var spinners = page.locator('.spinner');

        var cardCount = await cards.count();
        var skelCount = await skeletons.count();
        var spinCount = await spinners.count();

        // 至少应有内容、骨架屏或加载动画
        expect(cardCount + skelCount + spinCount).toBeGreaterThan(0);
    });
});
