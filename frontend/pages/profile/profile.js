// pages/profile/profile.js - 支持JSON格式头像显示
const app = getApp();

Page({
  data: {
    userInfo: null,
    userRole: 'student',
    roleName: '',
    // 🔥 改为数组格式
    userAvatars: ['/images/default-avatar.png'],
    currentAvatarIndex: 0,
    unreadCount: 0,
    loading: false,
    favoritesCount: 0,
    adoptionsCount: 0,
    feedbacksCount: 0,
    rescueAppsCount: 0,
    pendingReviewsCount: 0,
    canReviewAdoptions: false,
    canTrackAdoptions: false
  },

  onLoad() {
    console.log('个人中心页面加载');
  },

  onShow() {
    console.log('个人中心页面显示');
    this.loadUserData();
  },

  async loadUserData() {
    try {
      this.setData({ loading: true });
      
      // 检查登录状态
      if (!app.globalData.token) {
        wx.redirectTo({ url: '/pages/login/login' });
        return;
      }
      
      // 加载用户信息
      try {
        const res = await app.request({
          url: '/api/miniapp/users/profile',
          method: 'GET',
          hasToken: true
        });
        
        if (res.code === 200 && res.data) {
          this.updateUserInfo(res.data);
        } else {
          this.updateUserInfo(app.globalData.userInfo);
        }
      } catch (error) {
        console.warn('获取用户信息失败，使用本地数据:', error);
        this.updateUserInfo(app.globalData.userInfo);
      }
      
    } catch (error) {
      console.error('加载用户数据失败:', error);
      wx.showToast({
        title: '加载失败',
        icon: 'error'
      });
    } finally {
      this.setData({ loading: false });
    }
  },

  // 🔥 修改：更新用户信息 - 支持JSON格式头像
  updateUserInfo(userInfo) {
    if (!userInfo) return;
    
    console.log('更新用户信息:', userInfo);
    console.log('原始头像数据:', userInfo.avatar_url);
    
    // 🔥 处理头像数据：支持字符串和JSON格式
    let avatarArray = ['/images/default-avatar.png'];
    let displayAvatars = ['/images/default-avatar.png'];
    
    if (userInfo.avatar_url) {
      try {
        // 尝试解析为JSON数组
        if (userInfo.avatar_url.startsWith('[')) {
          avatarArray = JSON.parse(userInfo.avatar_url);
        } else if (userInfo.avatar_url.startsWith('/')) {
          // 如果是单个路径，转换为数组
          avatarArray = [userInfo.avatar_url];
        }
      } catch (e) {
        console.log('头像数据解析失败，使用默认:', e);
        avatarArray = ['/images/default-avatar.png'];
      }
      
      // 🔥 转换头像URL为可显示的完整URL
      displayAvatars = avatarArray.map(avatar => {
        if (avatar === '/images/default-avatar.png' || !avatar) {
          return '/images/default-avatar.png';
        }
        // 如果是相对路径，拼接完整URL（添加时间戳防止缓存）
        if (avatar.startsWith('/uploads/')) {
          return app.globalData.baseUrl + avatar + '?t=' + Date.now();
        }
        return avatar;
      });
    }
    
    console.log('处理后的头像数组:', displayAvatars);
    
    // 检查权限
    const canReviewAdoptions = app.hasPermission ? app.hasPermission('canReviewAdoption') : false;
    const canTrackAdoptions = app.hasPermission ? app.hasPermission('canTrackAdoption') : false;
    
    this.setData({
      userInfo: userInfo,
      userRole: userInfo.role || 'student',
      roleName: app.getRoleDisplayName ? app.getRoleDisplayName(userInfo.role) : (userInfo.role || '学生'),
      userAvatars: displayAvatars,
      canReviewAdoptions: canReviewAdoptions,
      canTrackAdoptions: canTrackAdoptions
    });
    
    // 更新全局数据
    app.globalData.userInfo = userInfo;
    wx.setStorageSync('userInfo', userInfo);
  },

  // 🔥 新增：头像滑动切换
  onAvatarSwiperChange(e) {
    const current = e.detail.current;
    this.setData({
      currentAvatarIndex: current
    });
  },

  // 🔥 新增：预览头像
  previewAvatar() {
    const urls = this.data.userAvatars;
    
    if (urls.length === 0 || (urls.length === 1 && urls[0] === '/images/default-avatar.png')) {
      return;
    }
    
    wx.previewImage({
      current: urls[this.data.currentAvatarIndex],
      urls: urls
    });
  },

  // 🔥 修改：头像加载错误处理
  onAvatarError(e) {
    console.log('头像加载失败:', e.detail);
    const index = e.currentTarget.dataset.index || 0;
    
    const userAvatars = [...this.data.userAvatars];
    userAvatars[index] = '/images/default-avatar.png';
    
    this.setData({ userAvatars });
  },

  // 其他方法保持不变...
  goToMyRescueApplications() {
    wx.navigateTo({
      url: '/pages/rescue/my/list/list'
    });
  },

  goToRescueApply() {
    wx.navigateTo({
      url: '/pages/rescue/apply/apply'
    });
  },

  goToMyFeedbacks() {
    wx.navigateTo({
      url: '/pages/adoption/my-feedback/list/list'
    });
  },

  goToMyAdoptions() {
    wx.navigateTo({
      url: '/pages/adoption/my/my'
    });
  },

  goToReviewAdoptions() {
    if (!this.data.canReviewAdoptions) {
      wx.showToast({
        title: '需要队长或管理员权限',
        icon: 'error'
      });
      return;
    }
    
    wx.navigateTo({
      url: '/pages/adoption/review/review'
    });
  },

  goToTrackAdoptions() {
    if (!this.data.canTrackAdoptions) {
      wx.showToast({
        title: '需要队长或管理员权限',
        icon: 'error'
      });
      return;
    }
    
    wx.navigateTo({
      url: '/pages/adoption/track/track'
    });
  },

  viewFavorites() {
    wx.navigateTo({
      url: '/pages/cats/favorites/favorites'
    });
  },

  goToEditProfile() {
    wx.navigateTo({
      url: '/pages/profile/edit/edit'
    });
  },

  viewNotifications() {
    wx.navigateTo({
      url: '/pages/notifications/list/list'
    });
  },

  showAbout() {
    wx.showModal({
      title: '关于我们',
      content: '校园流浪猫管理系统 v1.0\n\n关爱流浪猫，共建和谐校园',
      showCancel: false,
      confirmText: '知道了'
    });
  },

  logout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync('token');
          wx.removeStorageSync('userInfo');
          app.globalData.token = null;
          app.globalData.userInfo = null;
          
          wx.showToast({
            title: '已退出',
            icon: 'success',
            success: () => {
              setTimeout(() => {
                wx.reLaunch({ url: '/pages/login/login' });
              }, 1500);
            }
          });
        }
      }
    });
  }
});