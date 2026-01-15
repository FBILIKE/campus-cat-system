// pages/rescue/list/list.js
const app = getApp();

Page({
  data: {
    applications: [],
    loading: false,
    hasMore: true,
    page: 1,
    pageSize: 10,
    currentTab: 'all', // all, pending, processing, assigned, completed, rejected
    userRole: 'student',
    showFilter: false,
    filterStatus: 'all',
    filterUrgency: 'all',
    
    statusMap: {
      'pending': { text: '待处理', color: '#FF9800' },
      'processing': { text: '处理中', color: '#2196F3' },
      'assigned': { text: '已分配', color: '#673AB7' },
      'completed': { text: '已完成', color: '#4CAF50' },
      'rejected': { text: '已拒绝', color: '#F44336' }
    },
    
    urgencyMap: {
      'low': { text: '低', color: '#4CAF50' },
      'medium': { text: '中', color: '#FF9800' },
      'high': { text: '高', color: '#F44336' }
    }
  },

  onLoad(options) {
    if (options && options.type === 'my') {
      this.setData({ currentTab: 'my' });
    }
    
    const userInfo = app.globalData.userInfo;
    if (userInfo) {
      this.setData({ userRole: userInfo.role });
    }
    
    this.loadApplications();
  },

  onShow() {
    this.loadApplications();
  },

  async loadApplications(refresh = false) {
    if (this.data.loading) return;
    
    this.setData({ loading: true });
    
    if (refresh) {
      this.setData({ page: 1, applications: [], hasMore: true });
    }

    try {
      const params = {
        page: this.data.page,
        page_size: this.data.pageSize
      };

      // 根据当前tab和用户角色设置参数
      if (this.data.currentTab === 'my') {
        // 我的申请
        params.my = true;
      } else if (this.data.currentTab !== 'all') {
        // 特定状态
        params.status = this.data.currentTab;
      }
      
      // 应用过滤器
      if (this.data.filterStatus !== 'all') {
        params.status = this.data.filterStatus;
      }
      if (this.data.filterUrgency !== 'all') {
        params.urgency_level = this.data.filterUrgency;
      }

      const res = await app.request({
        url: '/rescue-applications',
        method: 'GET',
        data: params
      });

      const newApplications = res.data.list || [];
      
      // 处理照片
      const applications = newApplications.map(app => {
        if (app.photos) {
          try {
            app.photos = JSON.parse(app.photos);
          } catch (e) {
            app.photos = [];
          }
        }
        
        // 格式化时间
        if (app.created_at) {
          const date = new Date(app.created_at * 1000);
          const now = new Date();
          const diff = now - date;
          
          if (diff < 60 * 1000) {
            app.timeText = '刚刚';
          } else if (diff < 60 * 60 * 1000) {
            const minutes = Math.floor(diff / (60 * 1000));
            app.timeText = `${minutes}分钟前`;
          } else if (diff < 24 * 60 * 60 * 1000) {
            const hours = Math.floor(diff / (60 * 60 * 1000));
            app.timeText = `${hours}小时前`;
          } else {
            const month = date.getMonth() + 1;
            const day = date.getDate();
            app.timeText = `${month}月${day}日`;
          }
        }
        
        return app;
      });

      const allApplications = refresh ? applications : [...this.data.applications, ...applications];
      
      this.setData({
        applications: allApplications,
        loading: false,
        hasMore: newApplications.length >= this.data.pageSize,
        page: this.data.page + 1
      });

      if (refresh) {
        wx.stopPullDownRefresh();
      }
      
    } catch (error) {
      console.error('加载救助申请失败:', error);
      this.setData({ loading: false });
      if (refresh) {
        wx.stopPullDownRefresh();
      }
    }
  },

  // 切换标签页
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    if (this.data.currentTab === tab) return;
    
    this.setData({
      currentTab: tab,
      filterStatus: 'all',
      filterUrgency: 'all',
      showFilter: false
    }, () => {
      this.loadApplications(true);
    });
  },

  // 查看详情
  viewApplicationDetail(e) {
    const appId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/rescue/detail/detail?id=${appId}`
    });
  },

  // 队员接取任务
  async acceptTask(e) {
    const appId = e.currentTarget.dataset.id;
    const index = e.currentTarget.dataset.index;
    
    wx.showModal({
      title: '确认接取',
      content: '确认接取这个救助任务吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await app.request({
              url: `/rescue-applications/${appId}/accept`,
              method: 'POST'
            });
            
            app.showSuccess('已接取任务');
            
            // 更新本地数据
            const applications = [...this.data.applications];
            applications[index].status = 'assigned';
            
            this.setData({ applications });
            
          } catch (error) {
            console.error('接取任务失败:', error);
            app.showError(error.message || '接取失败');
          }
        }
      }
    });
  },

  // 队员完成任务
  async completeTask(e) {
    const appId = e.currentTarget.dataset.id;
    const index = e.currentTarget.dataset.index;
    
    wx.showModal({
      title: '完成任务',
      content: '确认完成这个救助任务吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await app.request({
              url: `/rescue-applications/${appId}/complete`,
              method: 'POST'
            });
            
            app.showSuccess('任务已完成');
            
            // 更新本地数据
            const applications = [...this.data.applications];
            applications[index].status = 'completed';
            
            this.setData({ applications });
            
          } catch (error) {
            console.error('完成任务失败:', error);
            app.showError(error.message || '完成失败');
          }
        }
      }
    });
  },

  // 队长分配任务
  assignTask(e) {
    const appId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/rescue/assign/assign?id=${appId}`
    });
  },

  // 切换过滤器显示
  toggleFilter() {
    this.setData({
      showFilter: !this.data.showFilter
    });
  },

  // 选择状态过滤器
  selectStatusFilter(e) {
    const status = e.currentTarget.dataset.status;
    this.setData({
      filterStatus: status,
      showFilter: false
    }, () => {
      this.loadApplications(true);
    });
  },

  // 选择紧急程度过滤器
  selectUrgencyFilter(e) {
    const urgency = e.currentTarget.dataset.urgency;
    this.setData({
      filterUrgency: urgency,
      showFilter: false
    }, () => {
      this.loadApplications(true);
    });
  },

  // 重置过滤器
  resetFilter() {
    this.setData({
      filterStatus: 'all',
      filterUrgency: 'all',
      showFilter: false
    }, () => {
      this.loadApplications(true);
    });
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadApplications(true);
  },

  // 上拉加载更多
  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadApplications();
    }
  }
});