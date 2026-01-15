// pages/search/search.js - 修复版本
const app = getApp();

Page({
  data: {
    searchKeyword: '',
    searchType: 'cats', // cats, posts
    searchHistory: [],
    searchResults: {
      cats: [],
      posts: []
    },
    loading: false,
    isLoadingMore: false, // 新增：区分首次加载和加载更多
    hasMore: true,
    page: {
      cats: 1,
      posts: 1
    },
    pageSize: 10,
    showResults: false,
    currentTab: 'cats',
    errorMessage: '',
    searchRequest: null // 保存当前搜索请求，用于取消
  },

  onLoad() {
    this.loadSearchHistory();
  },

  onUnload() {
    // 页面卸载时取消可能存在的请求
    this.cancelSearchRequest();
  },

  // 取消搜索请求
  cancelSearchRequest() {
    if (this.data.searchRequest) {
      try {
        // 如果使用wx.request，可以调用abort()
        if (this.data.searchRequest.abort) {
          this.data.searchRequest.abort();
        }
      } catch (error) {
        console.error('取消请求失败:', error);
      }
      this.setData({ searchRequest: null });
    }
  },

  // 加载搜索历史
  loadSearchHistory() {
    try {
      const history = wx.getStorageSync('search_history') || [];
      this.setData({ searchHistory: history.slice(0, 10) });
    } catch (error) {
      console.error('加载搜索历史失败:', error);
    }
  },

  // 保存搜索历史
  saveSearchHistory(keyword) {
    try {
      let history = wx.getStorageSync('search_history') || [];
      history = history.filter(item => item !== keyword);
      history.unshift(keyword);
      history = history.slice(0, 20);
      
      wx.setStorageSync('search_history', history);
      this.setData({ searchHistory: history.slice(0, 10) });
    } catch (error) {
      console.error('保存搜索历史失败:', error);
    }
  },

  // 搜索输入
  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value });
  },

  // 选择搜索类型
  selectSearchType(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ searchType: type });
  },

  // 搜索提交 - 优化版本
  async onSearchConfirm(e) {
    const keyword = e.detail.value || this.data.searchKeyword;
    
    if (!keyword.trim()) {
      app.showError('请输入搜索关键词');
      return;
    }

    // 取消之前的请求
    this.cancelSearchRequest();

    // 保存搜索历史
    this.saveSearchHistory(keyword);
    
    // 重置状态
    this.setData({
      searchKeyword: keyword,
      showResults: true,
      loading: true,
      isLoadingMore: false,
      hasMore: true,
      errorMessage: '',
      page: { cats: 1, posts: 1 },
      searchResults: {
        cats: [],
        posts: []
      }
    });

    try {
      await this.performSearch(keyword, true);
    } catch (error) {
      console.error('搜索失败:', error);
      this.handleSearchError(error);
    }
  },

  // 执行搜索 - 修复版本
  async performSearch(keyword, refresh = false) {
    // 不再检查loading状态，改为使用请求控制
    this.setData({ 
      errorMessage: '',
      loading: refresh ? true : false,
      isLoadingMore: refresh ? false : true
    });
    
    console.log('🔍 开始搜索:', {
      type: this.data.searchType,
      keyword: keyword,
      refresh: refresh,
      currentTab: this.data.currentTab
    });

    try {
      let results = { ...this.data.searchResults };
      
      if (this.data.searchType === 'all') {
        // 全搜索：同时获取猫咪和动态
        await this.searchAll(keyword, refresh);
      } else if (this.data.searchType === 'cats') {
        await this.searchByType('cats', keyword, refresh);
      } else if (this.data.searchType === 'posts') {
        await this.searchByType('posts', keyword, refresh);
      }
      
    } catch (error) {
      console.error('❌ 搜索过程错误:', error);
      this.handleSearchError(error);
    }
  },

  // 搜索所有类型
  async searchAll(keyword, refresh = false) {
    const currentPage = refresh ? 1 : this.data.page[this.data.currentTab];
    
    if (this.data.currentTab === 'cats') {
      const cats = await this.searchCats(keyword, currentPage);
      const newCats = refresh ? cats : [...this.data.searchResults.cats, ...cats];
      
      this.setData({
        'searchResults.cats': newCats,
        loading: false,
        isLoadingMore: false,
        hasMore: cats.length >= this.data.pageSize
      });
      
      if (refresh) {
        this.setData({ 'page.cats': 2 });
      } else {
        this.setData({ 'page.cats': this.data.page.cats + 1 });
      }
      
    } else if (this.data.currentTab === 'posts') {
      const posts = await this.searchPosts(keyword, currentPage);
      const newPosts = refresh ? posts : [...this.data.searchResults.posts, ...posts];
      
      this.setData({
        'searchResults.posts': newPosts,
        loading: false,
        isLoadingMore: false,
        hasMore: posts.length >= this.data.pageSize
      });
      
      if (refresh) {
        this.setData({ 'page.posts': 2 });
      } else {
        this.setData({ 'page.posts': this.data.page.posts + 1 });
      }
    }
  },

  // 按类型搜索
  async searchByType(type, keyword, refresh = false) {
    const currentPage = refresh ? 1 : this.data.page[type];
    
    if (type === 'cats') {
      const cats = await this.searchCats(keyword, currentPage);
      const newCats = refresh ? cats : [...this.data.searchResults.cats, ...cats];
      
      this.setData({
        'searchResults.cats': newCats,
        loading: false,
        isLoadingMore: false,
        hasMore: cats.length >= this.data.pageSize
      });
      
      if (refresh) {
        this.setData({ 'page.cats': 2 });
      } else {
        this.setData({ 'page.cats': this.data.page.cats + 1 });
      }
      
    } else if (type === 'posts') {
      const posts = await this.searchPosts(keyword, currentPage);
      const newPosts = refresh ? posts : [...this.data.searchResults.posts, ...posts];
      
      this.setData({
        'searchResults.posts': newPosts,
        loading: false,
        isLoadingMore: false,
        hasMore: posts.length >= this.data.pageSize
      });
      
      if (refresh) {
        this.setData({ 'page.posts': 2 });
      } else {
        this.setData({ 'page.posts': this.data.page.posts + 1 });
      }
    }
  },

  // 搜索猫咪 - 使用Promise.race实现超时
  async searchCats(keyword, page = 1) {
    return new Promise((resolve, reject) => {
      const searchTask = app.request({
        url: '/api/miniapp/cats',
        method: 'GET',
        data: {
          keyword: keyword.trim(),
          page: page,
          pageSize: this.data.pageSize
        }
      }).then(res => {
        console.log('🐱 猫咪搜索响应:', {
          code: res.code,
          dataLength: res.data ? (res.data.list || res.data).length : 0
        });
        
        if (res.code === 200) {
          let cats = [];
          if (res.data && res.data.list) {
            cats = res.data.list;
          } else if (Array.isArray(res.data)) {
            cats = res.data;
          }
          
          // 添加状态文本和处理图片
          const processedCats = cats.map(cat => ({
            ...cat,
            current_status_text: app.getStatusText(cat.current_status, 'current_status'),
            avatar_url: app.getSafeImageUrl(cat.avatar_url)
          }));
          
          resolve(processedCats);
        } else {
          console.warn('猫咪搜索返回非200状态:', res.message);
          resolve([]);
        }
      }).catch(error => {
        console.error('猫咪搜索请求失败:', error);
        resolve([]);
      });

      // 设置超时
      const timeout = setTimeout(() => {
        console.warn('猫咪搜索超时');
        resolve([]);
      }, 5000); // 5秒超时

      // 保存请求以便取消
      this.setData({ searchRequest: { abort: () => clearTimeout(timeout) } });
      
      searchTask.finally(() => {
        clearTimeout(timeout);
        this.setData({ searchRequest: null });
      });
    });
  },

  // 搜索动态
  async searchPosts(keyword, page = 1) {
    return new Promise((resolve, reject) => {
      const searchTask = app.request({
        url: '/api/miniapp/posts/search',
        method: 'GET',
        data: {
          keyword: keyword.trim(),
          page: page,
          pageSize: this.data.pageSize
        }
      }).then(res => {
        console.log('📝 动态搜索响应:', {
          code: res.code,
          dataLength: res.data ? (res.data.list || res.data).length : 0
        });
        
        if (res.code === 200) {
          let posts = [];
          if (res.data && res.data.list) {
            posts = res.data.list;
          } else if (Array.isArray(res.data)) {
            posts = res.data;
          }
          
          // 处理头像
          const processedPosts = posts.map(post => ({
            ...post,
            user_avatar: post.user_avatar ? app.getSafeAvatarUrl(post.user_avatar) : ''
          }));
          
          resolve(processedPosts);
        } else {
          console.warn('动态搜索返回非200状态:', res.message);
          resolve([]);
        }
      }).catch(error => {
        console.error('动态搜索请求失败:', error);
        resolve([]);
      });

      // 设置超时
      const timeout = setTimeout(() => {
        console.warn('动态搜索超时');
        resolve([]);
      }, 5000);

      // 保存请求以便取消
      this.setData({ searchRequest: { abort: () => clearTimeout(timeout) } });
      
      searchTask.finally(() => {
        clearTimeout(timeout);
        this.setData({ searchRequest: null });
      });
    });
  },

  // 处理搜索错误
  handleSearchError(error) {
    let errorMsg = '搜索失败';
    
    if (error && error.message) {
      if (error.message.includes('timeout')) {
        errorMsg = '请求超时，请重试';
      } else if (error.message.includes('network')) {
        errorMsg = '网络连接失败，请检查网络';
      } else {
        errorMsg = `搜索失败：${error.message}`;
      }
    }
    
    this.setData({
      loading: false,
      isLoadingMore: false,
      errorMessage: errorMsg
    });
    
    app.showError(errorMsg);
  },

  // 从历史记录搜索
  searchFromHistory(e) {
    const keyword = e.currentTarget.dataset.keyword;
    this.setData({ searchKeyword: keyword });
    
    // 使用防抖避免快速点击
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
    
    this.searchTimer = setTimeout(() => {
      this.onSearchConfirm({ detail: { value: keyword } });
    }, 300);
  },

  // 清空搜索历史
  clearSearchHistory() {
    wx.showModal({
      title: '提示',
      content: '确定要清空搜索历史吗？',
      success: (res) => {
        if (res.confirm) {
          try {
            wx.removeStorageSync('search_history');
            this.setData({ searchHistory: [] });
            wx.showToast({ title: '已清空', icon: 'success' });
          } catch (error) {
            console.error('清空搜索历史失败:', error);
          }
        }
      }
    });
  },

  // 切换结果tab
  switchResultTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ 
      currentTab: tab,
      errorMessage: '' // 切换tab时清空错误
    });
    
    // 如果当前tab没有数据且正在显示搜索结果，自动触发搜索
    if (this.data.showResults && this.data.searchKeyword.trim()) {
      const currentResults = this.data.searchResults[tab];
      if (currentResults.length === 0 && !this.data.loading) {
        this.performSearch(this.data.searchKeyword, false);
      }
    }
  },

  // 查看猫咪详情
  viewCatDetail(e) {
    const catId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/cats/detail/detail?id=${catId}`
    });
  },

  // 查看动态详情
  viewPostDetail(e) {
    const postId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/posts/detail/detail?id=${postId}`
    });
  },

  // 上拉加载更多
  onReachBottom() {
    if (this.data.showResults && 
        this.data.hasMore && 
        !this.data.loading && 
        !this.data.isLoadingMore &&
        this.data.searchKeyword.trim()) {
      
      console.log('⬇️ 加载更多，类型:', this.data.searchType);
      this.performSearch(this.data.searchKeyword, false);
    }
  },

  // 重试搜索
  onRetry() {
    if (this.data.searchKeyword.trim()) {
      this.onSearchConfirm({ detail: { value: this.data.searchKeyword } });
    }
  },

  // 停止加载
  stopLoading() {
    this.cancelSearchRequest();
    this.setData({ 
      loading: false,
      isLoadingMore: false,
      errorMessage: '加载已取消'
    });
  },

  // 返回
  goBack() {
    if (this.data.showResults) {
      this.setData({ showResults: false });
    } else {
      wx.navigateBack();
    }
  }
});