// pages/cats/favorites/favorites.js - 更新版
const app = getApp();

Page({
  data: {
    favorites: [],
    loading: false,
    hasMore: true,
    page: 1,
    pageSize: 10,
    searchKeyword: '',
    editing: false,
    selectedIds: [],
    showDeleteConfirm: false,
    total: 0
  },

  onLoad() {
    this.loadFavorites();
  },

  onShow() {
    // 每次显示页面时刷新数据
    this.loadFavorites(true);
  },

  async loadFavorites(refresh = false) {
    if (this.data.loading) return;
    
    this.setData({ loading: true });
    
    if (refresh) {
      this.setData({ 
        page: 1, 
        favorites: [], 
        hasMore: true,
        selectedIds: []
      });
    }

    try {
      const params = {
        page: this.data.page,
        page_size: this.data.pageSize
      };

      if (this.data.searchKeyword) {
        params.keyword = this.data.searchKeyword;
      }

      const res = await app.request({
        url: '/api/miniapp/favorites',
        method: 'GET',
        data: params
      });

      if (res.code === 200) {
        const newFavorites = res.data.list || [];
        const total = res.data.total || 0;
        
        console.log(`加载收藏: 第${this.data.page}页, 获取${newFavorites.length}条, 总计${total}条`);
        
        // 处理猫咪信息
        const processedFavorites = newFavorites.map(item => {
          const cat = item || {};
          
          // 处理图片
          if (cat.photos && typeof cat.photos === 'string') {
            try {
              cat.photos = JSON.parse(cat.photos);
            } catch (e) {
              cat.photos = [];
            }
          }
          
          // 处理头像URL
          if (cat.photos && cat.photos.length > 0) {
            cat.avatar_url = app.getSafeImageUrl(cat.photos[0]);
          } else {
            cat.avatar_url = '/images/default-cat.jpg';
          }
          
          // 标记是否被选中
          cat.selected = this.data.selectedIds.includes(cat.id);
          
          // 添加状态文本
          cat.current_status_text = app.getStatusText(cat.current_status, 'current_status');
          cat.health_status_text = app.getStatusText(cat.health_status, 'health_status');
          cat.adoption_status_text = app.getStatusText(cat.adoption_status, 'adoption_status');
          
          return {
            cat: cat,
            favorite_time: item.favorite_time || item.created_at
          };
        });

        const allFavorites = refresh ? processedFavorites : [...this.data.favorites, ...processedFavorites];
        
        this.setData({
          favorites: allFavorites,
          total: total,
          loading: false,
          hasMore: allFavorites.length < total,
          page: this.data.page + 1
        });

        if (refresh) {
          wx.stopPullDownRefresh();
        }
        
        // 如果没有收藏数据，显示提示
        if (refresh && allFavorites.length === 0 && !this.data.searchKeyword) {
          console.log('暂无收藏');
        }
      } else {
        throw new Error(res.message || '加载失败');
      }
      
    } catch (error) {
      console.error('加载收藏失败:', error);
      this.setData({ loading: false });
      
      if (refresh) {
        wx.stopPullDownRefresh();
      }
      
      // 只在第一次加载失败时显示错误提示
      if (this.data.favorites.length === 0) {
        wx.showToast({
          title: '加载失败',
          icon: 'error'
        });
      }
    }
  },

  // 查看猫咪详情
  viewCatDetail(e) {
    const catId = e.currentTarget.dataset.id;
    
    // 如果是编辑模式，执行选择操作
    if (this.data.editing) {
      this.toggleSelect(e);
      return;
    }
    
    wx.navigateTo({
      url: `/pages/cats/detail/detail?id=${catId}`
    });
  },

  // 长按选择
  toggleSelect(e) {
    const index = e.currentTarget.dataset.index;
    const catId = this.data.favorites[index].cat.id;
    
    const selectedIds = [...this.data.selectedIds];
    const favorites = [...this.data.favorites];
    
    if (selectedIds.includes(catId)) {
      // 取消选择
      const idx = selectedIds.indexOf(catId);
      selectedIds.splice(idx, 1);
      favorites[index].cat.selected = false;
    } else {
      // 选择
      selectedIds.push(catId);
      favorites[index].cat.selected = true;
    }
    
    this.setData({
      selectedIds: selectedIds,
      favorites: favorites,
      editing: selectedIds.length > 0 ? true : this.data.editing
    });
  },

  // 切换编辑模式
  toggleEdit() {
    const editing = !this.data.editing;
    
    if (!editing) {
      // 退出编辑模式时清空选择
      this.clearSelection();
    }
    
    this.setData({ editing });
  },

  // 全选/取消全选
  toggleSelectAll() {
    if (this.data.selectedIds.length === this.data.favorites.length) {
      // 取消全选
      this.clearSelection();
    } else {
      // 全选
      const selectedIds = this.data.favorites.map(item => item.cat.id);
      const favorites = this.data.favorites.map(item => ({
        ...item,
        cat: {
          ...item.cat,
          selected: true
        }
      }));
      
      this.setData({
        selectedIds: selectedIds,
        favorites: favorites
      });
    }
  },

  // 清空选择
  clearSelection() {
    const favorites = this.data.favorites.map(item => ({
      ...item,
      cat: {
        ...item.cat,
        selected: false
      }
    }));
    
    this.setData({
      selectedIds: [],
      favorites: favorites,
      editing: false
    });
  },

  // 搜索点击跳转到搜索页
  goToSearch() {
    wx.navigateTo({
      url: '/pages/search/search?type=favorites'
    });
  },

  // 图片加载失败
  onImageError(e) {
    const index = e.currentTarget.dataset.index;
    const favorites = [...this.data.favorites];
    
    if (favorites[index] && favorites[index].cat) {
      favorites[index].cat.avatar_url = '/images/default-cat.jpg';
      this.setData({ favorites });
    }
  },

  // 批量删除
  batchRemoveFavorites() {
    if (this.data.selectedIds.length === 0) {
      wx.showToast({
        title: '请选择要删除的猫咪',
        icon: 'none'
      });
      return;
    }
    
    this.setData({ showDeleteConfirm: true });
  },

  // 确认批量删除
  async confirmBatchRemove() {
    this.setData({ showDeleteConfirm: false });
    
    try {
      wx.showLoading({ title: '处理中...', mask: true });
      
      // 批量取消收藏
      await app.request({
        url: '/api/miniapp/favorites/batch-delete',
        method: 'POST',
        data: {
          cat_ids: this.data.selectedIds
        }
      });
      
      wx.hideLoading();
      
      // 重新加载列表
      this.loadFavorites(true);
      
      wx.showToast({
        title: '已取消收藏',
        icon: 'success'
      });
      
    } catch (error) {
      wx.hideLoading();
      console.error('批量取消收藏失败:', error);
      wx.showToast({
        title: '操作失败',
        icon: 'error'
      });
    }
  },

  // 取消批量删除
  cancelBatchRemove() {
    this.setData({ showDeleteConfirm: false });
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadFavorites(true);
  },

  // 上拉加载更多
  onReachBottom() {
    if (this.data.hasMore && !this.data.loading && !this.data.editing) {
      this.loadFavorites();
    }
  },

  // 去猫咪列表
  goToCats() {
    wx.switchTab({
      url: '/pages/cats/list/list'
    });
  },

  // 分享
  onShareAppMessage() {
    return {
      title: '我收藏的猫咪',
      path: '/pages/cats/favorites/favorites'
    };
  },

  // 返回
  goBack() {
    wx.navigateBack();
  }
});