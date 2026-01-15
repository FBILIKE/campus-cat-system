// pages/adoption/feedbacks/feedbacks.js
const app = getApp();

Page({
  data: {
    feedbacks: [],
    loading: false,
    hasMore: false,
    page: 1,
    pageSize: 10,
    searchKeyword: '',
    userRole: '',
    adoptionId: null,
    adoptionInfo: null,
    mode: 'all',
    allFeedbacks: [], // 存储所有反馈数据
    filteredFeedbacks: [] // 存储过滤后的反馈数据
  },

  onLoad(options) {
    console.log('feedbacks页面参数:', options);
    
    // 检查权限
    const userInfo = app.globalData.userInfo;
    if (!userInfo || (userInfo.role !== 'team_leader' && userInfo.role !== 'admin')) {
      wx.showModal({
        title: '权限不足',
        content: '只有队长和管理员可以查看所有反馈',
        showCancel: false,
        success: () => wx.navigateBack()
      });
      return;
    }
    
    this.setData({ userRole: userInfo.role });
    
    // 判断模式
    if (options && options.id) {
      // 特定领养的反馈
      this.setData({ 
        adoptionId: options.id,
        mode: 'specific'
      });
      this.loadAdoptionInfo(options.id);
    }
    
    // 加载反馈数据
    this.loadFeedbacks(true);
  },

  // 加载领养信息（仅特定模式）
  async loadAdoptionInfo(adoptionId) {
    try {
      // 直接从列表中查找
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
          // 处理图片URL
          if (found.cat_avatar && found.cat_avatar.includes('via.placeholder.com')) {
            found.cat_avatar = '/images/default-cat.jpg';
          }
          
          this.setData({
            adoptionInfo: found
          });
          
          // 设置标题为猫咪名字
          wx.setNavigationBarTitle({
            title: `${found.cat_name}的反馈`
          });
        } else {
          console.warn('未找到领养信息:', adoptionId);
        }
      }
    } catch (error) {
      console.error('加载领养信息失败:', error);
    }
  },

  // 加载反馈数据
  async loadFeedbacks(refresh = false) {
    if (this.data.loading) return;
    
    this.setData({ loading: true });
    
    if (refresh) {
      this.setData({ 
        page: 1, 
        feedbacks: [], 
        allFeedbacks: [],
        filteredFeedbacks: [],
        hasMore: true 
      });
    }

    try {
      const params = {
        page: this.data.page,
        page_size: this.data.pageSize
      };

      // 添加搜索条件
      if (this.data.searchKeyword) {
        params.search = this.data.searchKeyword.trim();
      }

      console.log('加载反馈参数:', params);

      const res = await app.request({
        url: '/api/miniapp/adoption-feedbacks',
        method: 'GET',
        data: params
      });

      if (res.code === 200) {
        const newFeedbacks = res.data?.list || [];
        
        // 处理数据
        const processedFeedbacks = newFeedbacks.map(fb => {
          const submittedAt = fb.submitted_at || fb.created_at;
          fb.submitted_at_formatted = this.formatTime(submittedAt);
          return fb;
        });
        
        // 保存所有数据
        const allFeedbacks = refresh ? 
          processedFeedbacks : 
          [...this.data.allFeedbacks, ...processedFeedbacks];
        
        // 根据模式过滤数据
        let filteredFeedbacks = allFeedbacks;
        if (this.data.mode === 'specific' && this.data.adoptionId) {
          filteredFeedbacks = allFeedbacks.filter(fb => 
            fb.adoption_id == this.data.adoptionId || 
            (fb.adoption_application && fb.adoption_application.id == this.data.adoptionId)
          );
        }
        
        // 分页显示
        const startIndex = (this.data.page - 1) * this.data.pageSize;
        const endIndex = startIndex + this.data.pageSize;
        const pageFeedbacks = filteredFeedbacks.slice(startIndex, endIndex);
        
        this.setData({
          feedbacks: refresh ? pageFeedbacks : [...this.data.feedbacks, ...pageFeedbacks],
          allFeedbacks: allFeedbacks,
          filteredFeedbacks: filteredFeedbacks,
          loading: false,
          hasMore: processedFeedbacks.length >= this.data.pageSize,
          page: this.data.page + 1
        });
        
        console.log(`模式：${this.data.mode}，总数：${filteredFeedbacks.length}，当前显示：${pageFeedbacks.length}`);
        
      } else {
        throw new Error(res.message || '获取数据失败');
      }
      
    } catch (error) {
      console.error('加载失败:', error);
      wx.showToast({
        title: error.message || '加载失败',
        icon: 'none'
      });
      this.setData({ loading: false });
    }
  },

  // 搜索输入
  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value });
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.filterAndDisplayFeedbacks();
    }, 500);
  },

  // 过滤并显示反馈数据
  filterAndDisplayFeedbacks() {
    const { allFeedbacks, mode, adoptionId, searchKeyword } = this.data;
    
    // 第一步：根据模式过滤
    let filtered = allFeedbacks;
    if (mode === 'specific' && adoptionId) {
      filtered = allFeedbacks.filter(fb => 
        fb.adoption_id == adoptionId || 
        (fb.adoption_application && fb.adoption_application.id == adoptionId)
      );
    }
    
    // 第二步：根据搜索关键词过滤
    if (searchKeyword) {
      const keyword = searchKeyword.toLowerCase().trim();
      filtered = filtered.filter(fb => {
        return (
          (fb.cat_name && fb.cat_name.toLowerCase().includes(keyword)) ||
          (fb.user_name && fb.user_name.toLowerCase().includes(keyword)) ||
          (fb.description && fb.description.toLowerCase().includes(keyword))
        );
      });
    }
    
    // 重置分页
    this.setData({
      filteredFeedbacks: filtered,
      page: 1,
      feedbacks: filtered.slice(0, this.data.pageSize),
      hasMore: filtered.length > this.data.pageSize
    });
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
      // 从已过滤的数据中加载更多
      const { filteredFeedbacks, page, pageSize } = this.data;
      const startIndex = page * pageSize;
      const endIndex = startIndex + pageSize;
      const moreFeedbacks = filteredFeedbacks.slice(startIndex, endIndex);
      
      if (moreFeedbacks.length > 0) {
        this.setData({
          feedbacks: [...this.data.feedbacks, ...moreFeedbacks],
          page: page + 1,
          hasMore: endIndex < filteredFeedbacks.length
        });
      } else {
        this.setData({ hasMore: false });
      }
    }
  }
});