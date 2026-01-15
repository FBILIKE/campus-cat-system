// pages/adoption/my-feedback/submit/submit.js
const app = getApp();

Page({
  data: {
    adoptionId: null,
    catInfo: null,
    currentMonth: '',
    selectedMonth: '请选择月份',
    catHealth: '',
    description: '',
    weight: '',
    foodAmount: '',
    photos: [],
    submitting: false,
    canSubmit: false,
    // 🔥 添加验证信息
    validation: {
      monthValid: false,
      descValid: false,
      descLength: 0
    }
  },

  onLoad(options) {
    console.log('反馈提交页面参数:', options);
    
    if (options && options.adoption_id) {
      this.setData({ adoptionId: options.adoption_id });
      this.loadCatInfo(options.adoption_id);
      
      // 设置默认月份为当前月
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;
      const monthStr = `${year}-${String(month).padStart(2, '0')}`;
      this.setData({
        currentMonth: monthStr,
        selectedMonth: `${year}年${month}月`
      });
      
      // 初始验证
      setTimeout(() => {
        this.checkCanSubmit();
      }, 100);
    } else {
      wx.showToast({
        title: '参数错误',
        icon: 'none'
      });
      wx.navigateBack();
    }
  },

  // 🔥 月份选择
  bindMonthChange(e) {
    const value = e.detail.value;
    const [year, month] = value.split('-');
    this.setData({
      currentMonth: value,
      selectedMonth: `${year}年${parseInt(month)}月`,
      'validation.monthValid': true
    }, () => {
      this.checkCanSubmit();
    });
  },

  // 🔥 详细描述输入
  bindDescInput(e) {
    const value = e.detail.value;
    const descLength = value.trim().length;
    this.setData({
      description: value,
      'validation.descValid': descLength >= 10,
      'validation.descLength': descLength
    }, () => {
      this.checkCanSubmit();
    });
  },

  // 🔥 健康描述输入
  bindCatHealthInput(e) {
    this.setData({ catHealth: e.detail.value });
  },

  // 🔥 体重输入
  bindWeightInput(e) {
    this.setData({ weight: e.detail.value });
  },

  // 🔥 饮食量输入
  bindFoodAmountInput(e) {
    this.setData({ foodAmount: e.detail.value });
  },

  // 🔥 检查是否可以提交
  checkCanSubmit() {
    const { currentMonth, description, validation } = this.data;
    const canSubmit = currentMonth && validation.descValid;
    console.log('检查提交条件:', {
      canSubmit,
      month: currentMonth,
      descLength: validation.descLength,
      descValid: validation.descValid
    });
    this.setData({ canSubmit });
  },

  // 🔥 加载猫咪信息
  async loadCatInfo(adoptionId) {
    try {
      const res = await app.request({
        url: `/api/miniapp/adoption-applications/${adoptionId}`,
        method: 'GET'
      });
      
      console.log('加载猫咪信息响应:', res);
      
      if (res.code === 200 && res.data) {
        this.setData({
          catInfo: {
            avatar: res.data.cat_avatar || '/images/default-cat.jpg',
            name: res.data.cat_name || '未命名猫咪',
            color: res.data.cat_color || '#999'
          }
        });
      } else {
        await this.loadCatInfoFromList(adoptionId);
      }
    } catch (error) {
      console.error('加载猫咪信息失败:', error);
      await this.loadCatInfoFromList(adoptionId);
    }
  },

  // 🔥 备选方案：从列表获取猫咪信息
  async loadCatInfoFromList(adoptionId) {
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
      
      if (res.code === 200) {
        const list = res.data?.list || [];
        const found = list.find(item => item.id == adoptionId);
        
        if (found) {
          this.setData({
            catInfo: {
              avatar: found.cat_avatar || '/images/default-cat.jpg',
              name: found.cat_name || '未命名猫咪',
              color: found.cat_color || '#999'
            }
          });
        }
      }
    } catch (error) {
      console.error('备选方案加载失败:', error);
      // 设置默认猫咪信息
      this.setData({
        catInfo: {
          avatar: '/images/default-cat.jpg',
          name: '猫咪',
          color: '#999'
        }
      });
    }
  },

  // 🔥 选择图片
  chooseImage() {
    const remaining = 3 - this.data.photos.length;
    if (remaining <= 0) {
      wx.showToast({
        title: '最多只能上传3张照片',
        icon: 'none'
      });
      return;
    }
    
    wx.chooseImage({
      count: remaining,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempFilePaths = res.tempFilePaths;
        this.setData({
          photos: [...this.data.photos, ...tempFilePaths]
        });
      },
      fail: (error) => {
        console.error('选择图片失败:', error);
        wx.showToast({
          title: '选择图片失败',
          icon: 'none'
        });
      }
    });
  },

  // 🔥 移除图片
  removePhoto(e) {
    const index = e.currentTarget.dataset.index;
    const photos = [...this.data.photos];
    photos.splice(index, 1);
    this.setData({ photos });
  },

  // 🔥 预览图片
  previewImage(e) {
    const index = e.currentTarget.dataset.index;
    wx.previewImage({
      current: this.data.photos[index],
      urls: this.data.photos
    });
  },

  // 🔥 点击提交按钮（核心修复）
  onSubmitTap() {
    console.log('提交按钮被点击');
    console.log('当前数据状态:', {
      canSubmit: this.data.canSubmit,
      submitting: this.data.submitting,
      currentMonth: this.data.currentMonth,
      description: this.data.description,
      descLength: this.data.description?.length || 0
    });
    
    this.submitFeedback();
  },

  // 🔥 提交反馈主函数
  async submitFeedback() {
    const { currentMonth, description, adoptionId, submitting, canSubmit } = this.data;
    
    if (submitting) {
      console.log('正在提交中，跳过');
      return;
    }
    
    // 🔥 验证表单
    if (!currentMonth) {
      wx.showToast({ 
        title: '请选择反馈月份', 
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    const desc = description ? description.trim() : '';
    if (!desc) {
      wx.showToast({ 
        title: '请填写详细描述', 
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    if (desc.length < 10) {
      wx.showToast({ 
        title: '描述至少需要10个字', 
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    // 🔥 调试：显示验证通过
    console.log('表单验证通过，准备提交');
    
    // 确认提交
    wx.showModal({
      title: '确认提交',
      content: '确认提交反馈吗？提交后无法修改。',
      confirmText: '确认提交',
      confirmColor: '#07c160',
      success: async (res) => {
        if (res.confirm) {
          console.log('用户确认提交');
          await this.doSubmitFeedback();
        } else {
          console.log('用户取消提交');
        }
      },
      fail: (err) => {
        console.error('显示确认框失败:', err);
      }
    });
  },

  // 🔥 执行提交
  // 在前端 submit.js 的 doSubmitFeedback 函数中，确保数据格式正确
  async doSubmitFeedback() {
    console.log('开始执行提交...');
    
    this.setData({ submitting: true });
    
    try {
      // 1. 先上传图片到服务器
      let uploadedPhotoUrls = [];
      if (this.data.photos && this.data.photos.length > 0) {
        console.log('开始上传图片，数量:', this.data.photos.length);
        uploadedPhotoUrls = await this.uploadPhotosToServer();
        console.log('上传成功，返回URL:', uploadedPhotoUrls);
      }
      
      // 🔥 确保数据格式与后端匹配
      const formData = {
        adoption_id: this.data.adoptionId,
        feedback_text: this.data.description.trim(),
        living_conditions: this.data.catHealth.trim() || '猫咪健康状况良好',
        month: this.data.currentMonth,  // 格式：YYYY-MM
        proof_photos: uploadedPhotoUrls  // 🔥 使用服务器返回的URL
      };
  
      // 构建经验信息
      let experience = '';
      if (this.data.weight || this.data.foodAmount) {
        const parts = [];
        if (this.data.weight) {
          parts.push(`体重: ${this.data.weight}kg`);
          formData.weight = this.data.weight;
        }
        if (this.data.foodAmount) {
          parts.push(`饮食量: ${this.data.foodAmount}g/天`);
          formData.food_amount = this.data.foodAmount;
        }
        if (parts.length > 0) {
          experience = parts.join(', ');
        }
      }
      
      if (experience) {
        formData.experience = experience;
      }
  
      console.log('提交数据（格式化）:', JSON.stringify(formData, null, 2));
  
      // 显示加载中
      wx.showLoading({
        title: '提交中...',
        mask: true
      });
  
      // 提交到后端
      const res = await app.request({
        url: '/api/miniapp/adoption-feedbacks',
        method: 'POST',
        data: formData
      });
  
      console.log('提交响应:', res);
  
      wx.hideLoading();
  
      if (res.code === 200) {
        wx.showToast({
          title: '提交成功',
          icon: 'success',
          duration: 2000,
          success: () => {
            setTimeout(() => {
              this.refreshPreviousPage();
              wx.navigateBack();
            }, 1500);
          }
        });
      } else {
        throw new Error(res.message || `提交失败: ${res.code}`);
      }
    } catch (error) {
      console.error('提交反馈失败:', error);
      wx.hideLoading();
      wx.showToast({
        title: error.message || '提交失败，请重试',
        icon: 'none',
        duration: 3000
      });
    } finally {
      this.setData({ submitting: false });
    }
  },
  
  
  // 🔥 返回
  goBack() {
    wx.navigateBack();
  },

  // 🔥 调试函数
  debugInfo() {
    console.log('调试信息:', {
      data: this.data,
      app: app
    });
  }
});