// pages/adoption/detail/detail.js
const app = getApp();

Page({
  data: {
    applicationId: null,
    application: null,
    loading: false,
    canEdit: false
  },

  onLoad(options) {
    if (options && options.id) {
      this.setData({ 
        applicationId: options.id 
      }, () => {
        this.loadApplicationDetail();
      });
    } else {
      wx.navigateBack();
    }
  },

  async loadApplicationDetail() {
    this.setData({ loading: true });
    
    try {
      const res = await app.request({
        url: `/api/miniapp/adoption-applications/${this.data.applicationId}`,
        method: 'GET'
      });
      
      if (res.code === 200 && res.data) {
        const application = res.data;
        
        // 处理证明照片
        if (application.proof_photos && typeof application.proof_photos === 'string') {
          try {
            application.proof_photos = JSON.parse(application.proof_photos);
          } catch (e) {
            application.proof_photos = [];
          }
        }
        
        // 格式化时间
        if (application.created_at) {
          application.created_at_text = this.formatTime(application.created_at);
        }
        if (application.review_date) {
          application.review_date_text = this.formatTime(application.review_date);
        }
        
        this.setData({
          application: application,
          loading: false
        });
      } else {
        throw new Error(res.message || '加载失败');
      }
    } catch (error) {
      console.error('加载申请详情失败:', error);
      this.setData({ loading: false });
      wx.showToast({
        title: '加载失败',
        icon: 'error'
      });
    }
  },

  // 格式化时间
  formatTime(timestamp) {
    if (!timestamp) return '';
    try {
      const date = new Date(timestamp);
      return `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
    } catch (error) {
      return '';
    }
  },

  // 预览证明照片
  previewPhoto(e) {
    const index = e.currentTarget.dataset.index;
    const urls = this.data.application.proof_photos || [];
    wx.previewImage({
      current: urls[index],
      urls: urls
    });
  },

  // 返回
  goBack() {
    wx.navigateBack();
  }
});