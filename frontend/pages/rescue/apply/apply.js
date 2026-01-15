const app = getApp();

Page({
  data: {
    // 表单数据
    cat_name: '',
    cat_description: '',
    location: '',
    situation: '',
    urgency_level: 'medium',
    
    // 照片相关
    photos: [], // 存储已上传的服务器图片URL
    tempFiles: [], // 临时本地文件路径
    uploading: false,
    submitting: false,
    uploadProgress: 0,
    
    // 位置相关
    usingLocation: false,
    locationLoading: false,
    
    // 紧急程度选项
    urgencyOptions: [
      { value: 'low', label: '低', desc: '情况不紧急，猫咪状态良好' },
      { value: 'medium', label: '中', desc: '需要尽快处理，猫咪有轻微问题' },
      { value: 'high', label: '高', desc: '情况紧急，猫咪有生命危险' }
    ]
  },

  onLoad() {
    console.log('救助申请页面加载');
    
    // 检查权限：需要登录
    if (!app.globalData.token) {
      app.showLoginModal(() => {
        // 登录成功后继续
      });
    }
  },

  // 获取当前位置
  getCurrentLocation() {
    if (this.data.locationLoading) return;
    
    this.setData({ locationLoading: true });
    
    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        const latitude = res.latitude;
        const longitude = res.longitude;
        
        wx.chooseLocation({
          latitude: latitude,
          longitude: longitude,
          success: (locationRes) => {
            const location = locationRes.address || locationRes.name || locationRes.address;
            this.setData({
              location: location,
              usingLocation: true,
              locationLoading: false
            });
          },
          fail: () => {
            // 如果选择位置失败，使用坐标
            this.setData({
              location: `纬度:${latitude.toFixed(6)}, 经度:${longitude.toFixed(6)}`,
              usingLocation: true,
              locationLoading: false
            });
          }
        });
      },
      fail: () => {
        this.setData({ locationLoading: false });
        wx.showToast({
          title: '获取位置失败，请检查权限',
          icon: 'none'
        });
      }
    });
  },

  // 设置紧急程度
  setUrgencyLevel(e) {
    const value = e.currentTarget.dataset.value;
    this.setData({
      urgency_level: value
    });
  },

  // 选择照片
  async choosePhotos() {
    try {
      const remaining = 9 - (this.data.photos.length + this.data.tempFiles.length);
      if (remaining <= 0) {
        wx.showToast({
          title: '最多上传9张照片',
          icon: 'none'
        });
        return;
      }
      
      const res = await wx.chooseMedia({
        count: remaining,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        maxDuration: 30,
        camera: 'back',
        sizeType: ['compressed']
      });
      
      if (res.tempFiles && res.tempFiles.length > 0) {
        const newTempFiles = res.tempFiles.map(file => ({
          tempFilePath: file.tempFilePath,
          size: file.size,
          name: file.tempFilePath.substring(file.tempFilePath.lastIndexOf('/') + 1)
        }));
        
        this.setData({
          tempFiles: [...this.data.tempFiles, ...newTempFiles]
        });
        
        // 自动开始上传
        await this.uploadImages(newTempFiles);
      }
    } catch (error) {
      console.error('选择照片失败:', error);
      wx.showToast({
        title: '选择照片失败',
        icon: 'none'
      });
    }
  },

  // 上传图片
  async uploadImages(files) {
    if (this.data.uploading) return;
    
    this.setData({ 
      uploading: true,
      uploadProgress: 0
    });
    
    try {
      // 获取token
      const token = wx.getStorageSync('token');
      if (!token) {
        throw new Error('请先登录');
      }
      
      const totalFiles = files.length;
      let completedFiles = 0;
      const uploadedUrls = [];
      
      for (const file of files) {
        try {
          const url = await this.uploadSingleImage(file.tempFilePath, token);
          if (url) {
            uploadedUrls.push(url);
          }
          
          completedFiles++;
          // 更新上传进度
          this.setData({
            uploadProgress: Math.round((completedFiles / totalFiles) * 100)
          });
          
        } catch (error) {
          console.error(`上传文件 ${file.tempFilePath} 失败:`, error);
          wx.showToast({
            title: `上传失败: ${error.message}`,
            icon: 'none'
          });
        }
      }
      
      // 合并已上传的图片URL
      if (uploadedUrls.length > 0) {
        this.setData({
          photos: [...this.data.photos, ...uploadedUrls],
          uploading: false,
          uploadProgress: 0
        });
        
        // 移除已上传的临时文件
        const remainingTempFiles = this.data.tempFiles.filter(tempFile => 
          !files.some(file => file.tempFilePath === tempFile.tempFilePath)
        );
        
        this.setData({
          tempFiles: remainingTempFiles
        });
        
        wx.showToast({
          title: `成功上传 ${uploadedUrls.length} 张图片`,
          icon: 'success',
          duration: 2000
        });
      } else {
        this.setData({ 
          uploading: false,
          uploadProgress: 0
        });
      }
      
    } catch (error) {
      console.error('上传图片失败:', error);
      this.setData({ 
        uploading: false,
        uploadProgress: 0
      });
      
      wx.showToast({
        title: '上传失败',
        icon: 'error'
      });
    }
  },

  // 上传单张图片
  // 修改上传方法，确保返回正确的服务器URL
uploadSingleImage(filePath, token) {
  return new Promise((resolve, reject) => {
      console.log('开始上传图片:', filePath.substring(filePath.lastIndexOf('/') + 1));
      
      wx.uploadFile({
          url: app.globalData.baseUrl + '/api/miniapp/rescue/upload',
          filePath: filePath,
          name: 'photos',
          formData: {},
          header: {
              'Authorization': 'Bearer ' + token,
              'Content-Type': 'multipart/form-data'
          },
          success: (res) => {
              console.log('图片上传原始响应:', res.data);
              
              if (res.statusCode === 200) {
                  try {
                      const data = JSON.parse(res.data);
                      console.log('解析后的上传响应:', data);
                      
                      if (data.code === 200) {
                          if (data.data && data.data.photos && data.data.photos.length > 0) {
                              // 确保URL是完整的
                              let imageUrl = data.data.photos[0];
                              if (imageUrl && !imageUrl.startsWith('http')) {
                                  // 添加基础URL
                                  imageUrl = app.globalData.baseUrl + imageUrl;
                              }
                              console.log('✅ 上传成功，图片URL:', imageUrl);
                              resolve(imageUrl);
                          } else {
                              reject(new Error('上传成功但未返回图片URL'));
                          }
                      } else {
                          console.error('上传失败，错误信息:', data.message);
                          reject(new Error(data.message || '上传失败'));
                      }
                  } catch (e) {
                      console.error('解析上传响应失败:', e, '原始数据:', res.data);
                      reject(new Error('解析响应失败'));
                  }
              } else {
                  console.error('上传HTTP错误，状态码:', res.statusCode);
                  reject(new Error(`上传失败，状态码：${res.statusCode}`));
              }
          },
          fail: (error) => {
              console.error('上传文件网络错误:', error);
              reject(error);
          }
      });
  });
},

  // 删除图片
  deleteImage(e) {
    const { index, type } = e.currentTarget.dataset;
    
    if (type === 'uploaded') {
      // 删除已上传的服务器图片
      const newPhotos = [...this.data.photos];
      newPhotos.splice(index, 1);
      this.setData({ photos: newPhotos });
      
    } else if (type === 'temp') {
      // 删除临时文件
      const newTempFiles = [...this.data.tempFiles];
      newTempFiles.splice(index, 1);
      this.setData({ tempFiles: newTempFiles });
    }
  },

  // 预览图片
  previewImage(e) {
    const { index, type } = e.currentTarget.dataset;
    let urls = [];
    
    if (type === 'uploaded') {
      urls = this.data.photos;
    } else if (type === 'temp') {
      urls = this.data.tempFiles.map(file => file.tempFilePath);
    }
    
    if (urls.length > 0) {
      wx.previewImage({
        current: urls[index],
        urls: urls
      });
    }
  },

  // 输入框变化
  onInputChange(e) {
    const { field } = e.currentTarget.dataset;
    this.setData({
      [field]: e.detail.value
    });
  },

  // 验证表单
  validateForm() {
    const { cat_name, location, situation } = this.data;
    
    if (!cat_name || !cat_name.trim()) {
      return { valid: false, message: '请输入猫咪名称或特征描述' };
    }
    
    if (!location || !location.trim()) {
      return { valid: false, message: '请输入位置信息' };
    }
    
    if (!situation || !situation.trim()) {
      return { valid: false, message: '请描述猫咪情况' };
    }
    
    return { valid: true };
  },

  // 提交申请
  async submitApplication() {
    console.log('🔍 开始提交救助申请');
    
    // 验证表单
    const validation = this.validateForm();
    if (!validation.valid) {
      wx.showToast({
        title: validation.message,
        icon: 'none'
      });
      return;
    }
    
    if (this.data.submitting) return;
    
    const { cat_name, cat_description, location, situation, 
            urgency_level, photos } = this.data;
    
    this.setData({ submitting: true });
    wx.showLoading({
      title: '提交中...',
      mask: true
    });
    
    try {
      console.log('📋 表单数据:', {
        cat_name: cat_name.trim(),
        location: location.trim(),
        situation: situation.trim(),
        photos_count: photos.length
      });
      
      // 准备数据
      const requestData = {
        cat_name: cat_name.trim(),
        cat_description: cat_description ? cat_description.trim() : '',
        location: location.trim(),
        situation: situation.trim(),
        urgency_level: urgency_level,
        photos: photos  // 已上传的服务器图片URL数组
      };
      
      console.log('📤 准备提交的数据:', requestData);
      console.log('🔗 请求URL:', '/api/miniapp/rescue-applications');
      
      const res = await app.request({
        url: '/api/miniapp/rescue-applications',
        method: 'POST',
        data: requestData
      });
      
      console.log('📥 服务器响应:', res);
      
      if (res.code === 200 || res.code === 201) {
        wx.showToast({
          title: '✅ 救助申请提交成功',
          icon: 'success',
          duration: 2000
        });
        
        // 清空表单
        this.setData({
          cat_name: '',
          cat_description: '',
          location: '',
          situation: '',
          urgency_level: 'medium',
          photos: [],
          tempFiles: []
        });
        
        // 延迟返回
        setTimeout(() => {
          wx.navigateBack({
            delta: 1
          });
        }, 1500);
        
      } else {
        const errorMsg = res.message || '提交失败，请重试';
        console.error('❌ 提交失败:', errorMsg);
        throw new Error(errorMsg);
      }
      
    } catch (error) {
      console.error('❌ 提交申请失败:', error);
      
      wx.showToast({
        title: error.message || '网络错误，请稍后重试',
        icon: 'none',
        duration: 3000
      });
      
    } finally {
      this.setData({ 
        submitting: false
      });
      wx.hideLoading();
    }
  },

  // 返回
  goBack() {
    wx.navigateBack();
  }
});