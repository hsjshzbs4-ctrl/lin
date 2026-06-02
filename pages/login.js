// login.js - 登录/注册
(function () {
    'use strict';
    var mode = 'login';

    function validatePassword(pass) {
        if (!pass || pass.length < 6) return '密码至少6个字符';
        if (pass.length > 64) return '密码最多64个字符';
        return null;
    }

    // 违规词列表
    var BAD_WORDS = ['admin', 'root', '管理员', '超级管理员', '系统', '测试', 'test', 'fuck', 'shit', '操', '傻逼', 'sb', '你妈', '日你', '草泥马', '鸡巴', '婊', '习近平', '毛泽东', '邓小平', '江泽民', '胡锦涛', '温家宝', '李克强', '色情', '赌博', '黄色', '贩毒', '枪支', '法轮功', '台独', '藏独', '疆独'];

    function validateUsername(user) {
        if (user.length < 2) return '用户名至少2个字符';
        if (user.length > 20) return '用户名最多20个字符';
        if (!/^[a-zA-Z0-9_一-龥]+$/.test(user)) return '用户名只能使用中文/英文/数字/下划线';
        var lower = user.toLowerCase();
        for (var i = 0; i < BAD_WORDS.length; i++) {
            if (lower.indexOf(BAD_WORDS[i].toLowerCase()) !== -1) return '用户名包含违规词语';
        }
        return null;
    }

    // 顶部提示横幅（2500ms + 500ms fade = 3秒）
    function showTopMsg(msg, color, duration, callback) {
        var existing = document.getElementById('topMsg');
        if (existing) existing.remove();
        var div = document.createElement('div');
        div.id = 'topMsg';
        div.style.cssText = 'position:fixed;top:0;left:0;right:0;padding:14px 24px;text-align:center;font-size:15px;font-weight:600;z-index:9999;color:#fff;background:' + color + ';transition:opacity 0.5s;';
        div.textContent = msg;
        document.body.insertBefore(div, document.body.firstChild);
        setTimeout(function () {
            div.style.opacity = '0';
            setTimeout(function () { div.remove(); if (callback) callback(); }, 500);
        }, duration);
    }

    // 标签切换
    document.querySelectorAll('.login-tab').forEach(function (t) {
        t.addEventListener('click', function () {
            mode = this.getAttribute('data-mode');
            document.querySelectorAll('.login-tab').forEach(function (x) { x.classList.remove('active'); });
            this.classList.add('active');
            document.getElementById('regFields').style.display = (mode === 'register') ? '' : 'none';
            document.getElementById('forgotPwd').style.display = (mode === 'register') ? 'none' : '';
            document.getElementById('submitBtn').textContent = (mode === 'login') ? '登 录' : '注 册';
            document.getElementById('errMsg').style.display = 'none';
        });
    });

    function switchToLoginTab() {
        mode = 'login';
        document.querySelectorAll('.login-tab').forEach(function (x) { x.classList.remove('active'); });
        document.querySelector('.login-tab[data-mode="login"]').classList.add('active');
        document.getElementById('regFields').style.display = 'none';
        document.getElementById('forgotPwd').style.display = '';
        document.getElementById('submitBtn').textContent = '登 录';
        document.getElementById('errMsg').style.display = 'none';
    }

    document.getElementById('submitBtn').addEventListener('click', function () {
        var user = document.getElementById('username').value.trim();
        var pass = document.getElementById('password').value;
        var errEl = document.getElementById('errMsg');

        if (!user || !pass) { showErr(errEl, '请输入用户名和密码'); return; }
        var userErr = validateUsername(user);
        if (userErr) { showErr(errEl, userErr); return; }

        if (mode === 'register') {
            // 注册模式：验证密码长度
            var passErr = validatePassword(pass);
            if (passErr) { showErr(errEl, passErr); return; }

            var pass2 = document.getElementById('password2').value;
            if (pass !== pass2) { showErr(errEl, '两次密码不一致'); return; }

            var result = registerAccount(user, pass);
            if (!result.success) { showErr(errEl, result.error); return; }

            // 注册成功 → 顶部绿色提示3秒 → 切到登录
            errEl.style.display = 'none';
            document.getElementById('username').value = '';
            document.getElementById('password').value = '';
            document.getElementById('password2').value = '';
            showTopMsg('✅ 注册成功！即将跳转登录页面', '#2e7d32', 2500, function () {
                switchToLoginTab();
            });
            return;
        }

        // 登录模式（不验证密码长度，兼容旧版不同长度密码）
        var loginResult = loginAccount(user, pass);
        if (!loginResult.success) { showErr(errEl, loginResult.error); return; }

        // 登录成功 → 顶部绿色提示3秒 → 跳转首页
        errEl.style.display = 'none';
        document.getElementById('username').value = '';
        document.getElementById('password').value = '';
        showTopMsg('✅ 登录成功！正在进入首页', '#2e7d32', 2500, function () {
            var prefix = window.location.href;
            prefix = prefix.substring(0, prefix.lastIndexOf('/') + 1);
            window.location.href = prefix + 'index.html';
        });
    });

    // 忘记密码
    function showForgotPassword() {
        var user = document.getElementById('username').value.trim();
        if (!user) {
            showErr(document.getElementById('errMsg'), '请先输入用户名');
            return;
        }
        // 确认弹窗
        var confirmed = confirm(
            '忘记密码\n\n' +
            '本应用使用本地存储保存账号信息，\n' +
            '由于没有服务器，密码无法恢复。\n\n' +
            '您可以删除当前账号数据后重新注册。\n\n' +
            '注意：\n' +
            '删除后收藏、历史记录等数据将一并清除。\n\n' +
            '确定要删除账号「' + user + '」的数据吗？'
        );
        if (!confirmed) return;

        // 清除该用户账号数据
        var accounts = getAccounts();
        if (accounts[user]) {
            delete accounts[user];
            saveAccounts(accounts);
        }
        // 清除当前登录状态和相关数据
        clearAccountData();

        // 切换到注册模式
        document.querySelector('.login-tab[data-mode="register"]').click();
        document.getElementById('username').value = user;
        document.getElementById('password').value = '';
        document.getElementById('password2').value = '';
        showTopMsg('✅ 账号已清除，请重新注册', '#ff9800', 2500);
    }

    // 回车键处理
    document.getElementById('password').addEventListener('keydown', function (e) { if (e.key === 'Enter') document.getElementById('submitBtn').click(); });
    document.getElementById('password2').addEventListener('keydown', function (e) { if (e.key === 'Enter') document.getElementById('submitBtn').click(); });
    document.getElementById('username').addEventListener('keydown', function (e) { if (e.key === 'Enter') document.getElementById('password').focus(); });

    // 忘记密码按钮事件绑定
    var forgotEl = document.getElementById('forgotPwd');
    if (forgotEl) { forgotEl.addEventListener('click', showForgotPassword); }

    function showErr(el, msg) { el.textContent = msg; el.style.display = 'block'; el.style.color = '#f66'; }

    // 已登录自动跳过
    var prefix = window.location.href;
    prefix = prefix.substring(0, prefix.lastIndexOf('/') + 1);
    if (typeof isLoggedIn === 'function' && isLoggedIn()) {
        var u = getCurrentUser();
        if (u) {
            var days = Math.floor((Date.now() - u.lastLogin) / 86400000);
            if (days > 30) { clearAccountData(); }
            else { window.location.href = prefix + 'index.html'; }
        }
    }
})();
