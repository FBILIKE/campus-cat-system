// pages/rescue/my/list/list.js
const app = getApp();

Page({
  data: {
    applications: [],
    loading: false,
    hasMore: false,
    page: 1,
    pageSize: 10,
    total: 0,
    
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
    console.log('我的救助申请页面加载，参数:', options);
    
    // 从页面栈获取导航来源
    const pages = getCurrentPages();
    console.log('当前页面栈:', pages.map(p => p.route));
    
    this.loadApplications(true);
  },

  onShow() {
    console.log('我的救助申请页面显示');
    this.loadApplications(true);
  },

  // 加载救助申请
  async loadApplications(refresh = false) {
    if (this.data.loading) return;
    
    this.setData({ loading: true });
    
    if (refresh) {
      this.setData({ 
        page: 1, 
        applications: [], 
        hasMore: true,
        total: 0
      });
    }

    try {
      const params = {
        page: this.data.page,
        page_size: this.data.pageSize
      };

      console.log('调用救助申请接口，参数:', params);

      const res = await app.request({
        url: '/api/miniapp/rescue-applications',
        method: 'GET',
        data: params
      });

      console.log('接口响应:', res);

      if (res.code === 200) {
        const newApplications = res.data?.list || [];
        const total = res.data?.total || 0;
        
        console.log(`获取到 ${newApplications.length} 条数据，总计: ${total}`);
        
        // 处理数据格式
        const processedApplications = this.processApplications(newApplications);
        
        const allApplications = refresh ? processedApplications : [...this.data.applications, ...processedApplications];
        
        // 判断是否有更多数据
        const hasMore = allApplications.length < total;
        
        this.setData({
          applications: allApplications,
          loading: false,
          hasMore: hasMore,
          total: total,
          page: refresh ? 2 : this.data.page + 1
        });
        
        console.log(`✅ 加载完成，当前数量: ${allApplications.length}, 是否有更多: ${hasMore}`);
        
      } else {
        throw new Error(res.message || '获取数据失败');
      }

      if (refresh) {
        wx.stopPullDownRefresh();
      }
      
    } catch (error) {
      console.error('加载救助申请失败:', error);
      
      let errorMsg = error.message || '加载失败';
      
      // 如果是接口不存在，提示用户
      if (error.message.includes('404') || error.message.includes('API接口不存在')) {
        errorMsg = '接口配置错误，请联系管理员';
      } else if (error.message.includes('401')) {
        errorMsg = '请先登录';
        // 跳转到登录
        app.showLoginModal();
      }
      
      wx.showToast({
        title: errorMsg,
        icon: 'none',
        duration: 2000
      });
      
      this.setData({ loading: false });
      
      if (refresh) {
        wx.stopPullDownRefresh();
      }
    }
  },

  // 处理应用数据
  processApplications(applications) {
    return applications.map(item => {
      // 处理照片数据
      let photos = [];
      let coverImage = null;
      
      if (item.photos) {
        try {
          // 解析照片JSON
          if (typeof item.photos === 'string') {
            const parsedPhotos = JSON.parse(item.photos);
            photos = Array.isArray(parsedPhotos) ? parsedPhotos : [parsedPhotos];
          } else if (Array.isArray(item.photos)) {
            photos = item.photos;
          }
          
          // 处理第一张照片作为封面
          if (photos.length > 0) {
            let firstPhoto = photos[0];
            
            // 确保URL完整
            if (firstPhoto) {
              if (firstPhoto.startsWith('/uploads/')) {
                coverImage = `${app.globalData.baseUrl}${firstPhoto}`;
              } else if (!firstPhoto.startsWith('http')) {
                coverImage = `${app.globalData.baseUrl}/uploads/rescue/${firstPhoto}`;
              } else {
                coverImage = firstPhoto;
              }
            }
          }
          
          // 处理所有照片URL
          item.photos = photos.map(photo => {
            if (!photo) return '';
            if (photo.startsWith('http')) return photo;
            if (photo.startsWith('/uploads/')) return `${app.globalData.baseUrl}${photo}`;
            return `${app.globalData.baseUrl}/uploads/rescue/${photo}`;
          }).filter(photo => photo !== '');
          
        } catch (e) {
          console.error('解析照片数据失败:', e);
          item.photos = [];
        }
      } else {
        item.photos = [];
      }
      
      // 添加封面图片
      item.coverImage = coverImage;
      
      // 格式化时间
      if (item.created_at) {
        item.timeText = this.formatTime(item.created_at);
      }
      
      // 确保必要字段存在
      item.cat_name = item.cat_name || item.cat_description?.substring(0, 10) + '...' || '未命名猫咪';
      item.location = item.location || '未知位置';
      item.situation = item.situation || '未描述';
      
      // 添加状态样式
      item.statusClass = `status-${item.status}`;
      item.urgencyClass = `urgency-${item.urgency_level || 'medium'}`;
      
      return item;
    });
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
      
      const now = new Date();
      const diff = now - date;
      
      // 1分钟内
      if (diff < 60 * 1000) {
        return '刚刚';
      }
      
      // 1小时内
      if (diff < 60 * 60 * 1000) {
        const minutes = Math.floor(diff / (60 * 1000));
        return `${minutes}分钟前`;
      }
      
      // 今天
      if (date.toDateString() === now.toDateString()) {
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        return `${hours}:${minutes}`;
      }
      
      // 昨天
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      if (date.toDateString() === yesterday.toDateString()) {
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        return `昨天 ${hours}:${minutes}`;
      }
      
      // 一周内
      if (diff < 7 * 24 * 60 * 60 * 1000) {
        const days = Math.floor(diff / (24 * 60 * 60 * 1000));
        return `${days}天前`;
      }
      
      // 更早
      const month = date.getMonth() + 1;
      const day = date.getDate();
      const hours = date.getHours().toString().padStart(2, '0');
      const minutes = date.getMinutes().toString().padStart(2, '0');
      return `${month}月${day}日 ${hours}:${minutes}`;
      
    } catch (error) {
      console.error('格式化时间错误:', error);
      return '';
    }
  },

  // 查看申请详情
  viewApplicationDetail(e) {
    if (!e.currentTarget.dataset.id) {
      console.error('没有找到申请ID');
      return;
    }
    
    const appId = e.currentTarget.dataset.id;
    console.log('查看救助申请详情:', appId);
    
    wx.navigateTo({
      url: `/pages/rescue/my/detail/detail?id=${appId}`,
      fail: (error) => {
        console.error('跳转详情页失败:', error);
        wx.showToast({
          title: '跳转失败，请稍后重试',
          icon: 'none'
        });
      }
    });
  },

  // 跳转到提交救助申请页面
  goToRescueApply() {
    console.log('跳转到提交救助申请页面');
    
    wx.navigateTo({
      url: '/pages/rescue/apply/apply',
      fail: (error) => {
        console.error('跳转申请页失败:', error);
        wx.showToast({
          title: '跳转失败',
          icon: 'none'
        });
      }
    });
  },

  // 返回 - 修复版
  goBack() {
    console.log('返回按钮被点击');
    
    // 获取页面栈
    const pages = getCurrentPages();
    console.log('当前页面栈长度:', pages.length);
    
    if (pages.length > 1) {
      // 有上一页，返回
      wx.navigateBack({
        delta: 1,
        fail: (error) => {
          console.error('返回失败:', error);
          // 如果返回失败，回到首页
          this.goToHome();
        }
      });
    } else {
      // 没有上一页，回到首页
      this.goToHome();
    }
  },

  // 回到首页
  goToHome() {
    console.log('返回首页');
    
    // 先尝试回到tab页
    const pages = getCurrentPages();
    if (pages.length === 1) {
      wx.switchTab({
        url: '/pages/index/index',
        fail: (error) => {
          console.error('切换tab失败:', error);
          // 如果tab页不存在，重定向到首页
          wx.reLaunch({
            url: '/pages/index/index',
            fail: (error) => {
              console.error('重定向失败:', error);
              wx.showToast({
                title: '返回失败',
                icon: 'none'
              });
            }
          });
        }
      });
    }
  },

  // 下拉刷新
  onPullDownRefresh() {
    console.log('下拉刷新');
    this.loadApplications(true);
  },

  // 上拉加载更多
  onReachBottom() {
    console.log('上拉加载更多');
    console.log(`当前: ${this.data.applications.length}, 总计: ${this.data.total}, 是否有更多: ${this.data.hasMore}`);
    
    if (this.data.hasMore && !this.data.loading) {
      console.log('开始加载更多数据...');
      this.loadApplications();
    } else if (!this.data.hasMore) {
      console.log('没有更多数据了');
      wx.showToast({
        title: '没有更多数据了',
        icon: 'none',
        duration: 1500
      });
    }
  },

  // 分享
  onShareAppMessage() {
    return {
      title: '校园猫咪救助申请',
      path: '/pages/rescue/my/list/list'
    };
  }
});