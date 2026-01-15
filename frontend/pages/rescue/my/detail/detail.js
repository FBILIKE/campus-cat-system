const app = getApp();

Page({
  data: {
    applicationId: null,
    application: null,
    loading: false,
    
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
    console.log('救助申请详情页面参数:', options);
    
    if (options && options.id) {
      this.setData({ applicationId: options.id });
      this.loadApplicationDetail(options.id);
    } else {
      wx.showToast({
        title: '参数错误',
        icon: 'none'
      });
      wx.navigateBack();
    }
  },

  // 加载申请详情 - 使用新接口
  // 在加载申请详情的代码中，确保图片URL正确
async loadApplicationDetail(applicationId) {
  try {
      this.setData({ loading: true });
      
      console.log('正在加载申请详情，ID:', applicationId);
      
      const res = await app.request({
          url: `/api/miniapp/rescue-applications/${applicationId}`,
          method: 'GET'
      });

      console.log('救助申请详情响应:', res);

      if (res.code === 200) {
          // 处理照片数据
          let photos = [];
          if (res.data.photos) {
              try {
                  // 解析JSON字符串
                  if (typeof res.data.photos === 'string') {
                      const parsedPhotos = JSON.parse(res.data.photos);
                      photos = Array.isArray(parsedPhotos) ? parsedPhotos : [parsedPhotos];
                  } else if (Array.isArray(res.data.photos)) {
                      photos = res.data.photos;
                  }
                  
                  console.log('原始照片数据:', photos);
                  
                  // 确保图片URL是完整的
                  photos = photos.map(photo => {
                      if (!photo) return '';
                      
                      // 如果是相对路径，添加基础URL
                      if (photo.startsWith('/uploads/')) {
                          return `${app.globalData.baseUrl}${photo}`;
                      }
                      // 如果已经是完整URL，直接返回
                      else if (photo.startsWith('http')) {
                          return photo;
                      }
                      // 如果是其他格式，尝试拼接
                      else {
                          return `${app.globalData.baseUrl}/uploads/rescue/${photo}`;
                      }
                  }).filter(photo => photo !== '');
                  
                  console.log('处理后的照片URL:', photos);
                  
                  res.data.photos = photos;
                  
              } catch (e) {
                  console.error('解析照片数据失败:', e);
                  res.data.photos = [];
              }
          } else {
              res.data.photos = [];
          }
          
          // 格式化时间
          if (res.data.created_at) {
              res.data.formattedTime = this.formatTime(res.data.created_at);
          }
          
          this.setData({
              application: res.data,
              loading: false
          });
          
          console.log('✅ 申请详情加载成功:', res.data);
          
      } else {
          throw new Error(res.message || '获取详情失败');
      }
      
  } catch (error) {
      console.error('加载救助申请详情失败:', error);
      wx.showToast({
          title: error.message || '加载失败',
          icon: 'none'
      });
      this.setData({ loading: false });
      
      setTimeout(() => {
          wx.navigateBack();
      }, 1500);
  }
},
  // 格式化时间
  formatTime(timestamp) {
    if (!timestamp) return '';
    
    try {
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
        date = new Date(timestamp);
      }
      
      if (isNaN(date.getTime())) {
        return '';
      }
      
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      const seconds = String(date.getSeconds()).padStart(2, '0');
      
      return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
    } catch (error) {
      console.error('格式化时间错误:', error);
      return '';
    }
  },

  // 预览照片
  previewPhoto(e) {
    const index = e.currentTarget.dataset.index;
    const url = e.currentTarget.dataset.url;
    const application = this.data.application;
    
    if (!application.photos || application.photos.length === 0) return;
    
    wx.previewImage({
      current: url,
      urls: application.photos
    });
  },

  // 编辑申请（仅限待处理状态）
  editApplication() {
    const application = this.data.application;
    
    if (application.status !== 'pending') {
      wx.showToast({
        title: '只有待处理的申请可以编辑',
        icon: 'none'
      });
      return;
    }
    
    wx.showModal({
      title: '编辑申请',
      content: '确定要编辑这个救助申请吗？',
      success: (res) => {
        if (res.confirm) {
          wx.navigateTo({
            url: `/pages/rescue/apply/apply?id=${application.id}&edit=true`
          });
        }
      }
    });
  },

  // 取消申请（仅限待处理状态）
  async cancelApplication() {
    const application = this.data.application;
    
    if (application.status !== 'pending') {
      wx.showToast({
        title: '只有待处理的申请可以取消',
        icon: 'none'
      });
      return;
    }
    
    wx.showModal({
      title: '取消申请',
      content: '确定要取消这个救助申请吗？取消后不可恢复',
      success: async (res) => {
        if (res.confirm) {
          try {
            const result = await app.request({
              url: `/api/miniapp/rescue-applications/${application.id}`,
              method: 'PUT',
              data: {
                status: 'rejected'
              }
            });
            
            if (result.code === 200) {
              wx.showToast({
                title: '申请已取消',
                icon: 'success'
              });
              
              // 更新本地状态
              this.setData({
                'application.status': 'rejected'
              });
              
              // 延迟返回
              setTimeout(() => {
                wx.navigateBack();
              }, 1500);
            } else {
              throw new Error(result.message || '取消失败');
            }
            
          } catch (error) {
            console.error('取消申请失败:', error);
            wx.showToast({
              title: error.message || '取消失败',
              icon: 'none'
            });
          }
        }
      }
    });
  },

  // 返回
  goBack() {
    wx.navigateBack();
  },

  // 下拉刷新
  onPullDownRefresh() {
    if (this.data.applicationId) {
      this.loadApplicationDetail(this.data.applicationId);
    }
    wx.stopPullDownRefresh();
  }
});