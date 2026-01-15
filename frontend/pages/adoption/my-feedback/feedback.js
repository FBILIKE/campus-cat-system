// pages/adoption/my-feedback/feedback.js
const app = getApp();

Page({
  data: {
    adoptionId: null,
    catId: null,
    adoptionInfo: null,
    feedbacks: [],
    loading: false,
    hasMore: false,
    page: 1,
    pageSize: 10
  },

  onLoad(options) {
    console.log('我的反馈页面参数:', options);
    
    if (options && options.adoption_id) {
      this.setData({ adoptionId: options.adoption_id });
      this.loadAdoptionInfo(options.adoption_id);
      this.loadFeedbacks(true);
    } else {
      wx.showToast({
        title: '参数错误',
        icon: 'none'
      });
      wx.navigateBack();
    }
  },

  // 加载领养信息
  async loadAdoptionInfo(adoptionId) {
    try {
      const res = await app.request({
        url: `/api/miniapp/adoption-applications/${adoptionId}`,
        method: 'GET'
      });
      
      if (res.code === 200) {
        const adoptionInfo = res.data;
        this.setData({
          adoptionInfo: adoptionInfo,
          catId: adoptionInfo.cat_id
        });
      }
    } catch (error) {
      console.error('加载领养信息失败:', error);
    }
  },

  // 加载反馈记录
  // 加载反馈记录 - 修复数据结构解析
async loadFeedbacks(refresh = false) {
  if (this.data.loading) return;
  
  this.setData({ loading: true });
  
  if (refresh) {
      this.setData({ page: 1, feedbacks: [], hasMore: true });
  }

  try {
      const res = await app.request({
          url: `/api/miniapp/adoption-applications/${this.data.adoptionId}/feedbacks`,
          method: 'GET',
          data: {
              page: this.data.page,
              page_size: this.data.pageSize
          }
      });

      console.log('反馈API响应:', res);

      if (res.code === 200) {
          let feedbackData = res.data;
          let newFeedbacks = [];
          let hasMore = false;
          
          // 🔥 关键修复：根据实际数据结构解析
          if (feedbackData && feedbackData.feedbacks) {
              // 新结构：data.feedbacks.list
              newFeedbacks = feedbackData.feedbacks.list || [];
              hasMore = (feedbackData.feedbacks.total || 0) > (this.data.feedbacks.length + newFeedbacks.length);
          } 
          else if (feedbackData && Array.isArray(feedbackData.list)) {
              // 旧结构：data.list
              newFeedbacks = feedbackData.list || [];
              hasMore = newFeedbacks.length >= this.data.pageSize;
          }
          else if (Array.isArray(feedbackData)) {
              // 直接是数组
              newFeedbacks = feedbackData;
              hasMore = newFeedbacks.length >= this.data.pageSize;
          }
          
          console.log('获取到反馈数量:', newFeedbacks.length);
          
          // 处理数据格式
          const processedFeedbacks = newFeedbacks.map(fb => {
              const feedback = { ...fb };
              
              // 处理照片
              if (feedback.photos) {
                  if (typeof feedback.photos === 'string') {
                      try {
                          feedback.photos = JSON.parse(feedback.photos);
                      } catch (e) {
                          console.error('解析照片失败:', e);
                          feedback.photos = [];
                      }
                  }
                  if (!Array.isArray(feedback.photos)) {
                      feedback.photos = [];
                  }
              } else {
                  feedback.photos = [];
              }
              
              // 格式化时间
              if (feedback.submitted_at) {
                  feedback.submitted_at_formatted = this.formatTime(feedback.submitted_at);
              } else if (feedback.formatted_date) {
                  feedback.submitted_at_formatted = feedback.formatted_date;
              }
              
              // 月份显示
              if (!feedback.month_display && feedback.year && feedback.month) {
                  feedback.month_display = `${feedback.year}年${feedback.month}月`;
              }
              
              return feedback;
          });
          
          const allFeedbacks = refresh ? processedFeedbacks : [...this.data.feedbacks, ...processedFeedbacks];
          
          this.setData({
              feedbacks: allFeedbacks,
              loading: false,
              hasMore: hasMore,
              page: this.data.page + 1
          });
          
          console.log('最终显示反馈:', allFeedbacks.length, '条');
          
      } else {
          throw new Error(res.message || '获取反馈记录失败');
      }
      
  } catch (error) {
      console.error('加载反馈记录失败:', error);
      wx.showToast({
          title: '加载失败: ' + error.message,
          icon: 'none'
      });
      this.setData({ loading: false, hasMore: false });
  }
},
  // 格式化时间
  formatTime(timestamp) {
    if (!timestamp) return '';
    
    try {
      const date = new Date(timestamp);
      if (isNaN(date.getTime())) return '';
      
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      
      return `${year}-${month}-${day} ${hours}:${minutes}`;
    } catch (error) {
      return '';
    }
  },

  // 查看反馈详情 - 修改导航路径
  viewFeedbackDetail(e) {
    const feedbackId = e.currentTarget.dataset.id;
    console.log('导航到详情页面，反馈ID:', feedbackId);
    
    wx.navigateTo({
      url: `/pages/adoption/my-feedback/feedback-detail/feedback-detail?id=${feedbackId}`
    });
  },

  // 返回
  goBack() {
    wx.navigateBack();
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadFeedbacks(true);
    wx.stopPullDownRefresh();
  },

  // 上拉加载
  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadFeedbacks();
    }
  }
});