// pages/cats/detail/detail.js - 删除分享功能版
const app = getApp();

Page({
  data: {
    catId: null,
    catInfo: null,
    loading: true,
    canEditCat: false,
    canApplyAdoption: false,
    canApplyRescue: false,
    isFavorite: false, // 收藏状态
    showAdoptionApply: false,
    currentPhotoIndex: 0,
    favoriteLoading: false, // 收藏操作加载状态
    
    // 显示文本
    genderText: '未知',
    sterilizationText: '未知',
    vaccinationText: '未知'
  },

  onLoad(options) {
    console.log('猫咪详情页加载，参数:', options);
    
    if (options && options.id) {
      const catId = options.id;
      
      this.setData({ 
        catId: catId,
        loading: true
      });
      
      this.checkPermissions();
      this.loadCatDetail();
    } else {
      wx.showToast({
        title: '参数错误',
        icon: 'error',
        complete: () => wx.navigateBack()
      });
    }
  },

  onShow() {
    this.checkPermissions();
  },

  checkPermissions() {
    this.setData({
      canEditCat: app.hasPermission('canEditCatInfo'),
      canApplyAdoption: app.hasPermission('canApplyAdoption'),
      canApplyRescue: app.hasPermission('canApplyRescue')
    });
  },

  async loadCatDetail() {
    const catId = this.data.catId;
    if (!catId) return;
    
    try {
      // 同时加载猫咪详情和收藏状态
      const [catDetailRes, favoriteStatusRes] = await Promise.all([
        this.fetchCatDetail(catId),
        this.checkFavoriteStatus(catId)
      ]);
      
      if (catDetailRes.code === 200 && catDetailRes.data) {
        this.processCatInfo(catDetailRes.data);
      } else {
        this.showLoadError();
      }
      
      if (favoriteStatusRes.code === 200) {
        this.setData({
          isFavorite: favoriteStatusRes.data.is_favorite || false
        });
      }
      
    } catch (error) {
      console.error('加载失败:', error);
      this.showLoadError();
    }
  },

  async fetchCatDetail(catId) {
    return await app.request({
      url: '/api/miniapp/cats/' + catId,
      method: 'GET'
    });
  },

  async checkFavoriteStatus(catId) {
    if (!app.globalData.token) {
      return { code: 200, data: { is_favorite: false } };
    }
    
    try {
      return await app.request({
        url: '/api/miniapp/favorites/check/' + catId,
        method: 'GET'
      });
    } catch (error) {
      console.log('检查收藏状态失败:', error);
      return { code: 200, data: { is_favorite: false } };
    }
  },

  processCatInfo(catInfo) {
    if (!catInfo) {
      this.showLoadError();
      return;
    }
    
    // 计算显示文本
    const genderText = this.getGenderText(catInfo.gender);
    const sterilizationText = this.getSterilizationText(catInfo.sterilization_status);
    const vaccinationText = this.getVaccinationText(catInfo.vaccination_status);
    
    // 重要修复：正确解析照片数据
      // 处理照片数组
  let photos = [];
  if (catInfo.photos) {
    try {
      if (typeof catInfo.photos === 'string') {
        photos = JSON.parse(catInfo.photos);
      } else if (Array.isArray(catInfo.photos)) {
        photos = catInfo.photos;
      }
      
      // 使用安全URL处理
      photos = photos.map(photo => app.getSafeImageUrl(photo));
    } catch (e) {
      photos = [];
    }
  }
  
  // 处理头像
  let avatarUrl = app.getSafeImageUrl(catInfo.avatar_url);
  if ((!avatarUrl || avatarUrl === '/images/default-cat.jpg') && photos.length > 0) {
    avatarUrl = photos[0];
  }
    
    const processedCatInfo = {
      ...catInfo,
    avatar_url: avatarUrl,
      id: catInfo.id || this.data.catId,
      name: catInfo.name || '未命名猫咪',
      age: catInfo.age || '未知',
      color: catInfo.color || '未知',
      location: catInfo.location || '',
      personality: catInfo.personality || '',
      description: catInfo.description || '',
      
      health_status_text: app.getStatusText(catInfo.health_status, 'health_status'),
      adoption_status_text: app.getStatusText(catInfo.adoption_status, 'adoption_status'),
      current_status_text: app.getStatusText(catInfo.current_status, 'current_status'),
      photos: photos, // 使用处理后的照片数组
      
      created_by_name: catInfo.created_by_name || '未知',
      created_at: catInfo.created_at || ''
    };
    
    this.setData({
      catInfo: processedCatInfo,
      loading: false,
      showAdoptionApply: catInfo.adoption_status === 'available',
      genderText: genderText,
      sterilizationText: sterilizationText,
      vaccinationText: vaccinationText
    });
  },

  showLoadError() {
    this.setData({ loading: false });
    wx.showToast({
      title: '加载失败',
      icon: 'error'
    });
  },

  onPhotoError(e) {
    console.log('图片加载失败:', e);
    const catInfo = this.data.catInfo;
    if (catInfo && catInfo.photos) {
      // 替换失败的图片为默认图片
      const index = e.currentTarget.dataset.index;
      const photos = [...catInfo.photos];
      photos[index] = '/images/default-cat.jpg';
      this.setData({
        'catInfo.photos': photos
      });
    }
  },

  // 轮播图切换
  onSwiperChange(e) {
    console.log('轮播图切换:', e.detail.current);
    this.setData({
      currentPhotoIndex: e.detail.current
    });
  },

  // 编辑猫咪
  editCat() {
    if (!this.data.canEditCat) {
      wx.showModal({
        title: '权限不足',
        content: '只有队员和队长可以编辑猫咪信息',
        showCancel: false
      });
      return;
    }
    
    wx.navigateTo({
      url: '/pages/cats/edit/edit?id=' + this.data.catId
    });
  },

  // 申请领养
  applyAdoption() {
    if (!app.globalData.token) {
      app.showLoginModal(() => this.goToAdoptionApply());
      return;
    }
    this.goToAdoptionApply();
  },

  goToAdoptionApply() {
    if (!this.data.canApplyAdoption) return;
    wx.navigateTo({
      url: '/pages/adoption/apply/apply?catId=' + this.data.catId
    });
  },

  // 申请救助
  applyRescue() {
    if (!app.globalData.token) {
      app.showLoginModal(() => this.goToRescueApply());
      return;
    }
    this.goToRescueApply();
  },

  goToRescueApply() {
    if (!this.data.canApplyRescue) return;
    wx.navigateTo({
      url: '/pages/rescue/apply/apply?catId=' + this.data.catId
    });
  },

  // 🔥 修改：收藏猫咪
  async toggleFavorite() {
    if (this.data.favoriteLoading) return;
    
    if (!app.globalData.token) {
      app.showLoginModal();
      return;
    }
    
    this.setData({ favoriteLoading: true });
    
    try {
      const method = this.data.isFavorite ? 'DELETE' : 'POST';
      const url = this.data.isFavorite 
        ? '/api/miniapp/favorites/' + this.data.catId
        : '/api/miniapp/favorites';
      
      const data = this.data.isFavorite ? {} : { cat_id: this.data.catId };
      
      const res = await app.request({
        url: url,
        method: method,
        data: data
      });
      
      if (res.code === 200) {
        const newFavoriteStatus = method === 'POST';
        this.setData({
          isFavorite: newFavoriteStatus
        });
        
        wx.showToast({
          title: newFavoriteStatus ? '已收藏 ❤️' : '已取消收藏',
          icon: 'success',
          duration: 1500
        });
        
        // 发送收藏状态更新事件
        if (app.getEventChannel) {
          const eventChannel = app.getEventChannel();
          if (eventChannel) {
            eventChannel.emit('favoriteChanged', {
              catId: this.data.catId,
              isFavorite: newFavoriteStatus
            });
          }
        }
      }
    } catch (error) {
      console.error('收藏操作失败:', error);
      wx.showToast({
        title: '操作失败',
        icon: 'error'
      });
    } finally {
      this.setData({ favoriteLoading: false });
    }
  },

  // 返回
  goBack() {
    wx.navigateBack();
  },

  // 辅助方法
  getStatusColor(status) {
    const colors = {
      'in_campus': '#4CAF50',
      'rescued': '#2196F3',
      'adopted': '#9C27B0',
      'missing': '#FF9800',
      'passed_away': '#757575'
    };
    return colors[status] || '#2196F3';
  },

  getHealthEmoji(status) {
    const emojis = {
      'healthy': '💚',
      'ill': '🤒',
      'recovering': '💪',
      'unknown': '❓'
    };
    return emojis[status] || '❓';
  },

  getAdoptionEmoji(status) {
    const emojis = {
      'available': '❤️',
      'not_available': '⏸️',
      'pending': '⏳',
      'unknown': '❓'
    };
    return emojis[status] || '❓';
  },

  getSterilizationText(status) {
    const map = {
      'yes': '已绝育',
      'no': '未绝育',
      'unknown': '未知'
    };
    return map[status] || status;
  },

  getVaccinationText(status) {
    const map = {
      'vaccinated': '已接种',
      'not_vaccinated': '未接种',
      'unknown': '未知'
    };
    return map[status] || status;
  },

  getGenderText(gender) {
    const map = {
      'male': '公',
      'female': '母',
      'unknown': '未知'
    };
    return map[gender] || gender;
  },

  // 时间格式化
  formatTime(timestamp) {
    if (!timestamp) return '未知';
    const date = new Date(timestamp);
    return `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`;
  },

  onPullDownRefresh() {
    this.loadCatDetail().finally(() => {
      wx.stopPullDownRefresh();
    });
  }
});