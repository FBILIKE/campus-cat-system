// pages/adoption/my/my.js - 完整修复版
const app = getApp();

Page({
  data: {
    applications: [],
    loading: false,
    currentTab: 'all',
    page: 1,
    pageSize: 20,
    hasMore: true,
    userId: null,
    userRole: null,
    
    // 移除show_all参数，普通用户永远只看自己
    showAll: false,
    
    // 调试信息
    debugInfo: '',
    
    statusMap: {
      'pending': { text: '待审核', color: '#FF9800' },
      'reviewing': { text: '审核中', color: '#2196F3' },
      'approved': { text: '已通过', color: '#4CAF50' },
      'rejected': { text: '已拒绝', color: '#F44336' },
      'completed': { text: '已完成', color: '#757575' }
    }
  },

  onLoad() {
    console.log('我的领养页面加载');
    this.initUserData();
    this.loadApplications(true);
  },

  onShow() {
    if (this.data.userId) {
      this.loadApplications(true);
    }
  },

  initUserData() {
    const userInfo = app.globalData.userInfo;
    if (!userInfo || !userInfo.id) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      });
      setTimeout(() => {
        wx.switchTab({ url: '/pages/index/index' });
      }, 1500);
      return;
    }
    
    this.setData({ 
      userId: userInfo.id,
      userRole: userInfo.role,
      debugInfo: `用户ID: ${userInfo.id}, 角色: ${userInfo.role}`
    });
  },

  async loadApplications(refresh = false) {
    if (this.data.loading) return;
    
    this.setData({ 
      loading: true,
      debugInfo: '正在加载领养申请...'
    });
    
    try {
      if (refresh) {
        this.setData({ 
          page: 1, 
          applications: [], 
          hasMore: true 
        });
      }

      // 🔥 关键修复：show_all=false，只看自己的申请
      const params = {
        page: this.data.page,
        page_size: this.data.pageSize,
        show_all: false, // 重要：只看自己的
        _t: Date.now()
      };

      // 根据当前标签添加状态筛选
      const currentTab = this.data.currentTab;
      if (currentTab !== 'all') {
        params.status = currentTab;
      }

      console.log('📤 我的领养请求参数:', params);
      
      const res = await app.request({
        url: '/api/miniapp/adoption-applications',
        method: 'GET',
        data: params
      });
      
      console.log('📥 我的领养接口响应:', res);
      
      if (res.code === 200) {
        const applications = res.data.list || [];
        const total = res.data.total || 0;
        
        console.log('我的申请数量:', applications.length);
        this.setData({ 
          debugInfo: `获取到 ${applications.length} 条我的申请`,
          userRole: res.data.user_role || this.data.userRole
        });
        
        // 处理数据
        const processedApplications = this.processApplications(applications);
        
        const allApplications = refresh ? 
          processedApplications : 
          [...this.data.applications, ...processedApplications];
        
        this.setData({
          applications: allApplications,
          loading: false,
          hasMore: allApplications.length < total,
          page: this.data.page + 1,
          debugInfo: `${this.getTabName(currentTab)}: ${allApplications.length} 条`
        });
        
        if (refresh) {
          wx.stopPullDownRefresh();
        }
        
        // 如果没有数据，给出提示
        if (allApplications.length === 0) {
          wx.showToast({
            title: this.data.currentTab === 'all' ? 
              '您还没有领养申请' : 
              `没有${this.getTabName(currentTab)}的申请`,
            icon: 'none',
            duration: 2000
          });
        }
      } else {
        throw new Error(res.message || '加载失败');
      }
      
    } catch (error) {
      console.error('❌ 我的领养加载失败:', error);
      this.setData({ 
        loading: false,
        debugInfo: '加载失败: ' + error.message
      });
      
      wx.showToast({
        title: error.message || '加载失败',
        icon: 'none'
      });
      
      if (refresh) {
        wx.stopPullDownRefresh();
      }
    }
  },

  // 处理申请数据
  processApplications(applications) {
    return applications.map(app => {
      // 处理证明照片
      if (app.proof_photos && typeof app.proof_photos === 'string') {
        try {
          app.proof_photos = JSON.parse(app.proof_photos);
        } catch (e) {
          console.error('解析证明照片失败:', e);
          app.proof_photos = [];
        }
      } else {
        app.proof_photos = [];
      }
      
      // 添加状态显示
      const statusInfo = this.data.statusMap[app.status] || { text: app.status, color: '#999' };
      app.status_text = statusInfo.text;
      app.status_color = statusInfo.color;
      
      // 格式化时间
      if (app.created_at) {
        app.created_at_text = this.formatTime(app.created_at);
      } else {
        app.created_at_text = '未知时间';
      }
      
      // 确保猫咪信息
      if (!app.cat_name) {
        app.cat_name = app.cat?.name || '未命名猫咪';
      }
      
      if (!app.cat_avatar) {
        app.cat_avatar = app.cat?.avatar || '/images/default-cat.jpg';
      }
      
      return app;
    });
  },

  // 切换标签页
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    console.log('切换标签:', tab, '当前:', this.data.currentTab);
    
    if (this.data.currentTab === tab) return;
    
    this.setData({
      currentTab: tab,
      applications: [],
      page: 1,
      hasMore: true,
      debugInfo: `切换到${this.getTabName(tab)}`
    }, () => {
      this.loadApplications(true);
    });
  },

  // 获取标签名称
  getTabName(tab) {
    const names = {
      'all': '全部',
      'pending': '待审核',
      'reviewing': '审核中',
      'approved': '已通过',
      'rejected': '已拒绝'
    };
    return names[tab] || tab;
  },

  // 查看申请详情
  viewApplicationDetail(e) {
    const appId = e.currentTarget.dataset.id;
    console.log('查看申请详情:', appId);
    
    const application = this.data.applications.find(app => app.id == appId);
    
    if (!application) {
      wx.showToast({
        title: '申请信息不存在',
        icon: 'none'
      });
      return;
    }
    
    wx.navigateTo({
      url: `/pages/adoption/detail/detail?id=${appId}`
    });
  },

  // 提交反馈
  submitFeedback(e) {
    const appId = e.currentTarget.dataset.id;
    console.log('提交反馈，申请ID:', appId);
    
    const application = this.data.applications.find(app => app.id == appId);
    
    if (!application) {
      wx.showToast({
        title: '申请信息不存在',
        icon: 'none'
      });
      return;
    }
    
    // 只有已通过的申请才能提交反馈
    if (application.status !== 'approved') {
      wx.showToast({
        title: '只有已通过的申请才能提交反馈',
        icon: 'none'
      });
      return;
    }
    
    wx.navigateTo({
      url: `/pages/adoption/feedback/feedback?adoption_id=${appId}&cat_id=${application.cat_id}`
    });
  },

  // 格式化时间
  formatTime(timestamp) {
    if (!timestamp) return '';
    try {
      const date = new Date(timestamp);
      const now = new Date();
      const diff = now - date;
      
      if (isNaN(diff)) {
        if (typeof timestamp === 'string' && timestamp.includes('-')) {
          const parts = timestamp.split(' ')[0].split('-');
          if (parts.length === 3) {
            return `${parts[1]}月${parts[2]}日`;
          }
        }
        return '未知时间';
      }
      
      if (diff < 60000) return '刚刚';
      if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
      if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
      if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;
      
      return `${date.getMonth() + 1}月${date.getDate()}日`;
    } catch (error) {
      console.error('时间格式化错误:', error, timestamp);
      return '未知时间';
    }
  },

  // 🔥 调试方法：手动检查数据
  async debugCheckData() {
    wx.showLoading({ title: '检查中...' });
    
    try {
      // 获取所有数据
      const res = await app.request({
        url: '/api/miniapp/adoption-applications',
        method: 'GET',
        data: { page: 1, page_size: 100 }
      });
      
      wx.hideLoading();
      
      if (res.code === 200) {
        const allData = res.data.list || [];
        const myData = allData.filter(app => 
          app.user_id && app.user_id.toString() === this.data.userId.toString()
        );
        
        let content = `数据库总数据: ${allData.length} 条\n`;
        content += `我的数据: ${myData.length} 条\n\n`;
        
        myData.forEach((app, index) => {
          content += `${index + 1}. ID:${app.id}, 猫咪:${app.cat_name}, 状态:${app.status}\n`;
        });
        
        if (myData.length === 0) {
          content += '\n⚠️ 未找到您的申请记录';
        }
        
        wx.showModal({
          title: '数据检查结果',
          content: content,
          showCancel: false
        });
      }
    } catch (error) {
      wx.hideLoading();
      wx.showToast({
        title: '检查失败',
        icon: 'error'
      });
    }
  },

  // 🔥 调试方法：测试我的申请API
  async testMyApplicationsAPI() {
    wx.showLoading({ title: '测试中...' });
    
    try {
      // 测试不同的API
      const testAPIs = [
        { name: 'adoption-applications', url: '/api/miniapp/adoption-applications' },
        { name: 'my-adoptions', url: '/api/miniapp/my-adoptions' },
        { name: 'user-applications', url: `/api/miniapp/users/${this.data.userId}/applications` }
      ];
      
      let results = '';
      
      for (const api of testAPIs) {
        try {
          const res = await app.request({
            url: api.url,
            method: 'GET',
            data: { page: 1, page_size: 10 }
          });
          
          results += `${api.name}: ${res.code === 200 ? '成功' : '失败'}`;
          if (res.code === 200) {
            results += ` (${res.data?.list?.length || 0}条)\n`;
          } else {
            results += ` (${res.message})\n`;
          }
        } catch (error) {
          results += `${api.name}: 错误 (${error.message})\n`;
        }
      }
      
      wx.hideLoading();
      
      wx.showModal({
        title: 'API测试结果',
        content: results,
        showCancel: false
      });
      
    } catch (error) {
      wx.hideLoading();
      wx.showToast({
        title: '测试失败',
        icon: 'error'
      });
    }
  },

  // 下拉刷新
  onPullDownRefresh() {
    console.log('下拉刷新');
    this.loadApplications(true);
  },

  // 上拉加载更多
  onReachBottom() {
    console.log('上拉加载更多');
    if (this.data.hasMore && !this.data.loading) {
      this.loadApplications();
    }
  },

  // 去猫咪列表
  goToCatsList() {
    wx.switchTab({
      url: '/pages/cats/list/list'
    });
  }
});