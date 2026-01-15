// pages/index/index.js - 保持原样
const app = getApp();

Page({
  data: {
    userInfo: null,
    roleName: '',
    
    banners: [
      { 
        id: 1, 
        image: '/images/banner1.jpg',
        title: '关爱校园流浪猫' 
      },
      { 
        id: 2, 
        image: '/images/banner2.jpg',
        title: '领养代替购买' 
      },
      { 
        id: 3, 
        image: '/images/banner3.jpg',
        title: '科学救助指南' 
      }
    ],
    currentBanner: 0,
    
    todayCats: [],
    notifications: [],
    posts: [],
    quickActions: [],
    
    stats: {
      favoritesCount: 0,
      postsCount: 0,
      rescueApplications: 0,
      adoptionApplications: 0
    },
    
    loading: true,
    loadError: false,
    errorMessage: ''
  },

  onLoad() {
    console.log('🏠 index 页面 onLoad');
    
    // 添加调试按钮（测试用）
    if (getApp().globalData.systemInfo.platform === 'devtools') {
        this.setData({
            showDebug: true
        });
    }
  },
  
  // 添加调试函数
  onDebugTap() {
    console.log('🔍 当前页面状态:', {
        userInfo: this.data.userInfo,
        stats: this.data.stats,
        loading: this.data.loading,
        todayCats: this.data.todayCats,
        notifications: this.data.notifications,
        posts: this.data.posts
    });
    
    // 手动重新加载数据
    this.checkLoginStatus();
  },

  onShow() {
    // 检查登录状态
    this.checkLoginStatus();
  },

  onPullDownRefresh() {
    this.loadHomeData().then(() => {
      wx.stopPullDownRefresh();
    });
  },

  checkLoginStatus() {
    const token = wx.getStorageSync('token');
    const userInfo = wx.getStorageSync('userInfo');
    
    if (!token || !userInfo) {
        console.log('未登录，跳转到登录页');
        wx.redirectTo({
            url: '/pages/login/login'
        });
        return;
    }
    
    console.log('已登录，用户信息:', userInfo);
    
    // 更新全局数据
    app.globalData.token = token;
    app.globalData.userInfo = userInfo;
    
    // 立即更新界面
    this.setData({
        userInfo: userInfo,
        roleName: app.getRoleDisplayName(userInfo.role)
    }, () => {
        console.log('用户信息已更新到界面');
        
        // 设置快速操作
        this.setQuickActions();
        
        // 加载统计数据
        this.loadUserStats().then(() => {
            console.log('统计数据加载完成');
            // 加载其他数据
            return this.loadHomeData();
        }).then(() => {
            console.log('所有数据加载完成');
        }).catch(error => {
            console.error('数据加载失败:', error);
        });
    });
  },

  async loadUserStats() {
    console.log('🎯 loadUserStats 开始执行');
    
    try {
        const token = wx.getStorageSync('token');
        if (!token) {
            console.log('没有token，跳过统计数据加载');
            this.setData({
                stats: {
                    favoritesCount: 0,
                    postsCount: 0,
                    rescueApplications: 0,
                    adoptionApplications: 0
                },
                loading: false
            });
            return;
        }

        console.log('📊 开始加载用户统计数据...');
        
        // 添加加载状态
        this.setData({ loading: true });
        
        const res = await app.request({
            url: '/api/miniapp/users/stats',
            method: 'GET'
        });
        
        console.log('📊 用户统计数据响应:', res);
        
        if (res.code === 200) {
            // 确保数据格式正确
            const statsData = res.data || {};
            console.log('📊 统计数据内容:', statsData);
            
            this.setData({
                stats: {
                    favoritesCount: statsData.favoritesCount || 0,
                    postsCount: statsData.postsCount || 0,
                    rescueApplications: statsData.rescueApplications || 0,
                    adoptionApplications: statsData.adoptionApplications || 0
                },
                loading: false
            }, () => {
                console.log('✅ 统计数据已更新到界面');
                console.log('当前统计数据显示:', this.data.stats);
            });
        } else {
            console.error('❌ 获取统计数据失败:', res.message);
            this.useMockStats();
        }
    } catch (error) {
        console.error('❌ 加载用户统计数据失败:', error);
        this.useMockStats();
    }
  },

  useMockStats() {
    console.log('🎨 使用模拟统计数据');
    this.setData({
        stats: {
            favoritesCount: 5,
            postsCount: 3,
            rescueApplications: 2,
            adoptionApplications: 1
        },
        loading: false
    }, () => {
        console.log('🎨 模拟数据已设置');
    });
  },

  setQuickActions() {
    const userInfo = this.data.userInfo;
    if (!userInfo) return;
    
    const role = userInfo.role;
    const actions = [];
    
    // 基础功能
    actions.push(
      { 
        id: 'cats', 
        name: '萌猫库', 
        icon: '/images/tab/cat.png', 
        page: '/pages/cats/list/list', 
        color: '#ff6b6b' 
      },
      { 
        id: 'posts', 
        name: '社区动态', 
        icon: '/images/tab/post.png', 
        page: '/pages/posts/list/list', 
        color: '#3498db' 
      }
    );
    
    // 登录用户功能
    if (role === 'student' || role === 'team_member' || role === 'team_leader' || role === 'admin') {
      actions.push(
        { 
          id: 'rescue-apply', 
          name: '申请救助', 
          icon: '/images/icon-rescue.png', 
          page: '/pages/rescue/apply/apply', 
          color: '#e74c3c' 
        }
      );
    }
    
    // 队员、队长、管理员功能
    if (role === 'team_member' || role === 'team_leader' || role === 'admin') {
      actions.push(
        { 
          id: 'create-post', 
          name: '发布动态', 
          icon: '/images/icon-create.png', 
          page: '/pages/posts/create/create', 
          color: '#9b59b6' 
        },
        { 
          id: 'rescue-tasks', 
          name: '救助任务', 
          icon: '/images/icon-task.png', 
          page: '/pages/rescue/tasks/tasks', 
          color: '#f39c12' 
        }
      );
    }
    
    // 队长和管理员功能
    if (role === 'team_leader' || role === 'admin') {
      actions.push(
        { 
          id: 'assign-task', 
          name: '分配任务', 
          icon: '/images/icon-assign.png', 
          page: '/pages/tasks/assign/assign', 
          color: '#1abc9c' 
        },
        { 
          id: 'create-cat', 
          name: '添加猫咪', 
          icon: '/images/icon-add-cat.png', 
          page: '/pages/cats/create/create', 
          color: '#27ae60' 
        }
      );
    }
    
    this.setData({
      quickActions: actions.slice(0, 8)
    });
  },

  async loadHomeData() {
    console.log('🏠 loadHomeData 开始执行');
    
    // 如果已经在加载中，直接返回
    if (this.data.loading) {
        console.log('⏳ 已经在加载中，跳过');
        return;
    }

    this.setData({ 
        loading: true,
        loadError: false,
        errorMessage: ''
    });

    console.log('⏳ 显示加载动画');
    wx.showLoading({
        title: '加载中...',
        mask: true
    });

    try {
        // 并行加载数据（使用更可靠的方法）
        console.log('🔄 开始并行加载数据');
        
        const [catsData, notificationsData, postsData] = await Promise.allSettled([
            this.loadCatsData(),
            this.loadNotificationsData(),
            this.loadPostsData()
        ]);

        console.log('✅ 所有数据加载完成:', {
            cats: catsData.status,
            notifications: notificationsData.status,
            posts: postsData.status
        });

        // 处理数据
        const todayCats = catsData.status === 'fulfilled' ? catsData.value : [];
        const notifications = notificationsData.status === 'fulfilled' ? notificationsData.value : [];
        const posts = postsData.status === 'fulfilled' ? postsData.value : [];

        this.setData({
            todayCats: todayCats,
            notifications: notifications,
            posts: posts,
            loading: false
        }, () => {
            console.log('✅ 首页数据已更新到界面');
            console.log('猫咪数量:', todayCats.length);
            console.log('通知数量:', notifications.length);
            console.log('动态数量:', posts.length);
        });
        
        wx.hideLoading();
        
    } catch (error) {
        console.error('❌ 加载首页数据失败:', error);
        
        this.setData({
            loading: false,
            loadError: true,
            errorMessage: error.message || '加载数据失败'
        });
        
        wx.hideLoading();
        wx.showToast({
            title: '加载失败',
            icon: 'error',
            duration: 2000
        });
    }
  },

  // index.js 中的 loadCatsData 函数 - 修复版
async loadCatsData() {
  try {
      const res = await app.request({
          url: '/api/miniapp/cats',
          method: 'GET',
          data: {
              page: 1,
              pageSize: 6
          }
      });
      
      console.log('首页猫咪数据响应:', res);
      
      if (res.code === 200) {
          // 处理不同格式的响应
          let cats = [];
          if (res.data && res.data.list) {
              cats = res.data.list;
          } else if (Array.isArray(res.data)) {
              cats = res.data;
          }
          
          console.log(`首页获取到 ${cats.length} 只猫咪`);
          
          // 🔥 关键修复：使用与列表页相同的方式处理图片
          const processedCats = cats.map(cat => {
              // 处理头像URL - 使用与列表页相同的逻辑
              let avatarUrl = cat.avatar_url || '';
              
              // 使用 app.getSafeImageUrl 方法（如果存在）
              if (app.getSafeImageUrl) {
                  avatarUrl = app.getSafeImageUrl(avatarUrl);
              } else if (avatarUrl && !avatarUrl.startsWith('http') && !avatarUrl.startsWith('/images/')) {
                  // 简单的URL处理
                  const baseUrl = app.globalData.baseUrl || 'http://localhost:3000';
                  avatarUrl = baseUrl + (avatarUrl.startsWith('/') ? avatarUrl : '/' + avatarUrl);
              }
              
              // 处理照片数组（如果有的话）
              let photos = [];
              if (cat.photos) {
                  try {
                      if (typeof cat.photos === 'string') {
                          photos = JSON.parse(cat.photos);
                      } else if (Array.isArray(cat.photos)) {
                          photos = cat.photos;
                      }
                      
                      // 确保所有照片都有完整的URL
                      photos = photos.map(photo => {
                          if (app.getSafeImageUrl) {
                              return app.getSafeImageUrl(photo);
                          }
                          // 简单的URL处理
                          if (photo && !photo.startsWith('http') && !photo.startsWith('/images/')) {
                              return (app.globalData.baseUrl || 'http://localhost:3000') + 
                                     (photo.startsWith('/') ? photo : '/' + photo);
                          }
                          return photo;
                      });
                  } catch (e) {
                      console.error('首页解析猫咪照片数据失败:', e);
                      photos = [];
                  }
              }
              
              // 如果没有头像但有照片，使用第一张照片作为头像
              let finalAvatarUrl = avatarUrl;
              if ((!finalAvatarUrl || finalAvatarUrl.includes('default-cat.jpg')) && photos.length > 0) {
                  finalAvatarUrl = photos[0];
              }
              
              // 确保最终URL有效，避免临时文件
              if (!finalAvatarUrl || 
                  finalAvatarUrl.includes('__tmp__') || 
                  finalAvatarUrl.startsWith('wxfile://') ||
                  finalAvatarUrl.includes('localhost') && finalAvatarUrl.startsWith('http://')) {
                  // 生产环境使用HTTPS，开发环境使用占位图或本地图片
                  if (app.globalData.systemInfo.platform !== 'devtools') {
                      // 生产环境使用占位图
                      finalAvatarUrl = 'https://images.unsplash.com/photo-1514888286974-6d03bde4ba4f?w=300&h=200&fit=crop';
                  } else {
                      // 开发环境使用本地图片
                      finalAvatarUrl = '/images/default-cat.jpg';
                  }
              }
              
              return {
                  ...cat,
                  avatar_url: finalAvatarUrl,
                  photos: photos,
                  // 添加显示文本
                  current_status_text: app.getStatusText ? 
                      app.getStatusText(cat.current_status, 'current_status') : 
                      (cat.current_status || '未知'),
                  health_status_text: app.getStatusText ? 
                      app.getStatusText(cat.health_status, 'health_status') : 
                      (cat.health_status || '未知'),
                  adoption_status_text: app.getStatusText ? 
                      app.getStatusText(cat.adoption_status, 'adoption_status') : 
                      (cat.adoption_status || '未知')
              };
          }).slice(0, 6); // 限制最多显示6只猫咪
          
          console.log('首页处理后的猫咪数据:', processedCats);
          return processedCats;
      }
      console.log('首页猫咪数据响应code不为200:', res);
      return [];
  } catch (error) {
      console.error('首页加载猫咪数据失败:', error);
      return [];
  }
},
  async loadNotificationsData() {
    try {
      const token = wx.getStorageSync('token');
      if (!token) return [];
      
      const res = await app.request({
        url: '/api/miniapp/notifications/user',
        method: 'GET',
        data: { 
          limit: 3
        }
      });
      
      console.log('通知数据响应:', res);
      
      if (res.code === 200) {
        if (res.data && res.data.notifications) {
          return res.data.notifications;
        } else if (Array.isArray(res.data)) {
          return res.data;
        }
      }
      return [];
    } catch (error) {
      console.error('加载通知数据失败:', error);
      return [];
    }
  },

  async loadPostsData() {
    try {
      const res = await app.request({
        url: '/api/miniapp/posts/home',
        method: 'GET',
        data: {
          limit: 3
        }
      });
      
      console.log('动态数据响应:', res);
      
      if (res.code === 200) {
        let posts = [];
        if (res.data && res.data.posts) {
          posts = res.data.posts;
        } else if (Array.isArray(res.data)) {
          posts = res.data;
        }
        
        // 处理照片
        return posts.map(post => {
          // 处理照片JSON
          if (post.photos && typeof post.photos === 'string') {
            try {
              post.photos = JSON.parse(post.photos);
            } catch (e) {
              post.photos = [];
            }
          }
          
          // 安全头像
          if (post.user_avatar) {
            post.user_avatar = app.getSafeAvatarUrl(post.user_avatar);
          }
          
          return post;
        });
      }
      return [];
    } catch (error) {
      console.error('加载动态数据失败:', error);
      return [];
    }
  },

  // 事件处理函数
  onBannerChange(e) {
    this.setData({ currentBanner: e.detail.current });
  },

  onCatTap(e) {
    const catId = e.currentTarget.dataset.id;
    if (!catId) return;
    
    wx.navigateTo({
      url: `/pages/cats/detail/detail?id=${catId}`
    });
  },

  onNotificationTap() {
    wx.navigateTo({
      url: '/pages/notifications/list/list'
    });
  },

  onPostTap(e) {
    const postId = e.currentTarget.dataset.id;
    if (!postId) return;
    
    wx.navigateTo({
      url: `/pages/posts/detail/detail?id=${postId}`
    });
  },

  onSearchTap() {
    wx.navigateTo({
      url: '/pages/search/search'
    });
  },

  onAvatarTap() {
    wx.switchTab({
      url: '/pages/profile/profile'
    });
  },

  onStatTap(e) {
    const type = e.currentTarget.dataset.type;
    const pageMap = {
      favorites: '/pages/cats/favorites/favorites',
      posts: '/pages/posts/list/list',
      rescue: '/pages/rescue/list/list',
      adoption: '/pages/adoption/my/my'
    };
    
    const targetPage = pageMap[type];
    if (targetPage) {
      wx.navigateTo({
        url: targetPage
      });
    }
  },

  onQuickActionTap(e) {
    const page = e.currentTarget.dataset.page;
    if (!page) return;
    
    console.log('🎯 点击快速入口:', page);
    
    // 获取应用实例
    const app = getApp();
    
    // 检查权限
    const pagePath = page.split('?')[0];
    const hasPermission = app.checkPagePermission(pagePath);
    
    if (!hasPermission) {
      if (!app.globalData.token) {
        app.showLoginModal();
      } else {
        wx.showToast({
          title: '🚫 权限不足',
          icon: 'error'
        });
      }
      return;
    }
    
    // 🔥 特殊处理：为分配任务页面传递参数
    if (pagePath === '/pages/tasks/assign/assign') {
      console.log('📋 跳转到分配任务页面');
      
      // 检查当前是否有待分配的救助申请
      wx.showLoading({ title: '⏳ 检查待分配任务...' });
      
      // 尝试获取待处理的救助申请
      app.request({
        url: '/api/miniapp/rescue-applications?status=pending&limit=1'
      }).then(res => {
        wx.hideLoading();
        
        let finalUrl = page;
        
        // 如果有待处理的救助申请，携带第一个申请的信息
        if (res.data && res.data.list && res.data.list.length > 0) {
          const rescue = res.data.list[0];
          console.log('🆘 发现待处理救助申请:', rescue);
          
          const params = new URLSearchParams();
          params.append('rescueId', rescue.id);
          if (rescue.cat_name) params.append('catName', rescue.cat_name);
          if (rescue.location) params.append('location', rescue.location);
          if (rescue.urgency_level) params.append('urgency_level', rescue.urgency_level);
          
          finalUrl = `${page}?${params.toString()}`;
          console.log('📦 携带救助申请信息跳转:', finalUrl);
        } else {
          console.log('📭 没有待处理的救助申请，直接跳转');
          
          // 或者尝试获取待分配的任务
          app.request({
            url: '/api/miniapp/tasks?status=pending&assigned_to=null&limit=1'
          }).then(taskRes => {
            if (taskRes.data && taskRes.data.list && taskRes.data.list.length > 0) {
              const task = taskRes.data.list[0];
              const params = new URLSearchParams();
              params.append('taskId', task.id);
              finalUrl = `${page}?${params.toString()}`;
              console.log('📋 携带任务信息跳转:', finalUrl);
            }
          }).catch(() => {
            // 忽略错误，使用默认URL
          });
        }
        
        // 执行跳转
        setTimeout(() => {
          wx.navigateTo({
            url: finalUrl
          });
        }, 100);
        
      }).catch(err => {
        wx.hideLoading();
        console.error('❌ 检查待分配任务失败:', err);
        
        // 仍然跳转，但没有参数
        wx.navigateTo({
          url: page
        });
      });
      
      return;
    }
    
    // 其他页面的跳转逻辑
    const tabPages = [
      '/pages/index/index',
      '/pages/cats/list/list', 
      '/pages/posts/list/list',
      '/pages/profile/profile',
      '/pages/tasks/list/list' // 添加任务列表为tab页面
    ];
    
    if (tabPages.includes(pagePath)) {
      console.log('🔁 切换到标签页:', pagePath);
      wx.switchTab({
        url: page
      });
    } else {
      console.log('➡️ 导航到页面:', pagePath);
      wx.navigateTo({
        url: page
      });
    }
  },

  onRetry() {
    this.loadHomeData();
  },

  formatTime(time) {
    return app.formatTime(time);
  }
});