// playwright.config.js - Playwright E2E 测试配置
// 目标：Electron 桌面应用

const { defineConfig } = require('@playwright/test');
var path = require('path');

var ELECTRON_PATH = path.join(__dirname, 'node_modules', 'electron', 'dist', 'electron.exe');

module.exports = defineConfig({
    testDir: './tests',
    timeout: 60000,
    expect: { timeout: 10000 },
    retries: 1,
    workers: 1, // Electron 不支持并行
    reporter: [
        ['list'],
        ['json', { outputFile: 'test-results.json' }]
    ],
    use: {
        headless: true,
        viewport: { width: 1280, height: 800 },
        actionTimeout: 15000,
        trace: 'on-first-retry',
        screenshot: 'only-on-failure'
    },
    projects: [
        {
            name: 'electron',
            use: {
                // Electron 启动参数
                launchOptions: {
                    executablePath: ELECTRON_PATH,
                    args: [path.join(__dirname, '.')]
                }
            }
        }
    ]
});
