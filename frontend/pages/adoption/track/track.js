// pages/adoption/track/track.js
const app = getApp();

Page({
  data: {
    adoptions: [],
    loading: false,
    hasMore: false,
    page: 1,
    pageSize: 10
  },

  onLoad() {
    console.log('track page onLoad');
    
    // 检查权限
    const userInfo = app.globalData.userInfo;
    if (!userInfo || userInfo.role !== 'team_leader') {
      wx.showModal({
        title: '权限不足',
        content: '只有队长可以查看领养跟踪',
        showCancel: false,
        success: () => {
          wx.navigateBack();
        }
      });
      return;
    }
    
    this.loadAdoptions(true);
  },

  onShow() {
    console.log('track page onShow');
    if (app.globalData.userInfo?.role === 'team_leader') {
      this.loadAdoptions(true);
    }
  },

  // 返回上一页
  goBack() {
    wx.navigateBack();
  },

  // 加载领养数据
  async loadAdoptions(refresh = false) {
    if (this.data.loading) return;
    
    this.setData({ loading: true });
    
    if (refresh) {
      this.setData({ 
        page: 1, 
        adoptions: [], 
        hasMore: true 
      });
    }
  
    try {
      const params = {
        page: this.data.page,
        page_size: this.data.pageSize,
        status: 'approved'
      };

      console.log('请求领养申请，参数:', params);
      
      const res = await app.request({
        url: '/api/miniapp/adoption-applications',
        method: 'GET',
        data: params
      });
  
      console.log('响应数据:', res);
      
      if (res.code === 200) {
        const newAdoptions = res.data?.list || [];
        const total = res.data?.total || 0;
        
        console.log(`获取到 ${newAdoptions.length} 条数据，总计 ${total} 条`);
        
        // 处理数据格式
        const processedAdoptions = newAdoptions.map(item => {
          // 格式化领养时间
          if (item.approved_at) {
            item.adoption_time = this.formatTime(item.approved_at);
          } else if (item.review_date) {
            item.adoption_time = this.formatTime(item.review_date);
          } else if (item.created_at) {
            item.adoption_time = this.formatTime(item.created_at);
          } else {
            item.adoption_time = '未知时间';
          }
          
          // 确保有猫咪头像
          if (!item.cat_avatar || item.cat_avatar === '') {
            item.cat_avatar = '/images/default-cat.jpg';
          }
          
          // 如果没有猫咪名称，使用默认
          if (!item.cat_name) {
            item.cat_name = '未命名猫咪';
          }
          
          // 如果没有用户名称，使用默认
          if (!item.user_name) {
            item.user_name = '未知用户';
          }
          
          // 确保有必要的字段
          item.feedbacks_count = item.feedbacks_count || 0;
          item.months_adopted = item.months_adopted || 1;
          
          // 计算反馈状态
          item.feedback_status = this.calculateFeedbackStatus(item);
          
          return item;
        });
        
        const allAdoptions = refresh ? processedAdoptions : [...this.data.adoptions, ...processedAdoptions];
        
        this.setData({
          adoptions: allAdoptions,
          loading: false,
          hasMore: newAdoptions.length >= this.data.pageSize,
          page: this.data.page + 1
        });
        
        console.log('数据加载成功，当前数据量:', allAdoptions.length);
      } else {
        throw new Error(res.message || '获取数据失败');
      }
  
      if (refresh) {
        wx.stopPullDownRefresh();
      }
      
    } catch (error) {
      console.error('加载领养数据失败:', error);
      this.handleError(error, refresh);
    }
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
    const yearsDiff = now.getFullYear() - adoptionDate.getFullYear();
    const monthsDiff = now.getMonth() - adoptionDate.getMonth();
    const monthsAdopted = Math.max(1, yearsDiff * 12 + monthsDiff + 1);
    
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

  // 格式化时间
  formatTime(timestamp) {
    if (!timestamp) return '未知时间';
    
    let date;
    if (typeof timestamp === 'string') {
      date = new Date(timestamp);
    } else if (typeof timestamp === 'number') {
      const tsStr = timestamp.toString();
      if (tsStr.length === 10) {
        date = new Date(timestamp * 1000);
      } else if (tsStr.length === 13) {
        date = new Date(timestamp);
      } else {
        date = new Date(timestamp);
      }
    } else {
      return '未知时间';
    }
    
    if (isNaN(date.getTime())) {
      return '未知时间';
    }
    
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}年${month}月${day}日`;
  },

  // 处理错误
  handleError(error, refresh) {
    let errorMsg = error.message || '加载失败';
    
    if (error.message.includes('权限') || error.message.includes('队长') || 
        error.message.includes('403') || error.message.includes('需要队长')) {
      errorMsg = '只有队长可以查看领养跟踪';
      setTimeout(() => wx.navigateBack(), 1500);
    }
    
    wx.showToast({
      title: errorMsg,
      icon: 'none'
    });
    this.setData({ loading: false });
    
    if (refresh) {
      wx.stopPullDownRefresh();
    }
  },

  // 查看领养详情
  viewAdoptionDetail(e) {
    const adoptionId = e.currentTarget.dataset.id;
    console.log('查看领养详情:', adoptionId);
    
    wx.navigateTo({
      url: `/pages/adoption/track-detail/detail?id=${adoptionId}`
    });
  },

  // 查看反馈记录
  viewFeedbacks(e) {
    const adoptionId = e.currentTarget.dataset.id;
    console.log('查看反馈记录:', adoptionId);
    
    wx.navigateTo({
      url: `/pages/adoption/feedbacks/feedbacks?id=${adoptionId}`
    });
  },

  // 下拉刷新
  onPullDownRefresh() {
    console.log('下拉刷新');
    this.loadAdoptions(true);
  },

  // 上拉加载更多
  onReachBottom() {
    console.log('上拉加载更多');
    
    if (this.data.hasMore && !this.data.loading) {
      this.loadAdoptions();
    } else {
      wx.showToast({
        title: '没有更多数据了',
        icon: 'none'
      });
    }
  }
});