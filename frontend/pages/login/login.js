// pages/login/login.js - 修复版
const app = getApp();

Page({
  data: {
    username: '',
    password: '',
    showPassword: false,
    isLogging: false,
    errorMessage: '',
    
    // 测试账号列表
    testAccounts: [
      { username: 'admin', password: '123456', role: '管理员', real_name: '系统管理员' },
      { username: 'team_leader1', password: '123456', role: '爱猫队长', real_name: '张三队长' },
      { username: 'team_member1', password: '123456', role: '爱猫队员', real_name: '李四队员' },
      { username: 'student001', password: '123456', role: '校园师生', real_name: '王五同学' }
    ]
  },

  onLoad() {
    console.log('登录页面加载');
  },

  onShow() {
    // 页面显示时，如果有已保存的用户名，自动填充
    const savedUsername = wx.getStorageSync('last_username');
    if (savedUsername) {
      this.setData({ username: savedUsername });
    }
  },

  onUsernameInput(e) {
    const username = e.detail.value.trim();
    this.setData({
      username: username,
      errorMessage: ''
    });
    // 保存用户名
    wx.setStorageSync('last_username', username);
  },

  onPasswordInput(e) {
    this.setData({
      password: e.detail.value,
      errorMessage: ''
    });
  },

  togglePassword() {
    this.setData({
      showPassword: !this.data.showPassword
    });
  },

  // 快速登录
  onQuickLogin(e) {
    const { username, password } = e.currentTarget.dataset;
    
    // 显示选中的账号
    this.setData({
      username: username,
      password: password,
      showPassword: false,
      errorMessage: ''
    });
    
    // 延迟一下再登录，让用户看到账号填充效果
    setTimeout(() => {
      this.onLogin();
    }, 300);
  },

  async onLogin() {
    const { username, password, isLogging } = this.data;
    
    if (isLogging) return;
    
    if (!username) {
      this.setData({
        errorMessage: '请输入用户名'
      });
      return;
    }
    
    if (!password) {
      this.setData({
        errorMessage: '请输入密码'
      });
      return;
    }

    this.setData({ 
      isLogging: true,
      errorMessage: ''
    });

    app.showLoading('登录中...');

    try {
      console.log('尝试登录，用户名:', username);
      
      // 🚨 关键修复：使用正确的路径
      // 输入 '/api/auth/login-miniapp' 会变成 'http://localhost:3000/api/auth/login-miniapp'
      const res = await app.request({
        url: '/api/auth/login-miniapp',  // 🚨 以 /api/ 开头
        method: 'POST',
        data: { 
          username, 
          password 
        }
      });

      console.log('登录响应:', res);

      if (res.code === 200) {
        // 保存token和用户信息
        const token = res.data.token;
        const userInfo = res.data.user;
        
        console.log('获取到的Token:', token ? token.substring(0, 50) + '...' : '无');
        console.log('用户信息:', userInfo);
        
        if (!token) {
          throw new Error('登录成功但没有返回token');
        }
        
        // 保存到全局和本地存储
        app.globalData.token = token;
        app.globalData.userInfo = userInfo;
        
        wx.setStorageSync('token', token);
        wx.setStorageSync('userInfo', userInfo);
        
        console.log('✅ Token存储成功');
        
        app.showSuccess('登录成功');
        
        // 获取用户角色并显示欢迎信息
        const roleName = app.getRoleDisplayName(userInfo.role);
        setTimeout(() => {
          wx.showToast({
            title: `欢迎回来，${userInfo.real_name} (${roleName})`,
            icon: 'success',
            duration: 2000
          });
        }, 100);
        
        // 登录成功后跳转到首页
        setTimeout(() => {
          // 关闭所有页面，打开首页
          wx.reLaunch({
            url: '/pages/index/index'
          });
        }, 1500);
      } else {
        throw new Error(res.message || '登录失败');
      }
      
    } catch (error) {
      console.error('登录失败:', error);
      
      let errorMsg = '登录失败';
      if (error && error.message) {
        errorMsg = error.message;
      } else if (error && error.code === 401) {
        errorMsg = '用户名或密码错误';
      } else if (error && error.code === 403) {
        errorMsg = '账号未激活或已封禁';
      } else if (error.message && error.message.includes('HTTP 404')) {
        errorMsg = '登录接口不存在，请检查服务器配置';
      } else if (error.message && error.message.includes('HTTP')) {
        errorMsg = `服务器错误: ${error.message}`;
      }
      
      this.setData({ 
        isLogging: false,
        errorMessage: errorMsg
      });
      
      wx.showToast({
        title: errorMsg,
        icon: 'error',
        duration: 3000
      });
    } finally {
      app.hideLoading();
    }
  },

  // 注册
  onRegister() {
    wx.showModal({
      title: '注册账号',
      content: '请联系系统管理员获取账号，或使用以下测试账号：\n\n' +
              '🏫 校园师生：student001 / 123456\n' +
              '🐱 爱猫队员：team_member1 / 123456\n' +
              '👑 爱猫队长：team_leader1 / 123456\n' +
              '💻 管理员：admin / 123456',
      confirmText: '知道了',
      showCancel: false
    });
  },

  onForgetPassword() {
    wx.showModal({
      title: '忘记密码',
      content: '请联系系统管理员重置密码\n\n联系方式：campus-cat@edu.cn',
      confirmText: '知道了',
      showCancel: false,
      success: (res) => {
        if (res.confirm) {
          wx.makePhoneCall({
            phoneNumber: '13800138000'
          });
        }
      }
    });
  },

  onAbout() {
    wx.showModal({
      title: '关于我们',
      content: '校园流浪猫管理系统\n\n毕业设计项目\n\n功能说明：\n1. 校园师生：浏览猫咪、申请救助/领养、发布动态\n2. 爱猫队员：接收救助任务、管理猫咪信息、查看任务\n3. 爱猫队长：分配任务、审核领养、队员管理、创建猫咪\n\n版本：v1.0.0',
      confirmText: '确定',
      showCancel: false
    });
  },

  onUnload() {
    this.setData({
      password: '',
      showPassword: false,
      isLogging: false,
      errorMessage: ''
    });
  }
});