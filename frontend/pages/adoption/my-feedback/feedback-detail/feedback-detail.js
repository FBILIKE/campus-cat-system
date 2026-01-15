// pages/adoption/my-feedback/feedback-detail/feedback-detail.js
const app = getApp();

Page({
  data: {
    feedbackId: null,
    feedback: null,
    loading: true,
    catInfo: null,
    previewImageList: [],
    previewImageIndex: 0
  },

  onLoad(options) {
    console.log('反馈详情页面参数:', options);
    
    if (options && options.id) {
      this.setData({ 
        feedbackId: options.id,
        loading: true 
      });
      this.loadFeedbackDetail(options.id);
    } else {
      wx.showToast({
        title: '参数错误',
        icon: 'none'
      });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
    }
  },

  async loadFeedbackDetail(feedbackId) {
    try {
      const res = await app.request({
        url: `/api/miniapp/adoption-feedbacks/${feedbackId}`,
        method: 'GET'
      });
      
      console.log('反馈详情响应:', res);
      
      if (res.code === 200) {
        const feedback = res.data;
        
        // 处理照片数据
        if (feedback.photos && typeof feedback.photos === 'string') {
          try {
            feedback.photos = JSON.parse(feedback.photos);
          } catch (e) {
            console.error('解析照片失败:', e);
            feedback.photos = [];
          }
        } else {
          feedback.photos = feedback.photos || [];
        }
        
        // 格式化时间
        if (feedback.submitted_at) {
          const date = new Date(feedback.submitted_at);
          feedback.submitted_at_formatted = date.toLocaleString('zh-CN');
        } else if (feedback.formatted_date) {
          feedback.submitted_at_formatted = feedback.formatted_date;
        }
        
        // 月份显示
        if (feedback.year && feedback.month) {
          feedback.month_display = `${feedback.year}年${feedback.month}月`;
        }
        
        // 状态文本
        feedback.status_text = feedback.status === 'reviewed' ? '已审核' : '已提交';
        
        this.setData({
          feedback: feedback,
          loading: false
        });
        
        // 如果有猫咪ID，加载猫咪信息
        if (feedback.cat_id) {
          this.loadCatInfo(feedback.cat_id);
        }
      } else {
        throw new Error(res.message || '获取反馈详情失败');
      }
    } catch (error) {
      console.error('加载反馈详情失败:', error);
      wx.showToast({
        title: '加载失败: ' + error.message,
        icon: 'none'
      });
      this.setData({ loading: false });
    }
  },

  async loadCatInfo(catId) {
    try {
      const res = await app.request({
        url: `/api/miniapp/cats/${catId}`,
        method: 'GET'
      });
      
      if (res.code === 200) {
        this.setData({
          catInfo: res.data
        });
      }
    } catch (error) {
      console.error('加载猫咪信息失败:', error);
    }
  },

  // 预览图片
  previewImage(e) {
    const index = e.currentTarget.dataset.index;
    const photos = this.data.feedback?.photos || [];
    
    if (photos.length === 0) return;
    
    // 确保照片是完整URL
    const previewImageList = photos.map(photo => 
      photo.startsWith('http') ? photo : `http://localhost:3000${photo}`
    );
    
    wx.previewImage({
      current: previewImageList[index],
      urls: previewImageList
    });
  },

  // 返回
  goBack() {
    wx.navigateBack();
  },

  // 分享
  onShareAppMessage() {
    const feedback = this.data.feedback;
    if (!feedback) return {};
    
    return {
      title: `猫咪反馈 - ${feedback.month_display || '详情'}`,
      path: `/pages/adoption/my-feedback/feedback-detail/feedback-detail?id=${feedback.id}`
    };
  }
});