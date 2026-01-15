// pages/posts/detail/detail.js
const app = getApp();

Page({
  data: {
    postId: null,
    postInfo: null,
    loading: true,
    error: null
  },

  onLoad(options) {
    console.log('动态详情页面参数:', options);
    
    if (options && options.id) {
      const postId = options.id;
      this.setData({ postId: postId });
      this.loadPostDetail(postId);
    } else {
      this.setData({ 
        loading: false,
        error: '参数错误'
      });
      wx.showToast({
        title: '参数错误',
        icon: 'none'
      });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
    }
  },

  // 加载动态详情
  // pages/posts/detail/detail.js - 修复图片处理
// pages/posts/detail/detail.js - 改进图片处理
async loadPostDetail(postId) {
  try {
    console.log('开始加载动态详情，ID:', postId);
    
    const res = await app.request({
      url: '/api/miniapp/posts/' + postId,
      method: 'GET'
    });

    console.log('动态详情响应:', res);

    if (res.code === 200 && res.data) {
      const postData = res.data;
      
      // 🔥 修复：更健壮的照片数据处理
      let photos = [];
      if (postData.photos) {
        console.log('原始照片数据:', postData.photos, '类型:', typeof postData.photos);
        
        try {
          // 如果已经是数组
          if (Array.isArray(postData.photos)) {
            photos = postData.photos;
          } 
          // 如果是字符串
          else if (typeof postData.photos === 'string') {
            const trimmed = postData.photos.trim();
            
            // 尝试解析JSON
            if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
              try {
                const parsed = JSON.parse(trimmed);
                photos = Array.isArray(parsed) ? parsed : [parsed];
              } catch (jsonError) {
                console.warn('JSON解析失败，当作字符串处理:', jsonError);
                if (trimmed.startsWith('/uploads/') || trimmed.startsWith('http')) {
                  photos = [trimmed];
                }
              }
            } else {
              // 普通字符串，直接作为数组元素
              photos = [trimmed];
            }
          }
        } catch (e) {
          console.error('照片数据处理异常:', e);
          photos = [];
        }
      }
      
      console.log('解析后的照片数组:', photos);
      
      // 🔥 修复：确保所有照片都有完整可访问的URL
      const processedPhotos = photos.map(photo => {
        if (!photo || typeof photo !== 'string') return '';
        
        const trimmedPhoto = photo.trim();
        if (!trimmedPhoto) return '';
        
        // 如果是相对路径，添加基础URL
        if (trimmedPhoto.startsWith('/uploads/') && !trimmedPhoto.startsWith('http')) {
          return app.globalData.baseUrl + trimmedPhoto;
        }
        
        // 如果已经是完整URL，直接返回
        if (trimmedPhoto.startsWith('http')) {
          return trimmedPhoto;
        }
        
        // 如果以uploads开头但不是完整路径，补充
        if (trimmedPhoto.includes('uploads/') && !trimmedPhoto.startsWith('/')) {
          return app.globalData.baseUrl + '/' + trimmedPhoto;
        }
        
        return '';
      }).filter(photo => photo && photo.trim() !== '');
      
      console.log('处理后的完整照片URL:', processedPhotos);
      
      // 🔥 修复：处理用户头像
      let userAvatar = postData.user_avatar || '';
      if (userAvatar) {
        try {
          const trimmedAvatar = userAvatar.trim();
          
          // 处理JSON格式的头像
          if (trimmedAvatar.startsWith('[') && trimmedAvatar.endsWith(']')) {
            try {
              const parsed = JSON.parse(trimmedAvatar);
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
      
      // 🔥 修复：确保liked字段正确
      let liked = false;
      if (postData.liked !== undefined && postData.liked !== null) {
        liked = !!postData.liked;
      }
      
      // 🔥 修复：确保数值字段正确
      const like_count = parseInt(postData.like_count) || 0;
      const view_count = parseInt(postData.view_count) || 0;
      const comment_count = parseInt(postData.comment_count) || 0;
      
      const processedPost = {
        ...postData,
        photos: processedPhotos,
        user_avatar: userAvatar,
        liked: liked,
        like_count: like_count,
        view_count: view_count,
        comment_count: comment_count,
        // 格式化时间
        created_at_text: this.formatTime(postData.created_at)
      };
      
      console.log('最终处理后的动态数据:', {
        id: processedPost.id,
        photos_count: processedPost.photos.length,
        photos: processedPost.photos,
        user_avatar: processedPost.user_avatar,
        liked: processedPost.liked,
        like_count: processedPost.like_count
      });
      
      this.setData({
        postInfo: processedPost,
        loading: false
      });
      
    } else {
      throw new Error(res.message || '加载失败');
    }
    
  } catch (error) {
    console.error('加载动态详情失败:', error);
    wx.showToast({
      title: '加载失败',
      icon: 'none'
    });
    this.setData({ 
      loading: false,
      error: error.message 
    });
  }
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
  // 🔥 新增：从列表接口获取动态数据
  async loadPostFromList(postId) {
    console.log('从列表接口获取动态数据，ID:', postId);
    
    try {
      // 获取动态列表，从中找到对应的动态
      const listRes = await app.request({
        url: '/api/miniapp/posts/home',
        method: 'GET',
        data: {
          page: 1,
          limit: 50  // 获取足够的数量
        }
      });
      
      console.log('列表接口响应:', listRes);
      
      if (listRes.code === 200 && listRes.data) {
        let posts = [];
        
        // 根据你的接口格式获取数据
        if (listRes.data && listRes.data.posts && Array.isArray(listRes.data.posts)) {
          posts = listRes.data.posts;
        } else if (listRes.data && Array.isArray(listRes.data)) {
          posts = listRes.data;
        }
        
        console.log('从列表获取到', posts.length, '条动态');
        
        // 查找目标动态
        const foundPost = posts.find(post => post.id == postId);
        
        if (foundPost) {
          console.log('找到目标动态:', foundPost);
          const processedData = this.processPostData(foundPost);
          
          this.setData({
            postInfo: processedData,
            loading: false
          });
        } else {
          throw new Error('动态不存在或已被删除');
        }
      } else {
        throw new Error('获取动态列表失败');
      }
    } catch (error) {
      console.error('从列表获取动态失败:', error);
      
      this.setData({ 
        loading: false,
        error: error.message || '动态不存在'
      });
      
      wx.showToast({
        title: '动态不存在或已被删除',
        icon: 'none'
      });
    }
  },

  // 处理动态数据
  // 处理动态数据
processPostData(postData) {
  console.log('原始动态数据:', postData);
  
  const processed = { ...postData };
  
  // 处理用户头像
  if (!processed.user_avatar) {
      processed.user_avatar = '/images/default-avatar.png';
  }
  
  // 处理用户名称
  if (!processed.user_name && processed.author_name) {
      processed.user_name = processed.author_name;
  }
  if (!processed.user_name && processed.real_name) {
      processed.user_name = processed.real_name;
  }
  if (!processed.user_name) {
      processed.user_name = '未知用户';
  }
  
  // 处理猫咪名称
  if (!processed.cat_name && processed.cat_id) {
      processed.cat_name = '未命名猫咪';
  }
  
  // 处理图片
  if (processed.photos) {
      // 如果是字符串，尝试解析
      if (typeof processed.photos === 'string') {
          try {
              processed.photos = JSON.parse(processed.photos);
          } catch (e) {
              console.error('解析图片失败:', e);
              processed.photos = [];
          }
      }
      
      // 确保是数组
      if (!Array.isArray(processed.photos)) {
          processed.photos = [];
      }
  } else {
      processed.photos = [];
  }
  
  // 处理post_photos字段（如果存在）
  if (!processed.photos || processed.photos.length === 0) {
      if (processed.post_photos) {
          if (typeof processed.post_photos === 'string') {
              try {
                  processed.photos = JSON.parse(processed.post_photos);
              } catch (e) {
                  console.error('解析post_photos失败:', e);
                  processed.photos = [];
              }
          } else if (Array.isArray(processed.post_photos)) {
              processed.photos = processed.post_photos;
          }
      }
  }
  
  // 🔥 修复：确保 like_count 字段存在且有值
  if (processed.like_count === undefined || processed.like_count === null) {
      // 如果从列表数据获取，可能没有 like_count 字段
      processed.like_count = 0;
  } else {
      // 确保是数字
      processed.like_count = parseInt(processed.like_count) || 0;
  }
  
  // 🔥 修复：确保 view_count 字段存在且有值
  if (processed.view_count === undefined || processed.view_count === null) {
      processed.view_count = 0;
  } else {
      processed.view_count = parseInt(processed.view_count) || 0;
  }
  
  // 🔥 修复：确保 comment_count 字段存在且有值
  if (processed.comment_count === undefined || processed.comment_count === null) {
      processed.comment_count = 0;
  } else {
      processed.comment_count = parseInt(processed.comment_count) || 0;
  }
  
  // 处理点赞状态
  if (processed.liked === 1 || processed.liked === true || processed.liked === '1') {
      processed.liked = true;
  } else {
      processed.liked = false;
  }
  
  // 格式化时间
  if (processed.created_at) {
      processed.created_at_text = this.formatTime(processed.created_at);
  } else {
      processed.created_at_text = '';
  }
  
  // 处理内容
  if (!processed.content && processed.description) {
      processed.content = processed.description;
  }
  if (!processed.content && postData.content) {
      processed.content = postData.content;
  }
  
  // 处理标题
  if (!processed.title) {
      if (processed.cat_name) {
          processed.title = `关于${processed.cat_name}的动态`;
      } else if (processed.content && processed.content.length > 20) {
          processed.title = processed.content.substring(0, 20) + '...';
      } else {
          processed.title = processed.content || '猫咪动态';
      }
  }
  
  // 处理位置
  if (!processed.location && processed.post_location) {
      processed.location = processed.post_location;
  }
  if (!processed.location && processed.cat_location) {
      processed.location = processed.cat_location;
  }
  
  console.log('处理后的动态数据:', {
      ...processed,
      photos_count: processed.photos ? processed.photos.length : 0
  });
  
  return processed;
},

  // 格式化时间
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
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      
      return `${year}-${month}-${day} ${hours}:${minutes}`;
    } catch (e) {
      console.error('格式化时间错误:', e);
      return '';
    }
  },

  // 🔥 修复：添加 goBack 方法
  goBack() {
    console.log('返回上一页');
    wx.navigateBack();
  },

  // 查看关联猫咪
  viewRelatedCat() {
    const { postInfo } = this.data;
    if (postInfo && postInfo.cat_id) {
      wx.navigateTo({
        url: `/pages/cats/detail/detail?id=${postInfo.cat_id}`
      });
    } else {
      wx.showToast({
        title: '未关联猫咪信息',
        icon: 'none'
      });
    }
  },

  // 预览图片
  previewImage(e) {
    const index = e.currentTarget.dataset.index;
    const { postInfo } = this.data;
    
    if (postInfo && postInfo.photos && postInfo.photos.length > 0) {
      const current = postInfo.photos[index];
      const urls = postInfo.photos;
      
      wx.previewImage({
        current: current,
        urls: urls
      });
    }
  },

  // 点赞动态
  // 在 detail.js 中修改点赞功能
async toggleLike() {
  const { postInfo, postId } = this.data;
  if (!postInfo) {
      console.log('没有动态信息');
      return;
  }
  
  console.log('详情页点赞操作，当前状态:', {
      postId: postId || postInfo.id,
      liked: postInfo.liked,
      like_count: postInfo.like_count
  });
  
  wx.showLoading({
      title: '处理中...',
      mask: true
  });
  
  try {
      const targetPostId = postId || postInfo.id;
      const url = `/api/miniapp/posts/${targetPostId}/like-action`;
      
      console.log('详情页点赞:', url);
      
      const res = await app.request({
          url: url,
          method: 'POST',
          data: {}
      });
      
      console.log('详情页点赞响应:', res);
      
      if (res.code === 200) {
          // 根据API返回的数据更新
          if (res.data) {
              this.setData({
                  'postInfo.liked': res.data.liked || false,
              });
          } else {
              // 如果API没有返回data，就切换状态
              const newLikeCount = postInfo.liked ? postInfo.like_count - 1 : postInfo.like_count + 1;
              
              this.setData({
                  'postInfo.liked': !postInfo.liked,
                  'postInfo.like_count': newLikeCount
              });
          }
          
          wx.showToast({
              title: '操作成功',
              icon: 'success',
              duration: 1000
          });
      } else {
          wx.showToast({
              title: res.message || '操作失败',
              icon: 'error',
              duration: 2000
          });
      }
  } catch (error) {
      console.error('详情页点赞操作失败:', error);
      
      // 检查是否是404错误（接口不存在）
      if (error.message && (error.message.includes('404') || error.message.includes('Not Found'))) {
          console.warn('点赞API不存在，使用本地模拟');
          
          // 本地模拟点赞
          const newLikeCount = postInfo.liked ? postInfo.like_count - 1 : postInfo.like_count + 1;
          
          this.setData({
              'postInfo.liked': !postInfo.liked,
              'postInfo.like_count': newLikeCount
          });
          
          wx.showToast({
              title: postInfo.liked ? '取消点赞(本地)' : '点赞成功(本地)',
              icon: 'success',
              duration: 1000
          });
      } else {
          wx.showToast({
              title: error.message || '操作失败',
              icon: 'error',
              duration: 2000
          });
      }
  } finally {
      wx.hideLoading();
  }
},
  // 用户分享
  onShareAppMessage() {
    const { postInfo } = this.data;
    
    return {
      title: postInfo ? postInfo.title : '发现有趣的猫咪动态',
      path: `/pages/posts/detail/detail?id=${postInfo ? postInfo.id : ''}`,
      imageUrl: postInfo && postInfo.photos && postInfo.photos.length > 0 
        ? postInfo.photos[0] 
        : '/images/share-default.jpg'
    };
  }
});