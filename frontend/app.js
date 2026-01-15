// app.js - 修复图片显示问题的完整版本
App({
  globalData: {
    // 用户信息
    userInfo: null,
    token: null,
    
    // API地址 - 修改这里！不要包含 /api
    baseUrl: 'http://localhost:3000',
    
    // 系统信息
    systemInfo: null,
    
    // 状态映射
    statusMap: {
      'in_campus': '在校',
      'rescued': '已救助',
      'adopted': '已领养',
      'missing': '走失',
      'passed_away': '去世'
    },
    
    healthStatusMap: {
      'healthy': '健康',
      'ill': '生病',
      'recovering': '康复中',
      'unknown': '未知'
    },
    
    adoptionStatusMap: {
      'available': '可领养',
      'not_available': '不可领养',
      'pending': '审核中'
    },
    
    rescueStatusMap: {
      'need_rescue': '需要救助',
      'rescuing': '救助中',
      'rescued': '已救助'
    },
    
    taskStatusMap: {
      'pending': '待处理',
      'in_progress': '进行中',
      'completed': '已完成',
      'cancelled': '已取消'
    },
    
    taskPriorityMap: {
      'low': '低',
      'medium': '中',
      'high': '高'
    },
    
    // 角色映射 - 根据数据库枚举
    roleMap: {
      'student': '校园师生',      // 普通师生
      'team_member': '爱猫队员',   // 队员
      'team_leader': '爱猫队长',   // 队长
      'admin': '管理员'
    },
    
    // 权限配置
    permissions: null
  },

  onLaunch() {
    console.log('小程序初始化');
    
    // 初始化权限配置
    this.initPermissions();
    
    // 检查本地存储的登录状态
    this.restoreLoginState();
    
    // 获取系统信息（使用新API避免警告）
    try {
      const systemInfo = wx.getSystemInfoSync();
      this.globalData.systemInfo = systemInfo;
    } catch (error) {
      console.error('获取系统信息失败:', error);
    }
    
    // 检查是否需要自动跳转到登录页
    this.checkAutoLogin();
  },

  // 检查是否需要自动跳转到登录页
  checkAutoLogin() {
    // 获取当前页面路径
    const pages = getCurrentPages();
    const currentPage = pages[pages.length - 1];
    
    // 如果当前页面是首页且未登录，跳转到登录页
    if (!this.globalData.token && currentPage) {
      const route = currentPage.route;
      if (route === 'pages/index/index') {
        // 延迟跳转，确保页面加载完成
        setTimeout(() => {
          wx.redirectTo({
            url: '/pages/login/login'
          });
        }, 100);
      }
    }
  },

  // 初始化权限配置 - 根据数据库角色
  initPermissions() {
    this.globalData.permissions = {
      // 游客/未登录权限
      guest: {
        canViewCats: true,
        canViewPosts: true,
        canSearch: true,
        canViewIndex: true,
        canApplyRescue: false,
        canApplyAdoption: false,
        canCreatePost: false,
        canFavorite: false,
        canEditProfile: false,
        canViewNotifications: false,
        canAcceptRescueTask: false,
        canEditCatInfo: false,
        canAssignTask: false,
        canCreateCat: false,
        canReviewAdoption: false,
        canTrackAdoption: false,
        canManageMembers: false,
        canViewTasks: false,
        canSubmitFeedback: false,
        canManageAll: false
      },
      
      // 校园师生权限（student角色）- 普通用户
      student: {
        canViewCats: true,
        canViewPosts: true,
        canSearch: true,
        canViewIndex: true,
        canApplyRescue: true,
        canApplyAdoption: true,
        canCreatePost: true,
        canFavorite: true,
        canEditProfile: true,
        canViewNotifications: true,
        canAcceptRescueTask: false,        // 普通师生不能接任务
        canEditCatInfo: false,             // 普通师生不能编辑猫咪信息
        canAssignTask: false,
        canCreateCat: false,
        canReviewAdoption: false,
        canTrackAdoption: false,
        canManageMembers: false,
        canViewTasks: false,
        canSubmitFeedback: true,           // 可以提交领养反馈
        canManageAll: false
      },
      
      // 爱猫队员权限（team_member角色）- 包括你的student001、student002
      team_member: {
        canViewCats: true,
        canViewPosts: true,
        canSearch: true,
        canViewIndex: true,
        canApplyRescue: true,
        canApplyAdoption: true,
        canCreatePost: true,
        canFavorite: true,
        canEditProfile: true,
        canViewNotifications: true,
        canAcceptRescueTask: true,        // 队员可以接收救助任务
        canEditCatInfo: true,             // 队员可以编辑猫咪信息
        canViewTasks: true,               // 队员可以查看任务
        canAssignTask: false,
        canCreateCat: false,              // 队员不能创建猫咪卡片
        canReviewAdoption: false,
        canTrackAdoption: false,
        canManageMembers: false,
        canSubmitFeedback: true,
        canManageAll: false
      },
      
      // 队长权限（team_leader角色）
      team_leader: {
        canViewCats: true,
        canViewPosts: true,
        canSearch: true,
        canViewIndex: true,
        canApplyRescue: true,
        canApplyAdoption: true,
        canCreatePost: true,
        canFavorite: true,
        canEditProfile: true,
        canViewNotifications: true,
        canAcceptRescueTask: true,
        canEditCatInfo: true,
        canViewTasks: true,
        canAssignTask: true,              // 队长可以分配任务
        canCreateCat: true,               // 队长可以创建猫咪卡片
        canReviewAdoption: true,          // 队长可以审核领养
        canTrackAdoption: true,           // 队长可以跟踪领养反馈
        canManageMembers: true,           // 队长可以管理队员
        canSubmitFeedback: true,
        canManageAll: true
      },
      
      // 管理员权限（admin角色）
      admin: {
        canViewCats: true,
        canViewPosts: true,
        canSearch: true,
        canViewIndex: true,
        canApplyRescue: true,
        canApplyAdoption: true,
        canCreatePost: true,
        canFavorite: true,
        canEditProfile: true,
        canViewNotifications: true,
        canAcceptRescueTask: true,
        canEditCatInfo: true,
        canViewTasks: true,
        canAssignTask: true,
        canCreateCat: true,
        canReviewAdoption: true,
        canTrackAdoption: true,
        canManageMembers: true,
        canSubmitFeedback: true,
        canManageAll: true
      }
    };
  },

  restoreLoginState() {
    const token = wx.getStorageSync('token');
    const userInfo = wx.getStorageSync('userInfo');
    
    if (token && userInfo) {
      this.globalData.token = token;
      this.globalData.userInfo = userInfo;
      console.log('恢复登录状态:', userInfo.real_name, userInfo.role);
    }
  },

  clearLoginInfo() {
    wx.removeStorageSync('token');
    wx.removeStorageSync('userInfo');
    this.globalData.token = null;
    this.globalData.userInfo = null;
  },

  // 检查权限
  hasPermission(permissionName) {
    let role = 'guest';
    
    if (this.globalData.userInfo && this.globalData.userInfo.role) {
      role = this.globalData.userInfo.role;
    }
    
    const permissions = this.globalData.permissions[role];
    
    if (!permissions) {
      console.warn(`未找到角色 ${role} 的权限配置`);
      return false;
    }
    
    return permissions[permissionName] === true;
  },

  // 获取当前用户角色
  getCurrentRole() {
    if (!this.globalData.userInfo || !this.globalData.userInfo.role) {
      return 'guest';
    }
    return this.globalData.userInfo.role;
  },

  // 获取角色显示名称
  getRoleDisplayName(role = null) {
    const targetRole = role || this.getCurrentRole();
    return this.globalData.roleMap[targetRole] || targetRole;
  },

  // 统一网络请求方法 - 完全修复版
  request(options) {
    return new Promise((resolve, reject) => {
      // 🚨 关键修复：baseUrl 不要包含 /api
      const baseUrl = this.globalData.baseUrl || 'http://localhost:3000';
      
      let url = options.url;
      
      console.log('📮 输入URL:', `"${url}"`);
      
      // 🚨 简化路径处理逻辑
      // 如果已经是完整URL（http://...），直接使用
      if (url.startsWith('http://') || url.startsWith('https://')) {
        // 什么都不做
      }
      // 如果以 / 开头，拼接到 baseUrl
      else if (url.startsWith('/')) {
        url = baseUrl + url;
      }
      // 如果没有 / 开头，加上 /
      else {
        url = baseUrl + '/' + url;
      }
      
      console.log('🌐 完整URL:', url);
      
      // 获取Token
      const token = wx.getStorageSync('token');
      console.log('🔐 当前Token:', token ? token.substring(0, 30) + '...' : '空');
      
      // 设置默认请求头
      const defaultHeaders = {
        'Content-Type': 'application/json'
      };
      
      if (token) {
        defaultHeaders['Authorization'] = `Bearer ${token}`;
      }
      
      // 合并请求头
      const headers = {
        ...defaultHeaders,
        ...(options.header || {})
      };
      
      console.log('📋 请求头:', {
        hasToken: !!token,
        authorization: headers['Authorization'] || '未设置',
        contentType: headers['Content-Type']
      });
      
      // app.js 中的 request 方法修改
      wx.request({
        url: url,
        method: options.method || 'GET',
        data: options.data || {},
        header: headers,
        success: (res) => {
          console.log(`✅ ${options.method || 'GET'} ${url} 响应:`, {
            statusCode: res.statusCode,
            contentType: res.header['Content-Type'] || res.header['content-type']
          });
          
          // 🚨 修改：允许 200 和 201 状态码都视为成功
          if (res.statusCode === 200 || res.statusCode === 201) {
            // 检查响应数据中的 code
            const responseData = res.data;
            if (responseData && responseData.code === 200) {
              resolve(responseData);
            } else {
              // 如果响应体中的 code 不是 200，抛出错误
              let errorMsg = responseData.message || '请求失败';
              reject(new Error(errorMsg));
            }
          } else {
            console.error('❌ 请求失败:', res.statusCode, res.data);
            
            let errorMsg = `HTTP ${res.statusCode}`;
            if (res.data && res.data.message) {
              errorMsg = res.data.message;
            }
            
            reject(new Error(errorMsg));
          }
        },
        fail: (err) => {
          console.error('❌ 请求错误:', err);
          reject(err);
        }
      });
    });
  },

  // 为不存在的API提供降级响应
  getAPIResponseFallback(apiPath) {
    console.log(`为API ${apiPath} 提供降级响应`);
    
    // 猫咪相关API
    if (apiPath.includes('/miniapp/cats')) {
      if (apiPath.includes('/adoptable')) {
        return {
          code: 200,
          message: 'success',
          data: { cats: [] }
        };
      } else {
        return {
          code: 200,
          message: 'success',
          data: { list: [] }
        };
      }
    }
    
    // 用户统计API
    if (apiPath.includes('/miniapp/users/stats')) {
      return {
        code: 200,
        message: 'success',
        data: {
          favoritesCount: 0,
          postsCount: 0,
          rescueApplications: 0,
          adoptionApplications: 0
        }
      };
    }
    
    // 通知API
    if (apiPath.includes('/miniapp/notifications/user')) {
      return {
        code: 200,
        message: 'success',
        data: { notifications: [] }
      };
    }
    
    // 动态API
    if (apiPath.includes('/miniapp/posts/home')) {
      return {
        code: 200,
        message: 'success',
        data: { posts: [] }
      };
    }
    
    // 其他miniapp API
    if (apiPath.includes('/miniapp/')) {
      return {
        code: 200,
        message: 'success',
        data: { list: [] }
      };
    }
    
    // 统计计数API（个人中心用）
    if (apiPath.includes('/posts/count') || 
        apiPath.includes('/rescue-applications/count') || 
        apiPath.includes('/adoption-applications/count')) {
      return {
        code: 200,
        message: 'success',
        data: { count: 0 }
      };
    }
    
    // 默认返回空数据
    return {
      code: 200,
      message: 'success',
      data: {}
    };
  },

  // 显示加载提示
  showLoading(title = '加载中...') {
    wx.showLoading({
      title: title,
      mask: true
    });
  },

  hideLoading() {
    wx.hideLoading();
  },

  showSuccess(msg) {
    wx.showToast({
      title: msg,
      icon: 'success',
      duration: 1500
    });
  },

  showError(msg) {
    wx.showToast({
      title: msg || '操作失败',
      icon: 'error',
      duration: 2000
    });
  },

  // 格式化时间
  formatTime(date) {
    if (!date) return '';
    
    try {
      // 如果已经是格式化过的字符串，直接返回
      if (typeof date === 'string' && date.includes('前')) {
        return date;
      }
      
      const d = new Date(date);
      const now = new Date();
      const diff = now - d;
      
      // 如果时间无效
      if (isNaN(d.getTime())) {
        return '';
      }
      
      if (diff < 60000) return '刚刚';
      if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
      if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
      if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;
      
      return `${d.getMonth() + 1}月${d.getDate()}日`;
    } catch (error) {
      console.error('格式化时间失败:', error, date);
      return '';
    }
  },

  // 获取状态文本
  getStatusText(status, type = 'current_status') {
    const maps = {
      'current_status': this.globalData.statusMap,
      'health_status': this.globalData.healthStatusMap,
      'adoption_status': this.globalData.adoptionStatusMap,
      'rescue_status': this.globalData.rescueStatusMap,
      'task_status': this.globalData.taskStatusMap,
      'task_priority': this.globalData.taskPriorityMap
    };
    
    const map = maps[type];
    return map ? map[status] || status : status;
  },

  // 页面跳转前的权限检查
  // 页面跳转前的权限检查
checkPagePermission(pagePath) {
  const pagePermissions = {
    // 登录相关 - 所有人都可以访问
    'pages/login/login': true,
    'pages/register/register': true,
    
    // 首页相关 - 所有人都可以访问
    'pages/index/index': true,
    'pages/search/search': true,
    
    // 猫咪相关
    'pages/cats/list/list': true,
    'pages/cats/detail/detail': true,
    'pages/cats/favorites/favorites': false,
    'pages/cats/create/create': ['team_leader', 'admin'],
    'pages/cats/edit/edit': ['team_member', 'team_leader', 'admin'],
    
    // 救助相关
    'pages/rescue/apply/apply': false,
    'pages/rescue/list/list': false,
    'pages/rescue/tasks/tasks': ['team_member', 'team_leader', 'admin'],
    'pages/rescue/detail/detail': false,
    
    // 领养相关
    'pages/adoption/apply/apply': false,
    'pages/adoption/my/my': false,
    'pages/adoption/feedback/feedback': false,
    'pages/adoption/review/review': ['team_leader', 'admin'],
    'pages/adoption/track/track': ['team_leader', 'admin'],
    
    // 动态相关
    'pages/posts/list/list': true,
    'pages/posts/create/create': false,
    'pages/posts/detail/detail': true,
    
    // 个人中心
    'pages/profile/profile': false,
    'pages/profile/edit/edit': false,
    'pages/profile/settings/settings': false,
    
    // 通知
    'pages/notifications/list/list': false,
    
    // ✅ 修复：添加任务相关页面权限配置
    'pages/tasks/assign/assign': ['team_leader', 'admin'], // 仅队长和管理员
    'pages/tasks/list/list': ['team_member', 'team_leader', 'admin'], // 队员、队长和管理员
    'pages/tasks/detail/detail': false, // 需要登录
    'pages/tasks/create/create': ['team_leader', 'admin'], // 仅队长和管理员
    'pages/tasks/progress/progress': false, // 需要登录
    'pages/tasks/edit/edit': ['team_leader', 'admin'], // 仅队长和管理员
    
    // ✅ 修复：添加救援详情页面
    'pages/rescue/detail/detail': false, // 需要登录
    
    // ✅ 修复：添加其他可能用到的页面
    'pages/rescue/create/create': false, // 需要登录
    
    // ✅ 修复：确保所有路由都有配置
    'pages/settings/settings': false // 需要登录
  };
  
  // 移除路径中的前缀斜杠（如果有）
  const cleanPath = pagePath.startsWith('/') ? pagePath.substring(1) : pagePath;
  const normalizedPath = cleanPath.startsWith('pages/') ? cleanPath : `pages/${cleanPath}`;
  
  console.log(`🔒 检查页面权限: ${normalizedPath}`);
  
  const permission = pagePermissions[normalizedPath];
  if (permission === undefined) {
    console.warn(`⚠️ 未配置页面 ${normalizedPath} 的权限，默认允许访问`);
    return true; // 默认允许访问
  }
  
  if (permission === true) {
    console.log(`✅ 页面 ${normalizedPath} 允许所有人访问`);
    return true; // 所有人都可以访问
  }
  
  if (permission === false) {
    // 需要登录，但任何角色都可以
    const hasToken = this.globalData.token !== null;
    console.log(`🔑 页面 ${normalizedPath} 需要登录，当前状态: ${hasToken ? '已登录' : '未登录'}`);
    return hasToken;
  }
  
  if (Array.isArray(permission)) {
    // 需要特定角色
    if (!this.globalData.token) {
      console.log(`🚫 页面 ${normalizedPath} 需要登录，用户未登录`);
      return false;
    }
    
    const userRole = this.globalData.userInfo?.role;
    const hasPermission = permission.includes(userRole);
    
    console.log(`👥 页面 ${normalizedPath} 需要角色: ${permission.join(', ')}, 当前用户角色: ${userRole}, 权限: ${hasPermission ? '通过' : '拒绝'}`);
    
    if (!hasPermission) {
      console.log(`🚫 用户角色 ${userRole} 无权访问 ${normalizedPath}`);
    }
    
    return hasPermission;
  }
  
  console.log(`✅ 页面 ${normalizedPath} 权限检查通过`);
  return true;
},

  // 跳转到页面时检查权限
  navigateToWithPermission(options) {
    const { url, success, fail, complete } = options;
    const pagePath = url.split('?')[0];
    
    if (this.checkPagePermission(pagePath)) {
      wx.navigateTo(options);
    } else {
      if (!this.globalData.token) {
        this.showLoginModal(() => {
          wx.navigateTo(options);
        });
      } else {
        wx.showModal({
          title: '权限不足',
          content: '您没有权限访问此页面',
          showCancel: false
        });
      }
    }
  },

  // 显示登录提示框
  showLoginModal(callback) {
    wx.showModal({
      title: '需要登录',
      content: '此功能需要登录后才能使用',
      confirmText: '去登录',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          wx.navigateTo({
            url: '/pages/login/login',
            success: () => {
              if (callback) callback();
            }
          });
        }
      }
    });
  },

  // 在 app.js 中修改以下方法

// 🔥 修复：获取安全的图片URL - 修复小程序URL处理兼容性问题
getSafeImageUrl(imageUrl, forceRefresh = false) {
  console.log('🔍 getSafeImageUrl 输入:', imageUrl);
  
  // 1. 处理无效URL
  if (!imageUrl || 
      imageUrl === 'undefined' || 
      imageUrl === 'null' || 
      imageUrl === '' ||
      imageUrl.includes('undefined') ||
      imageUrl.includes('placeholder.com') || // 🚨 排除 placeholder
      imageUrl.includes('__tmp__') ||
      imageUrl.includes('http://tmp/')) {
    console.log('URL无效，返回默认图片');
    return '/images/default-cat.jpg';
  }
  
  // 2. 处理wxfile临时路径
  if (imageUrl.startsWith('wxfile://')) {
    return imageUrl;
  }
  
  // 3. 处理开发工具临时路径
  if (imageUrl.includes('__tmp__') || imageUrl.includes('http://tmp/')) {
    return '/images/default-cat.jpg';
  }
  
  // 4. 处理本地图片
  if (imageUrl.startsWith('/images/')) {
    return imageUrl;
  }
  
  let finalUrl = imageUrl;
  
  // 5. 处理相对路径 -> 完整URL
  if (!finalUrl.startsWith('http')) {
    const baseUrl = this.globalData.baseUrl;
    if (finalUrl.startsWith('/')) {
      finalUrl = baseUrl + finalUrl;
    } else {
      finalUrl = baseUrl + '/' + finalUrl;
    }
  }
  
  // 6. 🚨 关键修复：不要为本地服务器图片添加时间戳，除非需要强制刷新
  // 只对网络图片添加时间戳，本地开发环境不需要
  if (forceRefresh && finalUrl.startsWith('http')) {
    const separator = finalUrl.includes('?') ? '&' : '?';
    finalUrl = finalUrl + separator + '_t=' + Date.now();
  }
  
  console.log('✅ getSafeImageUrl 输出:', finalUrl);
  return finalUrl;
},

// 🔥 修复：智能图片URL处理（自动判断是否需要添加时间戳）
getSmartImageUrl(imageUrl) {
  // 首先获取安全的URL
  const safeUrl = this.getSafeImageUrl(imageUrl);
  
  // 检查是否是本地文件或默认图片
  if (safeUrl.startsWith('wxfile://') || 
      safeUrl.includes('/images/default') ||
      safeUrl.startsWith('/images/') ||
      safeUrl.includes('__tmp__') ||
      safeUrl.includes('http://tmp/')) {
    return safeUrl;
  }
  
  // 检查是否已经有时间戳参数
  if (safeUrl.includes('?_t=') || safeUrl.includes('&_t=')) {
    // 如果已经有时间戳参数，直接返回
    return safeUrl;
  }
  
  // 为网络图片添加时间戳防止缓存
  const timestamp = Date.now();
  const separator = safeUrl.includes('?') ? '&' : '?';
  return safeUrl + separator + '_t=' + timestamp;
},

// 🔥 修复：获取安全的头像URL - 修复小程序兼容性问题
getSafeAvatarUrl(avatarUrl) {
  console.log('🔍 getSafeAvatarUrl 输入:', avatarUrl);
  
  // 1. 处理无效或占位符URL
  if (!avatarUrl || 
      avatarUrl === 'undefined' || 
      avatarUrl === 'null' || 
      avatarUrl === '' ||
      avatarUrl.includes('undefined') ||
      avatarUrl.includes('placeholder.com') || // 🚨 排除 placeholder
      avatarUrl.includes('__tmp__') ||
      avatarUrl.includes('http://tmp/')) {
    console.log('头像URL无效，返回默认头像');
    return '/images/default-avatar.png';
  }
  
  // 2. 处理临时文件
  if (avatarUrl.startsWith('wxfile://') || 
      avatarUrl.includes('__tmp__') || 
      avatarUrl.includes('http://tmp/')) {
    return avatarUrl; // 临时文件直接使用
  }
  
  // 3. 处理本地图片
  if (avatarUrl.startsWith('/images/')) {
    return avatarUrl;
  }
  
  let finalUrl = avatarUrl;
  
  // 4. 处理相对路径 -> 完整URL
  if (!finalUrl.startsWith('http')) {
    const baseUrl = this.globalData.baseUrl;
    if (finalUrl.startsWith('/')) {
      finalUrl = baseUrl + finalUrl;
    } else {
      finalUrl = baseUrl + '/' + finalUrl;
    }
  }
  
  // 5. 🚨 关键修复：只在服务器返回相对路径时添加时间戳
  // 如果已经是完整URL且来自你的服务器，不需要时间戳
  if (finalUrl.startsWith(baseUrl) && !finalUrl.includes('_t=')) {
    // 为本地服务器图片添加时间戳防止缓存
    const separator = finalUrl.includes('?') ? '&' : '?';
    finalUrl = finalUrl + separator + '_t=' + Date.now();
  }
  
  console.log('✅ getSafeAvatarUrl 输出:', finalUrl);
  return finalUrl;
},

// app.js 中添加
getSafeAvatarUrl(avatarUrl) {
  if (!avatarUrl || avatarUrl === 'null' || avatarUrl.trim() === '') {
    console.log('头像URL无效，返回默认头像');
    return '/images/default-avatar.png';
  }
  
  // 如果是相对路径，添加baseUrl
  if (avatarUrl.startsWith('/') && !avatarUrl.startsWith('http')) {
    return this.globalData.baseUrl + avatarUrl;
  }
  
  // 如果已经是完整URL，直接返回
  if (avatarUrl.startsWith('http')) {
    return avatarUrl;
  }
  
  // 其他情况返回默认
  return '/images/default-avatar.png';
},

// 🔥 新增：简单的URL参数处理函数
addTimestampToUrl(url) {
  if (!url || typeof url !== 'string') return url;
  
  // 检查是否已经有时间戳参数
  if (url.includes('?_t=') || url.includes('&_t=')) {
    // 如果已经有时间戳，更新它
    return url.replace(/([?&]_t=)\d+/, '$1' + Date.now());
  }
  
  // 添加时间戳
  const separator = url.includes('?') ? '&' : '?';
  return url + separator + '_t=' + Date.now();
},

// 🔥 新增：检查是否是临时文件路径
isTempFilePath(filePath) {
  if (!filePath) return false;
  return filePath.includes('__tmp__') || 
         filePath.includes('http://tmp/') || 
         filePath.startsWith('wxfile://');
},

// 🔥 新增：获取安全的网络图片URL
getSafeNetworkImageUrl(imageUrl) {
  if (this.isTempFilePath(imageUrl)) {
    // 临时文件路径，返回默认图片
    return '/images/default-cat.jpg';
  }
  
  // 如果是本地路径
  if (imageUrl.startsWith('/images/')) {
    return imageUrl;
  }
  
  // 如果是相对路径，转换为完整URL
  if (!imageUrl.startsWith('http')) {
    const baseUrl = this.globalData.baseUrl.replace(/\/$/, '');
    if (imageUrl.startsWith('/')) {
      imageUrl = baseUrl + imageUrl;
    } else {
      imageUrl = baseUrl + '/' + imageUrl;
    }
  }
  
  // 添加时间戳防止缓存
  return this.addTimestampToUrl(imageUrl);
},
// 在 app.js 中添加
// 🔥 新增：通用的头像URL处理方法
processAvatarUrl(avatarUrl) {
  if (!avatarUrl || avatarUrl === '/images/default-avatar.png') {
    return '/images/default-avatar.png';
  }
  
  // 处理临时文件
  if (avatarUrl.includes('__tmp__') || avatarUrl.includes('http://tmp/')) {
    console.log('检测到临时文件头像:', avatarUrl);
    return '/images/default-avatar.png';
  }
  
  let finalUrl = avatarUrl;
  
  // 处理相对路径
  if (!finalUrl.startsWith('http') && !finalUrl.startsWith('/images/')) {
    const baseUrl = this.globalData.baseUrl.replace(/\/$/, '');
    if (finalUrl.startsWith('/')) {
      finalUrl = baseUrl + finalUrl;
    } else {
      finalUrl = baseUrl + '/' + finalUrl;
    }
  }
  
  // 为网络图片添加时间戳防止缓存
  if (finalUrl.startsWith('http') && !finalUrl.includes('_t=')) {
    const timestamp = Date.now();
    const separator = finalUrl.includes('?') ? '&' : '?';
    finalUrl = finalUrl + separator + '_t=' + timestamp;
  }
  
  return finalUrl;
},


  // 验证表单数据
  validateForm(formData, rules) {
    const errors = {};
    let isValid = true;

    for (const field in rules) {
      const rule = rules[field];
      const value = formData[field];
      
      if (rule.required && (!value || value.toString().trim() === '')) {
        errors[field] = rule.message || `${field}不能为空`;
        isValid = false;
        continue;
      }
      
      if (rule.pattern && value && !rule.pattern.test(value)) {
        errors[field] = rule.message || `${field}格式不正确`;
        isValid = false;
      }
    }
    
    return { isValid, errors };
  },

  // 显示确认对话框
  showConfirm(options) {
    return new Promise((resolve) => {
      wx.showModal({
        title: options.title || '提示',
        content: options.content || '',
        confirmText: options.confirmText || '确定',
        cancelText: options.cancelText || '取消',
        success: (res) => {
          resolve(res.confirm);
        }
      });
    });
  },

  // 复制到剪贴板
  copyToClipboard(text) {
    return new Promise((resolve, reject) => {
      wx.setClipboardData({
        data: text,
        success: () => {
          wx.showToast({
            title: '已复制',
            icon: 'success'
          });
          resolve();
        },
        fail: reject
      });
    });
  },

  // 检查网络状态
  checkNetworkStatus() {
    return new Promise((resolve) => {
      wx.getNetworkType({
        success: (res) => {
          const networkType = res.networkType;
          if (networkType === 'none') {
            wx.showToast({
              title: '网络连接失败',
              icon: 'error'
            });
            resolve(false);
          } else {
            resolve(true);
          }
        },
        fail: () => {
          resolve(false);
        }
      });
    });
  },

  // 重试请求（带重试机制）
  requestWithRetry(options, maxRetries = 3) {
    const attempt = (retryCount = 0) => {
      return this.request(options).catch(error => {
        if (retryCount < maxRetries) {
          console.log(`请求失败，第${retryCount + 1}次重试...`);
          return new Promise(resolve => {
            setTimeout(() => {
              resolve(attempt(retryCount + 1));
            }, 1000 * (retryCount + 1));
          });
        } else {
          throw error;
        }
      });
    };
    
    return attempt();
  },

  // 获取地理位置
  getLocation() {
    return new Promise((resolve, reject) => {
      wx.getLocation({
        type: 'gcj02',
        success: resolve,
        fail: reject
      });
    });
  },

  // 选择图片
  chooseImage(count = 1, sourceType = ['album', 'camera']) {
    return new Promise((resolve, reject) => {
      wx.chooseImage({
        count: count,
        sizeType: ['compressed'],
        sourceType: sourceType,
        success: (res) => {
          resolve(res.tempFilePaths);
        },
        fail: reject
      });
    });
  },

  // 预览图片
  previewImage(current, urls) {
    wx.previewImage({
      current: current,
      urls: urls
    });
  },

  // 拨打电话
  makePhoneCall(phoneNumber) {
    if (!phoneNumber) {
      this.showError('电话号码无效');
      return;
    }
    
    wx.makePhoneCall({
      phoneNumber: phoneNumber
    });
  },
  
  // 更新全局用户信息的方法
  updateUserInfo(newUserInfo) {
    console.log('🔄 更新全局用户信息:', newUserInfo.real_name);
    this.globalData.userInfo = newUserInfo;
    
    // 更新本地存储
    wx.setStorageSync('userInfo', newUserInfo);
    
    // 发送全局事件
    const eventChannel = this.getEventChannel();
    if (eventChannel) {
      eventChannel.emit('userInfoUpdated', newUserInfo);
    }
  },

  // 获取事件通道
  getEventChannel() {
    const pages = getCurrentPages();
    if (pages.length > 0) {
      const currentPage = pages[pages.length - 1];
      if (currentPage.getOpenerEventChannel) {
        return currentPage.getOpenerEventChannel();
      }
    }
    return null;
  },

  // 上传单张图片
  uploadImage(tempFilePath, type = 'cat_image') {
    return new Promise((resolve, reject) => {
      if (!tempFilePath) {
        reject(new Error('图片路径为空'));
        return;
      }
      
      // 检查是否是临时文件
      if (tempFilePath.includes('__tmp__')) {
        console.warn('⚠️ 上传的是临时文件，可能在小程序热重载后失效:', tempFilePath);
      }
      
      // 如果不是wxfile临时路径，直接返回
      if (!tempFilePath.startsWith('wxfile://') && !tempFilePath.includes('__tmp__')) {
        console.log('图片不是临时文件，直接使用:', tempFilePath);
        resolve(tempFilePath);
        return;
      }
      
      console.log('开始上传图片:', tempFilePath.substring(0, 50), '类型:', type);
      
      const uploadUrl = this.globalData.baseUrl + '/api/miniapp/upload';
      console.log('上传URL:', uploadUrl);
      
      wx.uploadFile({
        url: uploadUrl,
        filePath: tempFilePath,
        name: 'file',
        formData: {
          type: type
        },
        header: {
          'token': this.globalData.token || '',
          'Content-Type': 'multipart/form-data'
        },
        success: (res) => {
          console.log('上传图片成功响应:', res.statusCode);
          
          try {
            const data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
            console.log('解析后的上传响应:', data);
            
            if (res.statusCode === 200 && data.code === 200) {
              let imageUrl = '';
              
              // 处理不同的响应格式
              if (data.data && data.data.url) {
                imageUrl = data.data.url;
              } else if (data.data) {
                imageUrl = data.data;
              } else if (data.url) {
                imageUrl = data.url;
              }
              
              if (imageUrl) {
                // 确保返回完整的URL
                if (!imageUrl.startsWith('http') && !imageUrl.startsWith('/')) {
                  imageUrl = this.globalData.baseUrl + '/' + imageUrl;
                }
                
                console.log('上传成功，图片URL:', imageUrl);
                resolve(imageUrl);
              } else {
                console.error('上传响应中没有找到图片URL');
                reject(new Error('上传响应格式错误'));
              }
            } else {
              const errorMsg = data.message || '上传失败';
              console.error('上传失败:', errorMsg);
              reject(new Error(errorMsg));
            }
          } catch (error) {
            console.error('解析上传响应失败:', error, '原始响应:', res.data);
            reject(error);
          }
        },
        fail: (err) => {
          console.error('上传图片请求失败:', err);
          reject(err);
        }
      });
    });
  },

  // 批量上传图片
  async uploadImages(tempFilePaths, type = 'cat_image') {
    console.log('批量上传图片，数量:', tempFilePaths.length);
    
    const uploadedUrls = [];
    
    for (let i = 0; i < tempFilePaths.length; i++) {
      const tempFilePath = tempFilePaths[i];
      try {
        console.log(`上传第 ${i + 1} 张图片...`);
        const url = await this.uploadImage(tempFilePath, type);
        uploadedUrls.push(url);
        console.log(`第 ${i + 1} 张图片上传成功:`, url);
      } catch (error) {
        console.error(`第 ${i + 1} 张图片上传失败:`, error);
        // 继续上传其他图片
      }
    }
    
    console.log('批量上传完成，成功上传:', uploadedUrls.length, '张');
    return uploadedUrls;
  },

  // 🔥 新增：清空图片缓存（在小程序热加载后调用）
  clearImageCache() {
    console.log('清空图片缓存...');
    try {
      // 清除所有本地图片缓存
      wx.clearStorageSync();
      
      // 重新恢复登录状态
      this.restoreLoginState();
      
      console.log('图片缓存已清空，重新加载图片');
    } catch (error) {
      console.error('清空图片缓存失败:', error);
    }
  }
});