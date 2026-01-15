// js/auth.js - 修复完整版
// 全局变量声明
let currentUser = null;
let currentToken = null;

// 从localStorage获取token
function getToken() {
    const token = localStorage.getItem('token');
    console.log('从localStorage获取token:', token ? '存在' : '不存在');
    return token;
}

// 从localStorage获取用户信息
function getUser() {
    const userStr = localStorage.getItem('user');
    if (userStr) {
        try {
            return JSON.parse(userStr);
        } catch (e) {
            console.error('解析用户信息失败:', e);
            return null;
        }
    }
    return null;
}

// 保存用户信息到localStorage
function saveUser(user) {
    localStorage.setItem('user', JSON.stringify(user));
    console.log('保存用户信息到localStorage:', user.username);
}

// 保存token到localStorage
function saveToken(token) {
    localStorage.setItem('token', token);
    console.log('保存token到localStorage');
}

// 初始化认证
async function initAuth() {
    console.log('initAuth 调用');

    // 先尝试从localStorage恢复
    const storedToken = getToken();
    const storedUser = getUser();

    if (storedToken && storedUser) {
        currentToken = storedToken;
        currentUser = storedUser;
        console.log('从localStorage恢复用户:', currentUser.username);
        console.log('token:', currentToken);
        return true;
    }

    // 如果没有token，重定向到登录页
    if (!storedToken) {
        console.log('没有token，重定向到登录页');
        window.location.href = '/login.html';
        return false;
    }

    // 如果有token但没有用户信息，尝试从服务器获取用户信息
    try {
        const response = await fetch('/api/auth/profile', {
            headers: {
                'Authorization': `Bearer ${storedToken}`,
                'Content-Type': 'application/json'
            }
        });

        console.log('获取用户信息响应:', response.status);

        if (response.ok) {
            const data = await response.json();
            if (data.code === 200) {
                currentUser = data.data;
                currentToken = storedToken;
                saveUser(currentUser);
                console.log('从服务器获取用户信息成功:', currentUser.username);
                return true;
            }
        }

        // 如果获取失败，清除本地存储
        console.log('获取用户信息失败，清除本地存储');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login.html';
        return false;

    } catch (error) {
        console.error('获取用户信息出错:', error);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login.html';
        return false;
    }
}

// 增强的fetch函数，自动添加认证头
async function authFetch(url, options = {}) {
    // 使用全局的 currentToken
    if (!currentToken) {
        console.error('没有token，无法发起认证请求:', url);
        throw new Error('请先登录');
    }

    // 添加认证头
    const headers = {
        'Authorization': `Bearer ${currentToken}`,
        ...(options.method !== 'GET' && { 'Content-Type': 'application/json' }),
        ...options.headers
    };

    console.log(`发起认证请求: ${url}`, {
        method: options.method || 'GET',
        headers: headers
    });

    try {
        const response = await fetch(url, {
            ...options,
            headers
        });

        console.log(`请求响应: ${url}`, {
            status: response.status,
            statusText: response.statusText
        });

        if (response.status === 401) {
            console.log('认证失败，清除本地存储');
            logout();
            return response;
        }

        return response;
    } catch (error) {
        console.error(`请求失败: ${url}`, error);
        throw error;
    }
}

// 登录函数
// 登录函数 - 修改为使用正确的API路径
async function login() {
    const username = document.getElementById('username')?.value;
    const password = document.getElementById('password')?.value;
    const loginBtn = document.getElementById('loginBtn');
    const alertDiv = document.getElementById('loginAlert');

    if (!username || !password) {
        showAlert(alertDiv, '请填写用户名和密码', 'error');
        return;
    }

    try {
        if (loginBtn) {
            loginBtn.disabled = true;
            loginBtn.textContent = '登录中...';
        }

        console.log(`尝试登录: ${username}`);

        // 根据用户名判断使用哪个登录API
        let apiUrl = '/api/auth/login'; // 默认使用普通登录

        // 如果用户名包含 admin/team_leader/team_member 等关键字，使用队员登录API
        // 或者可以检测当前页面
        const currentPath = window.location.pathname;
        if (currentPath.includes('member') ||
            currentPath.includes('admin') ||
            currentPath.includes('leader')) {
            apiUrl = '/api/auth/member-login';
        }

        console.log('使用登录API:', apiUrl);

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                username: username,
                password: password
            })
        });

        console.log('登录响应状态:', response.status);

        if (response.ok) {
            const data = await response.json();
            console.log('登录成功:', data);

            if (data.code === 200) {
                currentToken = data.data.token;
                currentUser = data.data.user;

                saveToken(currentToken);
                saveUser(currentUser);

                console.log('用户信息已保存到localStorage');
                console.log('用户角色:', currentUser.role);

                // 根据角色重定向
                redirectByRole();
            } else {
                showAlert(alertDiv, data.message || '登录失败', 'error');
                if (loginBtn) {
                    loginBtn.disabled = false;
                    loginBtn.textContent = '登录';
                }
            }
        } else {
            const errorText = await response.text();
            console.error('登录失败响应:', errorText);
            showAlert(alertDiv, '登录失败，请检查用户名和密码', 'error');
            if (loginBtn) {
                loginBtn.disabled = false;
                loginBtn.textContent = '登录';
            }
        }
    } catch (error) {
        console.error('登录错误:', error);
        showAlert(alertDiv, '网络错误，请检查服务器状态', 'error');
        if (loginBtn) {
            loginBtn.disabled = false;
            loginBtn.textContent = '登录';
        }
    }
}
// 根据角色重定向
function redirectByRole() {
    if (!currentUser) {
        console.error('没有用户信息，无法重定向');
        showAlert(document.getElementById('loginAlert'), '登录失败，请重试', 'error');
        return;
    }

    const role = currentUser.role;
    console.log('用户角色:', role, '准备重定向...');

    // 清除登录按钮状态
    const loginBtn = document.getElementById('loginBtn');
    if (loginBtn) {
        loginBtn.disabled = false;
        loginBtn.textContent = '登录';
    }

    switch (role) {
        case 'admin':
            console.log('重定向到管理员页面');
            window.location.href = '/admin-dashboard.html';
            break;
        case 'team_leader':
            console.log('重定向到队长页面');
            window.location.href = '/leader-dashboard.html';
            break;
        case 'team_member':
            console.log('重定向到队员页面');
            window.location.href = '/member-dashboard.html';
            break;
        case 'student':
            console.log('重定向到学生页面');
            window.location.href = '/index.html';
            break;
        default:
            console.error('未知角色，无法重定向:', role);
            showAlert(document.getElementById('loginAlert'), '您的角色无权访问后台管理系统', 'error');
            logout();
    }
}

// 显示提示信息
function showAlert(element, message, type) {
    if (!element) {
        console.log('Alert:', message);
        return;
    }

    element.textContent = message;
    element.className = `alert ${type}`;
    element.style.display = 'block';

    // 3秒后自动隐藏
    setTimeout(() => {
        element.style.display = 'none';
    }, 3000);
}

// 退出登录
function logout() {
    console.log('退出登录，清除本地存储');
    currentUser = null;
    currentToken = null;
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login.html';
}

// 检查权限
function checkPermission(requiredRole) {
    if (!currentUser) {
        console.log('没有用户信息，权限检查失败');
        return false;
    }

    const role = currentUser.role;
    console.log('权限检查: 当前角色', role, '需要角色', requiredRole);

    // 角色权限等级
    const roleLevel = {
        'student': 0,
        'team_member': 1,
        'team_leader': 2,
        'admin': 3
    };

    const currentLevel = roleLevel[role] || 0;
    const requiredLevel = roleLevel[requiredRole] || 0;

    const hasPermission = currentLevel >= requiredLevel;
    console.log('权限检查结果:', hasPermission ? '通过' : '拒绝');

    return hasPermission;
}

// 获取角色名称
function getRoleName(role) {
    const roles = {
        'student': '学生',
        'team_member': '队员',
        'team_leader': '队长',
        'admin': '管理员'
    };
    return roles[role] || '用户';
}

// 页面加载时显示调试信息
console.log('auth.js 已加载');
console.log('当前页面:', window.location.pathname);
console.log('localStorage token:', localStorage.getItem('token') ? '存在' : '不存在');
console.log('localStorage user:', localStorage.getItem('user') ? '存在' : '不存在');

// 如果当前是登录页，绑定登录按钮事件
document.addEventListener('DOMContentLoaded', function () {
    if (window.location.pathname.includes('login.html') || window.location.pathname === '/') {
        const loginBtn = document.getElementById('loginBtn');
        if (loginBtn) {
            loginBtn.addEventListener('click', function (e) {
                e.preventDefault();
                login();
            });
        }
    }
});

// 导出函数供其他文件使用
window.initAuth = initAuth;
window.authFetch = authFetch;
window.logout = logout;
window.checkPermission = checkPermission;
window.getRoleName = getRoleName;
window.showAlert = showAlert;
window.currentUser = currentUser;
window.currentToken = currentToken;