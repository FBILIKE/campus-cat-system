// pages/adoption/my-feedback/list/list.js
const app = getApp();

Page({
  data: {
    myAdoptions: [],
    loading: false,
    hasMore: false,
    page: 1,
    pageSize: 10,
    
    // 🔥 删除以下提醒相关数据
    // unreadCount: 0,
    // importantReminder: null,
    // showReminders: false
  },

  onLoad() {
    this.loadMyAdoptions(true);
    // 🔥 删除：this.loadReminderCount(); // 不再加载提醒数量
  },

  onShow() {
    // 🔥 删除：每次显示页面时检查提醒
    // this.loadReminderCount();
  },

  // 加载我的领养记录
  async loadMyAdoptions(refresh = false) {
    if (this.data.loading) return;
    
    this.setData({ loading: true });
    
    if (refresh) {
      this.setData({ page: 1, myAdoptions: [], hasMore: true });
    }

    try {
      const res = await app.request({
        url: '/api/miniapp/my-adoptions',
        method: 'GET',
        data: {
          page: this.data.page,
          page_size: this.data.pageSize
        }
      });

      console.log('获取我的领养记录响应:', res);

      if (res.code === 200) {
        const newAdoptions = res.data?.list || [];
        
        // 🔥 移除：为每个领养记录加载提醒信息
        const processedAdoptions = newAdoptions.map((item) => {
          // 原有的数据处理
          if (item.approved_at) {
            item.adoption_time = this.formatDate(item.approved_at);
          } else if (item.review_date) {
            item.adoption_time = this.formatDate(item.review_date);
          } else if (item.created_at) {
            item.adoption_time = this.formatDate(item.created_at);
          } else {
            item.adoption_time = '未知时间';
          }
          
          if (!item.cat_avatar || item.cat_avatar.includes('via.placeholder.com')) {
            item.cat_avatar = '/images/default-cat.jpg';
          }
          
          if (!item.cat_name) {
            item.cat_name = '未命名猫咪';
          }
          
          item.feedback_status = this.calculateFeedbackStatus(item);
          
          // 🔥 移除：加载该领养记录的未读提醒数量
          item.unread_reminders = 0; // 直接设为0，不再有提醒功能
          
          return item;
        });
        
        const allAdoptions = refresh ? processedAdoptions : [...this.data.myAdoptions, ...processedAdoptions];
        
        this.setData({
          myAdoptions: allAdoptions,
          loading: false,
          hasMore: newAdoptions.length >= this.data.pageSize,
          page: this.data.page + 1
        });
        
      } else {
        throw new Error(res.message || '获取数据失败');
      }
      
    } catch (error) {
      console.error('加载失败:', error);
      wx.showToast({
        title: error.message || '加载失败',
        icon: 'none'
      });
      this.setData({ loading: false });
    }
  },

  // 🔥 删除：以下所有提醒相关方法
  // async loadReminderCount() { ... }
  // async loadImportantReminder() { ... }
  // goToReminders() { ... }
  // viewImportantReminder() { ... }
  // async markAsRead(reminderId) { ... }
  // async markAllRemindersAsRead(adoptionId) { ... }

  // 计算反馈状态（简化版）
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
    const yearsDiff = now.getFullYear() - adoptionDate.getFullYear();
    const monthsDiff = now.getMonth() - adoptionDate.getMonth();
    const monthsAdopted = Math.max(1, yearsDiff * 12 + monthsDiff + 1);
    
    const feedbacksCount = adoption.feedbacks_count || 0;
    
    if (feedbacksCount >= monthsAdopted) {
      return { status: 'normal', text: '按时提交' };
    } else {
      // 不再有逾期状态，只有待提交
      return { 
        status: 'pending', 
        text: '待提交反馈'
      };
    }
  },

  // 查看某只猫咪的反馈记录
  viewCatFeedbacks(e) {
    const adoptionId = e.currentTarget.dataset.id;
    console.log('查看猫咪反馈，领养ID:', adoptionId);
    
    wx.navigateTo({
      url: `/pages/adoption/my-feedback/feedback?adoption_id=${adoptionId}`
    });
  },

  // 跳转到添加反馈页面
  goToAddFeedback(e) {
    const adoptionId = e.currentTarget.dataset.id;
    console.log('添加反馈，领养ID:', adoptionId);
    
    wx.navigateTo({
      url: `/pages/adoption/my-feedback/submit/submit?adoption_id=${adoptionId}`
    });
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
      console.error('日期格式化错误:', e);
      return '未知';
    }
  },
  goToAdopt() {
    console.log('点击去领养猫咪按钮');
    
    // 方法一：跳转到猫咪列表页面
    wx.navigateTo({
      url: '/pages/cats/list/list'  // 猫咪列表页
    });
  },

  // 返回
  goBack() {
    wx.navigateBack();
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadMyAdoptions(true);
    wx.stopPullDownRefresh();
  },

  // 上拉加载
  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadMyAdoptions();
    }
  }
});