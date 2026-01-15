// pages/posts/list/list.js
const app = getApp();

Page({
  data: {
    posts: [],
    loading: false,
    hasMore: true,
    page: 1,
    pageSize: 10,
    loadError: false,
    likeLoading: {} // 记录点赞加载状态
  },

  onLoad() {
    this.loadPosts(true);
  },

  onShow() {
    // 每次显示时刷新数据
    this.loadPosts(true);
  },

  onPullDownRefresh() {
    this.loadPosts(true);
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadPosts();
    }
  },

  // ✅ 新增：跳转到发布页面
  createPost() {
    wx.navigateTo({
      url: '/pages/posts/create/create'
    });
  },

  async loadPosts(refresh = false) {
    console.log('开始加载动态数据...');
    
    if (this.data.loading) {
      console.log('正在加载中，跳过');
      return;
    }
    
    this.setData({ 
      loading: true,
      loadError: false 
    });
    
    const currentPage = refresh ? 1 : this.data.page;
    
    try {
      const url = '/api/miniapp/posts/home';
      const params = {
        page: currentPage,
        pageSize: this.data.pageSize
      };

      console.log('请求URL:', url);
      console.log('请求参数:', params);
      
      const res = await app.request({
        url: url,
        method: 'GET',
        data: params
      });

      console.log('动态数据响应完整结构:', res);
      
      if (res.code === 200) {
        let newPosts = [];
        
        // 调试：查看返回数据结构
        console.log('返回的data字段:', res.data);
        
        // 根据不同的返回格式处理
        if (res.data && res.data.posts && Array.isArray(res.data.posts)) {
          newPosts = res.data.posts;
          console.log('从 posts 字段获取数据:', newPosts.length);
        } else if (res.data && res.data.list && Array.isArray(res.data.list)) {
          newPosts = res.data.list;
          console.log('从 list 字段获取数据:', newPosts.length);
        } else if (Array.isArray(res.data)) {
          newPosts = res.data;
          console.log('直接返回数组:', newPosts.length);
        } else {
          console.warn('未识别到数据格式:', res.data);
          newPosts = [];
        }
        
        console.log(`获取到 ${newPosts.length} 条动态`);
        
        // ✅ 重要：这里会自动过滤掉 status='pending' 的动态
        // 因为后端接口只返回 approved 和 published 状态的动态
        
        // 处理每一条动态 - 添加详细调试信息
        // pages/posts/list/list.js - 修复图片处理部分
const processedPosts = newPosts.map((post, index) => {
  console.log(`处理第 ${index + 1} 条动态:`, {
    id: post.id,
    status: post.status,
    photos_raw: post.photos,
    photos_type: typeof post.photos
  });
  
  // 🔥 修复：处理图片JSON - 更健壮的方法
  let photos = [];
  if (post.photos) {
    try {
      // 如果是字符串，尝试解析
      if (typeof post.photos === 'string') {
        const trimmed = post.photos.trim();
        // 检查是否是JSON数组
        if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
          try {
            const parsed = JSON.parse(trimmed);
            photos = Array.isArray(parsed) ? parsed : [parsed];
          } catch (jsonError) {
            console.warn('JSON解析失败，当作字符串处理:', jsonError);
            // 如果是单个URL字符串
            if (trimmed.startsWith('/uploads/') || trimmed.startsWith('http')) {
              photos = [trimmed];
            }
          }
        } else {
          // 如果不是JSON格式，直接作为数组元素
          photos = [trimmed];
        }
      } 
      // 如果已经是数组
      else if (Array.isArray(post.photos)) {
        photos = post.photos;
      }
    } catch (e) {
      console.warn('解析图片失败:', e);
      photos = [];
    }
  }
  
  console.log(`处理后的照片数组 (${photos.length}张):`, photos);
  
  // 🔥 修复：确保照片URL是完整可访问的
  const processedPhotos = photos.map(photo => {
    if (!photo) return '';
    
    // 如果是相对路径，添加基础URL
    if (photo.startsWith('/uploads/') && !photo.startsWith('http')) {
      return app.globalData.baseUrl + photo;
    }
    
    // 如果已经是完整URL，直接返回
    if (photo.startsWith('http')) {
      return photo;
    }
    
    // 其他情况，尝试作为相对路径处理
    if (photo && photo.trim()) {
      return app.globalData.baseUrl + '/' + photo.trim();
    }
    
    return '';
  }).filter(photo => photo && photo.trim() !== '');
  
  console.log(`处理后的完整照片URL (${processedPhotos.length}张):`, processedPhotos);
  
  // 🔥 修复：处理用户头像
  let userAvatar = post.user_avatar || '';
  if (userAvatar) {
    try {
      // 如果是JSON字符串，解析
      if (typeof userAvatar === 'string' && userAvatar.trim().startsWith('[')) {
        try {
          const parsed = JSON.parse(userAvatar.trim());
          if (Array.isArray(parsed) && parsed.length > 0) {
            userAvatar = parsed[0];
          }
        } catch (e) {
          console.warn('解析用户头像JSON失败:', e);
        }
      }
      
      // 确保头像URL完整
      if (userAvatar && userAvatar.startsWith('/uploads/') && !userAvatar.startsWith('http')) {
        userAvatar = app.globalData.baseUrl + userAvatar;
      }
    } catch (e) {
      console.error('处理用户头像失败:', e);
      userAvatar = '';
    }
  }
  
  // 如果没有用户头像，使用默认
  if (!userAvatar) {
    userAvatar = app.globalData.baseUrl + '/images/default-avatar.png';
  }
  
  // 格式化时间
  let timeText = '';
  if (post.created_at) {
    timeText = this.formatTime(post.created_at);
  }
  
  return {
    ...post,
    photos: processedPhotos,  // 使用处理后的完整URL数组
    user_avatar: userAvatar,
    timeText: timeText,
    // 确保其他字段
    like_count: parseInt(post.like_count) || 0,
    liked: !!post.liked,
    view_count: parseInt(post.view_count) || 0,
    user_name: post.user_name || '未知用户',
    content: post.content || ''
  };
});

        const allPosts = refresh ? processedPosts : [...this.data.posts, ...processedPosts];
        const nextPage = currentPage + 1;
        const hasMoreData = processedPosts.length >= this.data.pageSize;
        
        this.setData({
          posts: allPosts,
          loading: false,
          hasMore: hasMoreData,
          page: nextPage
        });

        if (refresh) {
          wx.stopPullDownRefresh();
          wx.showToast({
            title: '刷新成功',
            icon: 'success',
            duration: 1000
          });
        }
        
      } else {
        throw new Error(res.message || '获取动态数据失败');
      }
      
    } catch (error) {
      console.error('加载动态失败:', error);
      
      this.setData({ 
        loading: false,
        loadError: true
      });
      
      if (refresh) {
        wx.stopPullDownRefresh();
      }
      
      wx.showToast({
        title: error.message || '加载失败',
        icon: 'error',
        duration: 2000
      });
    }
  },

  // 格式化时间（保持原样）
  formatTime(timestamp) {
    if (!timestamp) return '';
    
    try {
      let date;
      if (typeof timestamp === 'string') {
        date = new Date(timestamp);
      } else if (typeof timestamp === 'number') {
        if (timestamp < 10000000000) {
          date = new Date(timestamp * 1000);
        } else {
          date = new Date(timestamp);
        }
      } else {
        return '';
      }
      
      if (isNaN(date.getTime())) return '';
      
      const now = new Date();
      const diff = Math.floor((now - date) / 1000);
      
      if (diff < 60) return '刚刚';
      if (diff < 3600) return Math.floor(diff / 60) + '分钟前';
      if (diff < 86400) return Math.floor(diff / 3600) + '小时前';
      if (diff < 2592000) return Math.floor(diff / 86400) + '天前';
      
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    } catch (e) {
      console.error('格式化时间错误:', e);
      return '';
    }
  },

  // 查看动态详情
  viewPostDetail(e) {
    const postId = e.currentTarget.dataset.id;
    
    wx.navigateTo({
      url: `/pages/posts/detail/detail?id=${postId}`
    });
  },
  // 在list.js和detail.js中都添加
onImageError(e) {
  const { index, type } = e.currentTarget.dataset;
  const url = e.detail.errMsg;
  
  console.log(`❌ 图片加载失败:`, {
    index,
    type,
    url,
    detail: e.detail
  });
  
  // 如果是动态照片
  if (type === 'post-photo') {
    const { posts } = this.data;
    if (posts && posts[index]) {
      posts[index].photos = posts[index].photos.map(photo => 
        photo === url ? app.globalData.baseUrl + '/images/default-post.jpg' : photo
      );
      this.setData({ posts });
    }
  }
  
  // 如果是用户头像
  if (type === 'user-avatar') {
    const { postInfo } = this.data;
    if (postInfo) {
      postInfo.user_avatar = app.globalData.baseUrl + '/images/default-avatar.png';
      this.setData({ postInfo });
    }
  }
},

  // 重新加载
  retryLoad() {
    this.setData({ 
      page: 1,
      posts: [],
      hasMore: true,
      loadError: false
    }, () => {
      this.loadPosts(true);
    });
  }
});