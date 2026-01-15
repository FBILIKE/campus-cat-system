// pages/adoption/review/review.js - 完整修复版
const app = getApp();

Page({
  data: {
    applications: [],
    loading: false,
    hasMore: true,
    page: 1,
    pageSize: 10,
    currentTab: 'pending',
    userRole: '',
    userId: '',
    
    // 重要：队长审核页面要看所有人
    showAll: true,
    
    // 调试相关
    debugMode: false,
    rawData: [],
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
    console.log('领养审核页面加载');
    
    const userInfo = app.globalData.userInfo;
    console.log('用户信息:', userInfo);
    
    // 检查权限
    if (userInfo && this.checkUserPermission(userInfo)) {
      this.setData({ 
        userRole: userInfo.role,
        userId: userInfo.id 
      });
      this.loadApplications(true);
    } else {
      wx.showModal({
        title: '权限不足',
        content: '此功能需要队长或管理员权限',
        showCancel: false,
        success: () => {
          wx.navigateBack();
        }
      });
    }
  },

  onShow() {
    if (this.data.userRole) {
      this.loadApplications(true);
    }
  },

  checkUserPermission(userInfo) {
    const allowedRoles = ['team_leader', 'admin', 'super_admin'];
    return allowedRoles.includes(userInfo.role);
  },

  async loadApplications(refresh = false) {
    if (this.data.loading) return;
    
    this.setData({ 
      loading: true,
      debugInfo: '正在加载审核数据...'
    });
    
    try {
      if (refresh) {
        this.setData({ 
          page: 1, 
          applications: [], 
          hasMore: true,
          rawData: []
        });
      }

      // 🔥 关键修复：show_all=true，队长查看所有人的申请
      const params = {
        page: this.data.page,
        page_size: this.data.pageSize,
        show_all: true, // 重要：查看所有人的申请
        _t: Date.now()
      };

      // 根据当前标签添加状态筛选
      const currentTab = this.data.currentTab;
      if (currentTab !== 'all') {
        params.status = currentTab;
      }

      console.log('📤 审核页面请求参数:', params);
      this.setData({ debugInfo: '请求参数: ' + JSON.stringify(params) });

      const res = await app.request({
        url: '/api/miniapp/adoption-applications',
        method: 'GET',
        data: params
      });

      console.log('📥 审核列表响应数据:', res);
      
      if (res.code === 200) {
        const applications = res.data.list || [];
        const total = res.data.total || 0;
        
        console.log('获取到数据条数:', applications.length);
        this.setData({ 
          rawData: applications,
          debugInfo: `获取到 ${applications.length} 条申请数据`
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
          debugInfo: `当前标签: ${currentTab}, 显示 ${allApplications.length} 条数据`
        });

        console.log('✅ 加载成功，显示:', allApplications.length, '条');
        
        if (refresh) {
          wx.stopPullDownRefresh();
        }
        
        // 如果没有数据，提示用户
        if (allApplications.length === 0) {
          wx.showToast({
            title: `暂无${this.getTabName(currentTab)}申请`,
            icon: 'none',
            duration: 2000
          });
        }
      } else {
        throw new Error(res.message || '加载失败');
      }
      
    } catch (error) {
      console.error('❌ 审核页面加载失败:', error);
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
      if (app.proof_photos) {
        try {
          app.proof_photos = typeof app.proof_photos === 'string' ? 
            JSON.parse(app.proof_photos) : app.proof_photos;
        } catch (e) {
          console.error('解析证明照片失败:', e);
          app.proof_photos = [];
        }
      } else {
        app.proof_photos = [];
      }
      
      // 格式化时间
      if (app.created_at) {
        app.created_at_text = this.formatTime(app.created_at);
      } else {
        app.created_at_text = '未知时间';
      }
      
      // 确保申请人信息存在
      if (!app.user_name) {
        app.user_name = app.nickname || app.username || `用户${app.user_id}`;
      }
      
      // 确保猫咪信息存在
      if (!app.cat_name) {
        app.cat_name = app.cat?.name || '未命名猫咪';
      }
      
      if (!app.cat_avatar) {
        app.cat_avatar = app.cat?.avatar || '/images/default-cat.jpg';
      }
      
      // 添加状态显示
      const statusInfo = this.data.statusMap[app.status] || { text: app.status, color: '#999' };
      app.status_text = statusInfo.text;
      app.status_color = statusInfo.color;
      
      return app;
    });
  },

  // 切换标签页
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    console.log('切换标签页:', tab, '当前:', this.data.currentTab);
    
    if (this.data.currentTab === tab) return;
    
    this.setData({ 
      currentTab: tab,
      applications: [],
      page: 1,
      hasMore: true,
      debugInfo: `切换到 ${this.getTabName(tab)} 标签`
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

  // 格式化时间
  formatTime(timestamp) {
    if (!timestamp) return '';
    try {
      const date = new Date(timestamp);
      const now = new Date();
      const diff = now - date;
      
      if (isNaN(diff)) {
        if (typeof timestamp === 'string') {
          const dateStr = timestamp.split(' ')[0];
          const parts = dateStr.split('-');
          if (parts.length === 3) {
            return `${parts[1]}月${parts[2]}日`;
          }
        }
        return timestamp;
      }
      
      if (diff < 60000) return '刚刚';
      if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
      if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
      if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;
      
      const month = date.getMonth() + 1;
      const day = date.getDate();
      const hour = date.getHours().toString().padStart(2, '0');
      const minute = date.getMinutes().toString().padStart(2, '0');
      
      return `${month}月${day}日 ${hour}:${minute}`;
    } catch (error) {
      console.error('时间格式化错误:', error, timestamp);
      return timestamp;
    }
  },

  // 开始审核
  async startReview(e) {
    const appId = e.currentTarget.dataset.id;
    const index = e.currentTarget.dataset.index;
    
    console.log('开始审核，ID:', appId, '索引:', index);
    
    wx.showModal({
      title: '确认开始审核',
      content: '确认开始审核这个领养申请吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            wx.showLoading({ title: '处理中...', mask: true });
            
            const result = await app.request({
              url: `/api/miniapp/adoption-applications/${appId}/start-review`,
              method: 'POST'
            });
            
            wx.hideLoading();
            
            console.log('开始审核响应:', result);
            
            if (result.code === 200) {
              wx.showToast({
                title: '已开始审核',
                icon: 'success'
              });
              
              // 更新本地数据
              const applications = [...this.data.applications];
              applications[index].status = 'reviewing';
              applications[index].status_text = '审核中';
              applications[index].status_color = '#2196F3';
              
              this.setData({ applications });
              
            } else {
              throw new Error(result.message || '操作失败');
            }
            
          } catch (error) {
            console.error('开始审核失败:', error);
            wx.showToast({
              title: error.message || '操作失败',
              icon: 'none'
            });
          }
        }
      }
    });
  },

  // 批准申请
  async approveApplication(e) {
    const appId = e.currentTarget.dataset.id;
    const index = e.currentTarget.dataset.index;
    
    console.log('批准申请，ID:', appId, '索引:', index);
    
    wx.showModal({
      title: '批准申请',
      content: '确认批准这个领养申请吗？批准后用户就可以领养这只猫咪了。',
      success: async (res) => {
        if (res.confirm) {
          try {
            wx.showLoading({ title: '处理中...', mask: true });
            
            const result = await app.request({
              url: `/api/miniapp/adoption-applications/${appId}/approve`,
              method: 'POST',
              data: {
                reviewed_by: this.data.userId,
                review_notes: '审核通过'
              }
            });
            
            wx.hideLoading();
            
            console.log('批准申请响应:', result);
            
            if (result.code === 200) {
              wx.showToast({
                title: '申请已批准',
                icon: 'success'
              });
              
              // 更新本地数据
              const applications = [...this.data.applications];
              applications[index].status = 'approved';
              applications[index].status_text = '已通过';
              applications[index].status_color = '#4CAF50';
              
              this.setData({ applications });
              
            } else {
              throw new Error(result.message || '操作失败');
            }
            
          } catch (error) {
            console.error('批准失败:', error);
            wx.showToast({
              title: error.message || '操作失败',
              icon: 'none'
            });
          }
        }
      }
    });
  },

  // 拒绝申请
  async rejectApplication(e) {
    const appId = e.currentTarget.dataset.id;
    const index = e.currentTarget.dataset.index;
    
    console.log('拒绝申请，ID:', appId, '索引:', index);
    
    wx.showModal({
      title: '拒绝申请',
      content: '确认拒绝这个领养申请吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            wx.showLoading({ title: '处理中...', mask: true });
            
            const result = await app.request({
              url: `/api/miniapp/adoption-applications/${appId}/reject`,
              method: 'POST',
              data: {
                reviewed_by: this.data.userId,
                review_notes: '申请不符合要求'
              }
            });
            
            wx.hideLoading();
            
            console.log('拒绝申请响应:', result);
            
            if (result.code === 200) {
              wx.showToast({
                title: '申请已拒绝',
                icon: 'success'
              });
              
              // 更新本地数据
              const applications = [...this.data.applications];
              applications[index].status = 'rejected';
              applications[index].status_text = '已拒绝';
              applications[index].status_color = '#F44336';
              
              this.setData({ applications });
              
            } else {
              throw new Error(result.message || '操作失败');
            }
            
          } catch (error) {
            console.error('拒绝失败:', error);
            wx.showToast({
              title: error.message || '操作失败',
              icon: 'none'
            });
          }
        }
      }
    });
  },

// 查看申请详情
viewApplicationDetail(e) {
  const appId = e.currentTarget.dataset.id;
  console.log('查看申请详情，ID:', appId);
  
  if (!appId) {
    console.error('错误: applicationId 为空');
    wx.showToast({
      title: '参数错误',
      icon: 'none'
    });
    return;
  }
  
  console.log('尝试跳转到详情页面，目标路径:', `/pages/adoption/detail/detail?id=${appId}`);
  
  wx.navigateTo({
    url: `/pages/adoption/detail/detail?id=${appId}`, // 修复路径
    success: (res) => {
      console.log('✅ 跳转成功，事件通道:', res.eventChannel);
    },
    fail: (error) => {
      console.error('❌ 跳转失败，错误详情:', error);
      console.error('完整错误对象:', JSON.stringify(error, null, 2));
      
      // 提供更详细的错误信息
      let errorMsg = '未知错误';
      if (error.errMsg) {
        errorMsg = error.errMsg;
      }
      
      wx.showModal({
        title: '跳转失败',
        content: `无法打开详情页面，请检查：
        
原因: ${errorMsg}

可能的问题:
1. 页面文件不存在
2. 页面路径错误
3. 页面参数格式错误
        `,
        showCancel: false,
        success: () => {
          // 尝试检查页面文件
          this.checkDetailPageFiles();
        }
      });
    }
  });
},

  // 🔥 调试方法：查看原始数据
  showRawData() {
    const rawData = this.data.rawData;
    
    if (rawData.length === 0) {
      wx.showModal({
        title: '原始数据',
        content: '没有获取到任何原始数据',
        showCancel: false
      });
      return;
    }
    
    let content = `原始数据 ${rawData.length} 条:\n\n`;
    
    rawData.slice(0, 10).forEach((app, index) => {
      content += `${index + 1}. ID:${app.id}, 用户ID:${app.user_id}, 猫咪:${app.cat_name || '未知'}, 状态:${app.status}\n`;
    });
    
    if (rawData.length > 10) {
      content += `\n... 还有 ${rawData.length - 10} 条数据`;
    }
    
    wx.showModal({
      title: '原始数据详情',
      content: content,
      showCancel: false
    });
  },

  // 🔥 调试方法：手动测试API
  async testAPI() {
    wx.showLoading({ title: '测试中...' });
    
    try {
      // 测试不带参数
      const res1 = await app.request({
        url: '/api/miniapp/adoption-applications',
        method: 'GET',
        data: { page: 1, page_size: 50 }
      });
      
      // 测试带admin_mode参数
      const res2 = await app.request({
        url: '/api/miniapp/adoption-applications',
        method: 'GET',
        data: { page: 1, page_size: 50, admin_mode: true }
      });
      
      wx.hideLoading();
      
      let content = 'API测试结果:\n\n';
      content += `1. 普通请求: ${res1.code === 200 ? res1.data?.list?.length || 0 : '失败'} 条\n`;
      content += `2. 管理员模式: ${res2.code === 200 ? res2.data?.list?.length || 0 : '失败'} 条`;
      
      wx.showModal({
        title: 'API测试结果',
        content: content,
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
  }
});