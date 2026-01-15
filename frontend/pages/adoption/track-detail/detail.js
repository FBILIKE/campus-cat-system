// pages/adoption/track-detail/detail.js
const app = getApp();

Page({
  data: {
    adoptionId: null,
    adoption: null,
    loading: true,
    isAdopter: false
  },

  onLoad(options) {
    console.log('页面参数:', options);
    
    if (options && options.id) {
      this.setData({ adoptionId: options.id });
      this.loadData(options.id);
    } else {
      wx.showToast({
        title: '参数错误',
        icon: 'none'
      });
      wx.navigateBack();
    }
  },

  // 加载数据
  async loadData(adoptionId) {
    try {
      const res = await app.request({
        url: '/api/miniapp/adoption-applications',
        method: 'GET',
        data: {
          page: 1,
          page_size: 100,
          status: 'approved'
        }
      });

      console.log('列表响应:', res);

      if (res.code === 200) {
        const list = res.data?.list || [];
        console.log('列表数据:', list);
        
        // 查找匹配的领养申请
        const found = list.find(item => item.id == adoptionId);
        console.log('查找结果:', found);
        
        if (found) {
          this.processData(found);
        } else {
          // 如果没找到，尝试从所有状态的申请中查找
          this.searchAllApplications(adoptionId);
        }
      } else {
        throw new Error(res.message || '获取数据失败');
      }
    } catch (error) {
      console.error('加载失败:', error);
      wx.showToast({
        title: '数据加载失败',
        icon: 'none'
      });
      this.setData({ loading: false });
    }
  },

  // 从所有申请中搜索
  async searchAllApplications(adoptionId) {
    try {
      const res = await app.request({
        url: '/api/miniapp/adoption-applications',
        method: 'GET',
        data: {
          page: 1,
          page_size: 100,
          status: 'all'
        }
      });

      if (res.code === 200) {
        const list = res.data?.list || [];
        const found = list.find(item => item.id == adoptionId);
        
        if (found) {
          this.processData(found);
        } else {
          throw new Error('领养申请不存在');
        }
      } else {
        throw new Error(res.message || '获取数据失败');
      }
    } catch (error) {
      console.error('搜索失败:', error);
      this.setData({ loading: false });
      wx.showToast({
        title: '未找到领养记录',
        icon: 'none'
      });
    }
  },

  // 处理数据
  processData(data) {
    const adoption = data;
    
    console.log('处理数据:', adoption);
    
    // 处理图片URL
    if (adoption.cat_avatar && 
        (adoption.cat_avatar.includes('via.placeholder.com') || 
         !adoption.cat_avatar.startsWith('http'))) {
      adoption.cat_avatar = '/images/default-cat.jpg';
    }
    
    // 格式化时间
    if (adoption.approved_at) {
      adoption.adoption_time = this.formatDate(adoption.approved_at);
    } else if (adoption.review_date) {
      adoption.adoption_time = this.formatDate(adoption.review_date);
    } else if (adoption.created_at) {
      adoption.adoption_time = this.formatDate(adoption.created_at);
    } else {
      adoption.adoption_time = '未知时间';
    }
    
    // 设置默认头像
    if (!adoption.cat_avatar) {
      adoption.cat_avatar = '/images/default-cat.jpg';
    }
    
    // 设置默认名字
    if (!adoption.cat_name) {
      adoption.cat_name = '未命名猫咪';
    }
    if (!adoption.user_name) {
      adoption.user_name = '未知用户';
    }
    
    // 计算反馈状态
    adoption.feedback_status = this.calculateFeedbackStatus(adoption);
    
    // 计算领养月数
    adoption.months_adopted = this.calculateMonthsAdopted(adoption);
    
    // 检查是否是领养人
    const user = app.globalData.userInfo;
    if (user && adoption.user_id == user.id) {
      this.setData({ isAdopter: true });
    }
    
    this.setData({
      adoption: adoption,
      loading: false
    });
  },

  // 计算反馈状态
  calculateFeedbackStatus(adoption) {
    const now = new Date();
    let adoptionDate;
    
    if (adoption.approved_at) {
      adoptionDate = new Date(adoption.approved_at);
    } else if (adoption.review_date) {
      adoptionDate = new Date(adoption.review_date);
    } else if (adoption.created_at) {
      adoptionDate = new Date(adoption.created_at);
    } else {
      return { status: 'normal', text: '按时提交' };
    }
    
    // 计算领养月数
    const monthsAdopted = this.calculateMonthsAdopted(adoption);
    const feedbacksCount = adoption.feedbacks_count || 0;
    
    if (feedbacksCount >= monthsAdopted) {
      return { status: 'normal', text: '按时提交' };
    } else {
      return { 
        status: 'pending', 
        text: '待提交反馈'
      };
    }
  },

  // 计算领养月数
  calculateMonthsAdopted(adoption) {
    const now = new Date();
    let adoptionDate;
    
    if (adoption.approved_at) {
      adoptionDate = new Date(adoption.approved_at);
    } else if (adoption.review_date) {
      adoptionDate = new Date(adoption.review_date);
    } else if (adoption.created_at) {
      adoptionDate = new Date(adoption.created_at);
    } else {
      return 1;
    }
    
    const yearsDiff = now.getFullYear() - adoptionDate.getFullYear();
    const monthsDiff = now.getMonth() - adoptionDate.getMonth();
    const monthsAdopted = Math.max(1, yearsDiff * 12 + monthsDiff + 1);
    
    return monthsAdopted;
  },

  // 格式化日期
  formatDate(dateStr) {
    if (!dateStr) return '未知';
    
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return '未知';
      
      const year = date.getFullYear();
      const month = date.getMonth() + 1;
      const day = date.getDate();
      
      return `${year}年${month}月${day}日`;
    } catch (e) {
      return '未知';
    }
  },

  // 返回
  goBack() {
    wx.navigateBack();
  },

  // 查看反馈列表
  viewFeedbackList() {
    console.log('查看反馈列表，领养ID:', this.data.adoptionId);
    wx.navigateTo({
      url: `/pages/adoption/feedbacks/feedbacks?id=${this.data.adoptionId}`
    });
  },

  // 添加反馈
  addFeedback() {
    if (this.data.isAdopter) {
      wx.navigateTo({
        url: `/pages/adoption/my-feedback/submit/submit?adoption_id=${this.data.adoptionId}`
      });
    }
  },

  // 下拉刷新
  onPullDownRefresh() {
    if (this.data.adoptionId) {
      this.loadData(this.data.adoptionId);
    }
    wx.stopPullDownRefresh();
  }
});