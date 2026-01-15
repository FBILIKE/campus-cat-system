// pages/adoption/apply/apply.js - 最终修复版
const app = getApp();

Page({
  data: {
    catId: null,
    catInfo: null,
    applicationText: '',
    livingConditions: '',
    experience: '',
    proofPhotos: [],
    submitting: false,
    loading: false
  },

  onLoad(options) {
    console.log('领养申请页面加载，参数:', options);
    
    if (options && options.catId) {
      this.setData({ 
        catId: parseInt(options.catId)
      }, () => {
        console.log('设置catId成功:', this.data.catId);
        this.loadCatInfo(this.data.catId);
      });
    } else {
      console.error('没有传入猫咪ID');
      wx.showToast({
        title: '参数错误',
        icon: 'error',
        complete: () => {
          setTimeout(() => {
            wx.navigateBack();
          }, 1500);
        }
      });
    }
  },

  onShow() {
    // 页面显示时检查登录状态
    if (!app.globalData.token) {
      wx.showModal({
        title: '需要登录',
        content: '此功能需要登录后才能使用',
        confirmText: '去登录',
        cancelText: '取消',
        success: (res) => {
          if (res.confirm) {
            wx.navigateTo({
              url: '/pages/login/login'
            });
          } else {
            wx.navigateBack();
          }
        }
      });
    }
  },

  async loadCatInfo(catId) {
    console.log('开始加载猫咪信息:', catId);
    
    this.setData({ loading: true });
    
    try {
      const res = await app.request({
        url: '/api/miniapp/cats/' + catId,
        method: 'GET'
      });
      
      if (res.code === 200 && res.data) {
        const catInfo = res.data;
        
        // 检查猫咪是否可以领养
        if (catInfo.adoption_status !== 'available') {
          wx.showModal({
            title: '无法领养',
            content: `该猫咪当前状态为${app.getStatusText(catInfo.adoption_status, 'adoption_status')}，暂不能申请领养`,
            showCancel: false,
            success: () => {
              wx.navigateBack();
            }
          });
          return;
        }
        
        // 处理头像URL
        let avatarUrl = '/images/default-cat.jpg';
        if (catInfo.photos) {
          try {
            const photos = typeof catInfo.photos === 'string' ? JSON.parse(catInfo.photos) : catInfo.photos;
            if (photos && photos.length > 0) {
              avatarUrl = app.getSafeImageUrl(photos[0]);
            }
          } catch (e) {
            console.error('解析照片失败:', e);
          }
        }
        
        this.setData({
          catInfo: {
            ...catInfo,
            avatar_url: avatarUrl,
            age: catInfo.age || '未知',
            color: catInfo.color || '未知'
          },
          loading: false
        });
        
        console.log('猫咪信息加载完成');
      } else {
        throw new Error(res.message || '猫咪信息加载失败');
      }
    } catch (error) {
      console.error('加载猫咪信息失败:', error);
      this.setData({ loading: false });
      wx.showToast({
        title: '猫咪信息加载失败',
        icon: 'error',
        complete: () => {
          setTimeout(() => {
            wx.navigateBack();
          }, 1500);
        }
      });
    }
  },

  // 输入框处理
  onApplicationInput(e) {
    const value = e.detail.value;
    console.log('申请理由输入:', value);
    this.setData({
      applicationText: value
    });
  },

  onLivingConditionsInput(e) {
    const value = e.detail.value;
    console.log('居住条件输入:', value);
    this.setData({
      livingConditions: value
    });
  },

  onExperienceInput(e) {
    const value = e.detail.value;
    console.log('养宠经验输入:', value);
    this.setData({
      experience: value
    });
  },

  // 选择证明材料照片
  chooseProofPhotos() {
    const remaining = 5 - this.data.proofPhotos.length;
    if (remaining <= 0) {
      wx.showToast({
        title: '最多只能上传5张照片',
        icon: 'none'
      });
      return;
    }
    
    wx.showActionSheet({
      itemList: ['拍照', '从相册选择'],
      success: (res) => {
        const sourceType = res.tapIndex === 0 ? ['camera'] : ['album'];
        
        wx.chooseImage({
          count: remaining,
          sizeType: ['compressed'],
          sourceType: sourceType,
          success: (chooseRes) => {
            console.log('选择了图片:', chooseRes.tempFilePaths);
            this.setData({
              proofPhotos: [...this.data.proofPhotos, ...chooseRes.tempFilePaths]
            });
          },
          fail: (err) => {
            console.error('选择图片失败:', err);
          }
        });
      },
      fail: () => {
        console.log('用户取消选择');
      }
    });
  },

  // 删除照片
  removePhoto(e) {
    const index = e.currentTarget.dataset.index;
    const proofPhotos = [...this.data.proofPhotos];
    proofPhotos.splice(index, 1);
    this.setData({ proofPhotos });
  },

  // 🔥 测试按钮点击
  testSimpleClick() {
    console.log('✅ 测试按钮被点击！');
    wx.showToast({
      title: '按钮可以点击！',
      icon: 'success'
    });
  },

  // 🔥 主要的提交函数
  submitApplication() {
    console.log('🎯 submitApplication 函数被调用！');
    
    // 立即显示反馈
    wx.showToast({
      title: '开始提交...',
      icon: 'none'
    });
    
    // 基础验证
    if (!this.data.applicationText.trim()) {
      wx.showToast({
        title: '请填写申请理由',
        icon: 'none'
      });
      return;
    }
    
    if (!this.data.livingConditions.trim()) {
      wx.showToast({
        title: '请描述居住条件',
        icon: 'none'
      });
      return;
    }
    
    if (this.data.submitting) {
      console.log('正在提交中，请稍候');
      return;
    }
    
    // 开始提交
    this.submitToServer();
  },

  // 备用的按钮提交函数
  submitApplicationFromButton() {
    console.log('🎯 按钮提交函数被调用');
    this.submitApplication();
  },

  // 实际提交到服务器的函数
  async submitToServer() {
    console.log('🚀 开始提交到服务器');
    
    this.setData({ submitting: true });
    
    try {
      wx.showLoading({
        title: '提交中...',
        mask: true
      });
      
      // 构建数据
      const requestData = {
        cat_id: this.data.catId,
        application_text: this.data.applicationText.trim(),
        living_conditions: this.data.livingConditions.trim()
      };
      
      if (this.data.experience && this.data.experience.trim()) {
        requestData.experience = this.data.experience.trim();
      }
      
      if (this.data.proofPhotos.length > 0) {
        requestData.proof_photos = this.data.proofPhotos;
      }
      
      console.log('提交数据:', requestData);
      
      // 发送请求
      const res = await app.request({
        url: '/api/miniapp/adoption-applications',
        method: 'POST',
        data: requestData
      });
      
      wx.hideLoading();
      
      console.log('服务器响应:', res);
      
      if (res.code === 200) {
        wx.showToast({
          title: '申请提交成功',
          icon: 'success',
          duration: 2000
        });
        
        // 延迟跳转
        setTimeout(() => {
          wx.navigateTo({
            url: '/pages/adoption/my/my'
          });
        }, 1500);
      } else {
        throw new Error(res.message || '提交失败');
      }
      
    } catch (error) {
      console.error('提交失败:', error);
      wx.hideLoading();
      wx.showToast({
        title: error.message || '提交失败',
        icon: 'error',
        duration: 3000
      });
    } finally {
      this.setData({ submitting: false });
    }
  },

  // 返回
  goBack() {
    wx.navigateBack();
  }
});