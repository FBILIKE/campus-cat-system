// pages/cats/list/list.js - 修复图片显示的完整版本
const app = getApp();

Page({
  data: {
    cats: [],
    loading: false,
    page: 1,
    pageSize: 20,
    hasMore: true,
    canCreateCat: false,
    canEditCat: false,
    canDeleteCat: false,
    filters: {
      adoption_status: '',
      health_status: '',
      current_status: ''
    },
    showFilter: false,
    hasActiveFilter: false,
    isRefreshing: false,
    lastLoadTime: 0,
    
    // 长按删除相关状态
    showDeleteDialog: false,
    deletingCatId: null,
    deleteCatName: '',
    deletingCatIndex: null
  },

  onLoad(options) {
    console.log('猫咪列表页面加载');
    
    // 检查权限
    this.checkPermissions();
    
    // 如果有筛选参数
    if (options && options.adoption_status) {
      this.setData({
        [`filters.adoption_status`]: options.adoption_status,
        hasActiveFilter: true
      });
    }
    
    // 立即加载数据
    this.loadCats(true);
  },

  onShow() {
    this.checkPermissions();
    // 重新加载数据以获取最新状态
    this.loadCats(true);
  },

  // 检查权限
  checkPermissions() {
    const canCreateCat = app.hasPermission('canCreateCat');
    const canEditCat = app.hasPermission('canEditCatInfo');
    const canDeleteCat = app.hasPermission('canEditCatInfo'); // 删除权限与编辑相同
    
    if (canCreateCat !== this.data.canCreateCat || 
        canEditCat !== this.data.canEditCat ||
        canDeleteCat !== this.data.canDeleteCat) {
      this.setData({
        canCreateCat: canCreateCat,
        canEditCat: canEditCat,
        canDeleteCat: canDeleteCat
      });
    }
  },

  // 🔥 修复：加载猫咪数据 - 添加图片防缓存处理
  // pages/cats/list/list.js - 修复图片处理的loadCats方法
async loadCats(isRefresh = false) {
  if (this.data.loading) {
    console.log('正在加载中，跳过');
    return;
  }
  
  console.log('开始加载猫咪数据，刷新:', isRefresh);
  
  try {
    this.setData({ 
      loading: true,
      isRefreshing: isRefresh
    });
    
    // 如果是刷新，重置分页
    if (isRefresh) {
      this.setData({ page: 1, hasMore: true });
    }
    
    const res = await app.request({
      url: '/api/miniapp/cats',
      method: 'GET',
      data: {
        page: this.data.page,
        pageSize: this.data.pageSize,
        ...this.data.filters
      }
    });
    
    console.log('猫咪数据响应code:', res.code);
    
    if (res.code === 200) {
      // 处理数据
      let cats = [];
      if (res.data && res.data.list) {
        cats = res.data.list;
      } else if (Array.isArray(res.data)) {
        cats = res.data;
      }
      
      console.log(`获取到 ${cats.length} 只猫咪`);
      
      // 🔥 修复：处理猫咪数据 - 避免临时文件问题
// 在 loadCats 方法中，更新图片处理部分
// pages/cats/list/list.js - 修复图片处理部分
const processedCats = cats.map(cat => {
  // 处理头像URL - 使用现有的getSafeImageUrl函数
  const avatarUrl = app.getSafeImageUrl ? app.getSafeImageUrl(cat.avatar_url) : 
                    (cat.avatar_url || '/images/default-cat.jpg');
  
  // 处理照片数组
  let photos = [];
  if (cat.photos) {
    try {
      if (typeof cat.photos === 'string') {
        photos = JSON.parse(cat.photos);
      } else if (Array.isArray(cat.photos)) {
        photos = cat.photos;
      }
      
      // 确保所有照片都有完整的URL
      photos = photos.map(photo => {
        if (app.getSafeImageUrl) {
          return app.getSafeImageUrl(photo);
        }
        // 简单的URL处理
        if (photo && !photo.startsWith('http') && !photo.startsWith('/images/')) {
          return app.globalData.baseUrl + photo;
        }
        return photo || '/images/default-cat.jpg';
      });
    } catch (e) {
      console.error('解析照片数据失败:', e);
      photos = [];
    }
  }
  
  // 如果没有头像但有照片，使用第一张照片作为头像
  let finalAvatarUrl = avatarUrl;
  if ((!finalAvatarUrl || finalAvatarUrl.includes('default-cat.jpg')) && photos.length > 0) {
    finalAvatarUrl = photos[0];
  }
  
  // 确保最终URL有效
  if (!finalAvatarUrl || finalAvatarUrl.includes('__tmp__') || finalAvatarUrl.startsWith('wxfile://')) {
    finalAvatarUrl = '/images/default-cat.jpg';
  }
  
  return {
    ...cat,
    avatar_url: finalAvatarUrl,
    photos: photos,
    // 添加显示文本
    current_status_text: app.getStatusText ? app.getStatusText(cat.current_status, 'current_status') : '未知',
    health_status_text: app.getStatusText ? app.getStatusText(cat.health_status, 'health_status') : '未知',
    adoption_status_text: app.getStatusText ? app.getStatusText(cat.adoption_status, 'adoption_status') : '未知'
  };
});
      
      // 判断是追加还是替换
      let allCats;
      if (isRefresh || this.data.page === 1) {
        allCats = processedCats;
      } else {
        allCats = [...this.data.cats, ...processedCats];
      }
      
      this.setData({
        cats: allCats,
        loading: false,
        isRefreshing: false,
        hasMore: processedCats.length >= this.data.pageSize
      }, () => {
        console.log('猫咪列表已更新，总数:', allCats.length);
        this.updateFilterBadge();
      });
    } else {
      throw new Error(res.message || '获取猫咪数据失败');
    }
  } catch (error) {
    console.error('加载猫咪数据失败:', error);
    this.setData({
      loading: false,
      isRefreshing: false
    });
    
    wx.showToast({
      title: '加载失败',
      icon: 'error'
    });
  }
},

  // 长按显示删除菜单
  showDeleteMenu(e) {
    const { id, name, index } = e.currentTarget.dataset;
    
    console.log('长按猫咪:', { id, name, index });
    
    // 检查权限
    if (!this.data.canDeleteCat) {
      console.log('用户无删除权限');
      return;
    }
    
    // 震动反馈
    wx.vibrateShort({ type: 'medium' });
    
    // 显示删除对话框
    this.setData({
      showDeleteDialog: true,
      deletingCatId: id,
      deleteCatName: name,
      deletingCatIndex: index
    });
  },

  // 隐藏删除对话框
  hideDeleteDialog() {
    this.setData({
      showDeleteDialog: false,
      deletingCatId: null,
      deleteCatName: '',
      deletingCatIndex: null
    });
  },

  // 确认删除猫咪
  async confirmDeleteCat() {
    const { deletingCatId, deletingCatIndex, deleteCatName } = this.data;
    
    console.log('确认删除猫咪:', { deletingCatId, deleteCatName });
    
    if (!deletingCatId) {
      this.hideDeleteDialog();
      return;
    }
    
    // 关闭对话框
    this.hideDeleteDialog();
    
    wx.showLoading({ title: '删除中...', mask: true });
    
    try {
      const res = await app.request({
        url: `/api/miniapp/cats/${deletingCatId}`,
        method: 'DELETE'
      });
      
      wx.hideLoading();
      
      if (res.code === 200) {
        wx.showToast({
          title: '删除成功',
          icon: 'success',
          duration: 1500
        });
        
        // 从列表中移除该猫咪
        const cats = [...this.data.cats];
        cats.splice(deletingCatIndex, 1);
        
        this.setData({
          cats
        });
        
        console.log('猫咪删除成功，剩余数量:', cats.length);
        
        // 如果删除后列表为空，重新加载第一页
        if (cats.length === 0 && this.data.page > 1) {
          this.setData({ page: 1 });
          this.loadCats(true);
        }
      } else {
        throw new Error(res.message || '删除失败');
      }
    } catch (error) {
      wx.hideLoading();
      console.error('删除猫咪失败:', error);
      
      wx.showToast({
        title: error.message || '删除失败',
        icon: 'error',
        duration: 2000
      });
    }
  },

  // 前往猫咪详情
  goToDetail(e) {
    const catId = e.currentTarget.dataset.id;
    
    // 如果当前正在显示删除对话框，点击不跳转
    if (this.data.showDeleteDialog) {
      this.hideDeleteDialog();
      return;
    }
    
    wx.navigateTo({
      url: `/pages/cats/detail/detail?id=${catId}`
    });
  },

  // 创建猫咪（队长权限）
  createCat() {
    console.log('点击创建猫咪按钮');
    
    // 检查权限
    if (!app.hasPermission('canCreateCat')) {
      wx.showModal({
        title: '权限不足',
        content: '只有队长可以创建猫咪信息',
        showCancel: false
      });
      return;
    }
    
    console.log('权限检查通过，跳转到创建页面');
    
    wx.navigateTo({
      url: '/pages/cats/create/create'
    });
  },

  // 编辑猫咪
  editCat(e) {
    e.stopPropagation(); // 阻止冒泡
    const catId = e.currentTarget.dataset.id;
    console.log('编辑猫咪:', catId);
    
    if (!app.hasPermission('canEditCatInfo')) {
      wx.showModal({
        title: '权限不足',
        content: '只有队员和队长可以编辑猫咪信息',
        showCancel: false
      });
      return;
    }
    
    wx.navigateTo({
      url: `/pages/cats/edit/edit?id=${catId}`
    });
  },

  // 切换筛选显示
  toggleFilter() {
    this.setData({
      showFilter: !this.data.showFilter
    });
  },

  // 筛选标签选择
  selectFilterTag(e) {
    const { field, value } = e.currentTarget.dataset;
    
    this.setData({
      [`filters.${field}`]: value,
      showFilter: false,
      page: 1,
      hasMore: true
    }, () => {
      this.updateFilterBadge();
      this.loadCats(true);
    });
  },

  // 清空筛选
  clearFilters() {
    this.setData({
      filters: {
        adoption_status: '',
        health_status: '',
        current_status: ''
      },
      showFilter: false,
      page: 1,
      hasMore: true
    }, () => {
      this.updateFilterBadge();
      this.loadCats(true);
    });
  },

  // 更新筛选徽章状态
  updateFilterBadge() {
    const { adoption_status, health_status, current_status } = this.data.filters;
    const hasActiveFilter = adoption_status !== '' || health_status !== '' || current_status !== '';
    
    this.setData({
      hasActiveFilter: hasActiveFilter
    });
  },

  // 上拉加载更多
  onReachBottom() {
    if (!this.data.loading && this.data.hasMore && !this.data.isRefreshing) {
      this.setData({
        page: this.data.page + 1
      }, () => {
        this.loadCats(false);
      });
    }
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.setData({
      page: 1,
      hasMore: true
    }, () => {
      this.loadCats(true).then(() => {
        wx.stopPullDownRefresh();
      }).catch(() => {
        wx.stopPullDownRefresh();
      });
    });
  },

  // 收藏猫咪
  async toggleFavorite(e) {
    e.stopPropagation(); // 阻止冒泡
    const catId = e.currentTarget.dataset.id;
    console.log('收藏猫咪:', catId);
    
    if (!app.globalData.token) {
      app.showLoginModal();
      return;
    }
    
    try {
      const res = await app.request({
        url: '/api/miniapp/favorites',
        method: 'POST',
        data: { cat_id: catId }
      });
      
      if (res.code === 200) {
        // 更新本地数据
        const cats = this.data.cats.map(cat => {
          if (cat.id === catId) {
            return { ...cat, is_favorite: !cat.is_favorite };
          }
          return cat;
        });
        
        this.setData({ cats });
        
        wx.showToast({
          title: cats.find(cat => cat.id === catId).is_favorite ? '已收藏' : '已取消收藏',
          icon: 'success'
        });
      } else {
        throw new Error(res.message || '操作失败');
      }
      
    } catch (error) {
      console.error('收藏失败:', error);
      wx.showToast({
        title: '操作失败',
        icon: 'error'
      });
    }
  },

  // 前往搜索
  goToSearch() {
    wx.navigateTo({
      url: '/pages/search/search'
    });
  }
});