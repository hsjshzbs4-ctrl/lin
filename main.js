// main.js - Electron 主进程
// 职责：创建应用窗口、加载首页

const { app, BrowserWindow } = require('electron');
const path = require('path');

let mainWindow = null;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 900,
        minHeight: 600,
        title: '看剧助手',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            webviewTag: true
        }
    });

    // 加载首页
    mainWindow.loadFile(path.join(__dirname, 'pages', 'index.html'));

    mainWindow.on('closed', function () {
        mainWindow = null;
    });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', function () {
    app.quit();
});

app.on('activate', function () {
    if (mainWindow === null) {
        createWindow();
    }
});
