// pages/posts/create/create.js
const app = getApp();

Page({
  data: {
    title: '',
    content: '',
    photos: [],
    location: '',
    relatedCatId: null,
    relatedCatName: '',
    cats: [],
    showCatSelector: false,
    submitting: false,
    isEditing: false,
    postId: null,
    canSubmit: false,
    loadingCats: false,
    // 新增审核相关状态
    showAuditModal: false,
    auditMessage: ''
  },

  onLoad(options) {
    console.log('发布动态页面加载');
    
    if (options && options.id) {
      this.setData({ 
        isEditing: true,
        postId: options.id 
      });
      this.loadPostForEdit(options.id);
    }
    
    // 加载猫咪列表
    this.loadCats();
    
    wx.setNavigationBarTitle({
      title: this.data.isEditing ? '编辑动态' : '发布动态'
    });
  },

  // 检查是否可以提交
  checkCanSubmit() {
    const { title, content, submitting } = this.data;
    const titleValid = title && title.trim().length > 0;
    const contentValid = content && content.trim().length > 0;
    const canSubmit = titleValid && contentValid && !submitting;
    
    this.setData({ canSubmit });
    console.log('检查提交状态:', { titleValid, contentValid, submitting, canSubmit });
  },

  // 加载猫咪列表（保持原样）
  async loadCats() {
    if (this.data.loadingCats) return;
    
    console.log('开始从数据库加载猫咪列表...');
    this.setData({ loadingCats: true });
    
    try {
      const res = await app.request({
        url: '/api/miniapp/cats',
        method: 'GET',
        data: {
          pageSize: 100,
          is_active: 1,
          current_status: 'in_campus'
        }
      });
      
      console.log('猫咪接口响应:', res);
      
      if (res.code === 200) {
        const cats = res.data.list || [];
        console.log(`成功获取到 ${cats.length} 只猫咪`);
        
        if (cats.length === 0) {
          console.log('数据库中没有猫咪数据');
          this.setData({ 
            cats: [],
            loadingCats: false 
          });
          
          wx.showToast({
            title: '暂无猫咪数据',
            icon: 'none',
            duration: 2000
          });
          return;
        }
        
        // 处理猫咪数据
        const processedCats = cats.map(cat => {
          if (!cat.avatar_url || cat.avatar_url === '') {
            cat.avatar_url = '/images/default-cat.jpg';
          }
          
          cat.adoption_status_text = {
            'available': '可领养',
            'not_available': '不可领养',
            'pending': '审核中'
          }[cat.adoption_status] || cat.adoption_status;
          
          cat.current_status_text = {
            'in_campus': '在校内',
            'rescued': '已救助',
            'adopted': '已领养',
            'missing': '失踪',
            'passed_away': '已去世'
          }[cat.current_status] || cat.current_status;
          
          return cat;
        });
        
        this.setData({ 
          cats: processedCats,
          loadingCats: false 
        });
        
      } else {
        console.error('猫咪接口返回错误:', res.message);
        this.setData({ 
          cats: [],
          loadingCats: false 
        });
        
        wx.showToast({
          title: res.message || '加载猫咪失败',
          icon: 'error',
          duration: 2000
        });
      }
      
    } catch (error) {
      console.error('加载猫咪列表失败:', error);
      this.setData({ 
        cats: [],
        loadingCats: false 
      });
      
      wx.showToast({
        title: '加载猫咪失败',
        icon: 'error',
        duration: 2000
      });
    }
  },

  // 编辑模式下加载动态数据
  async loadPostForEdit(postId) {
    console.log('加载编辑的动态:', postId);
    
    wx.showLoading({ title: '加载中...' });
    
    try {
      const res = await app.request({
        url: '/api/miniapp/posts/' + postId,
        method: 'GET'
      });
      
      if (res.code === 200) {
        const post = res.data;
        
        // 处理图片
        if (post.photos) {
          try {
            post.photos = JSON.parse(post.photos);
          } catch (e) {
            post.photos = [];
          }
        }
        
        this.setData({
          title: post.title || '',
          content: post.content || '',
          photos: post.photos || [],
          location: post.location || '',
          relatedCatId: post.cat_id || null,
          relatedCatName: post.cat_name || ''
        });
        
        this.checkCanSubmit();
        
      } else {
        wx.showToast({
          title: res.message || '加载失败',
          icon: 'error'
        });
        setTimeout(() => wx.navigateBack(), 1500);
      }
      
    } catch (error) {
      console.error('加载动态失败:', error);
      wx.showToast({
        title: '加载失败',
        icon: 'error'
      });
      setTimeout(() => wx.navigateBack(), 1500);
    } finally {
      wx.hideLoading();
    }
  },

  // 选择照片（保持原样）
  choosePhotos() {
    wx.chooseImage({
      count: 9 - this.data.photos.length,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        this.setData({
          photos: this.data.photos.concat(res.tempFilePaths)
        });
      }
    });
  },

  // 删除照片（保持原样）
  removePhoto(e) {
    const index = e.currentTarget.dataset.index;
    const photos = [...this.data.photos];
    photos.splice(index, 1);
    this.setData({ photos });
  },

  // 输入框变化（保持原样）
  onInputChange(e) {
    const { field } = e.currentTarget.dataset;
    this.setData({
      [field]: e.detail.value
    }, () => {
      this.checkCanSubmit();
    });
  },

  // 选择关联猫咪（保持原样）
  showCatSelector() {
    console.log('显示猫咪选择器，当前猫咪数量:', this.data.cats.length);
    
    if (this.data.cats.length === 0 && !this.data.loadingCats) {
      console.log('猫咪列表为空，重新加载...');
      this.loadCats();
    }
    
    this.setData({ showCatSelector: true });
  },

  selectCat(e) {
    const cat = e.currentTarget.dataset.cat;
    console.log('选择了猫咪:', cat);
    
    this.setData({
      relatedCatId: cat.id,
      relatedCatName: cat.name,
      showCatSelector: false
    });
  },

  clearCat(e) {
    console.log('清除关联猫咪');
    if (e && e.stopPropagation) {
      e.stopPropagation();
    }
    this.setData({ 
      relatedCatId: null,
      relatedCatName: '' 
    });
  },

  closeCatSelector() {
    console.log('关闭猫咪选择器');
    this.setData({ showCatSelector: false });
  },

  // ✅ 修改后的提交动态方法（核心修改）
  async submitPost() {
    console.log('=== 开始提交动态（需审核）===');
    console.log('当前状态:', {
      canSubmit: this.data.canSubmit,
      submitting: this.data.submitting,
      title: `"${this.data.title}"`,
      content: `"${this.data.content}"`,
      photosCount: this.data.photos.length,
      location: this.data.location,
      relatedCatId: this.data.relatedCatId
    });

    const { title, content, photos, location, relatedCatId, isEditing, postId, canSubmit, submitting } = this.data;

    // 防止重复提交
    if (submitting) {
      console.log('正在提交中，忽略点击');
      return;
    }
    
    if (!canSubmit) {
      console.log('不可提交，检查原因...');
      if (!title.trim()) {
        wx.showToast({ title: '请输入标题', icon: 'error' });
      } else if (!content.trim()) {
        wx.showToast({ title: '请输入内容', icon: 'error' });
      }
      return;
    }

    console.log('开始提交流程...');
    
    // 立即更新状态，防止重复点击
    this.setData({ 
      submitting: true,
      canSubmit: false 
    });
    
    let loadingShown = false;
    
    try {
      wx.showLoading({ 
        title: isEditing ? '保存中...' : '提交中...',
        mask: true 
      });
      loadingShown = true;
      
      // 上传照片
      let uploadedPhotos = [];
      if (photos && photos.length > 0) {
        console.log('开始上传照片，数量:', photos.length);
        for (let i = 0; i < photos.length; i++) {
          const photo = photos[i];
          if (photo.startsWith('http') || photo.startsWith('https')) {
            uploadedPhotos.push(photo);
          } else {
            console.log(`上传第 ${i+1} 张照片`);
            const url = await this.uploadPhoto(photo);
            uploadedPhotos.push(url);
          }
        }
      }

      // 准备数据 - 后端会自动设置为 'pending' 状态
      const requestData = {
        title: title.trim(),
        content: content.trim(),
        photos: JSON.stringify(uploadedPhotos),
        location: location.trim()
      };

      if (relatedCatId) {
        requestData.cat_id = relatedCatId;
      }

      console.log('提交数据:', requestData);

      let res;
      if (isEditing) {
        // 编辑模式 - 保持原有状态
        res = await app.request({
          url: '/api/miniapp/posts/' + postId,
          method: 'PUT',
          data: requestData
        });
      } else {
        // ✅ 创建模式 - 后端会将状态设置为 'pending'
        res = await app.request({
          url: '/api/miniapp/posts',
          method: 'POST',
          data: requestData
        });
      }

      console.log('提交成功:', res);
      
      if (loadingShown) {
        wx.hideLoading();
        loadingShown = false;
      }
      
      if (res.code === 200) {
        if (isEditing) {
          // 编辑成功
          wx.showToast({
            title: '保存成功',
            icon: 'success',
            duration: 2000
          });
          
          setTimeout(() => {
            this.goBackWithRefresh();
          }, 1500);
        } else {
          // ✅ 新增动态 - 显示审核提示
          this.showAuditSuccess();
        }
      } else {
        throw new Error(res.message || '提交失败');
      }

    } catch (error) {
      console.error('提交失败:', error);
      
      if (loadingShown) {
        wx.hideLoading();
      }
      
      wx.showToast({
        title: error.message || '提交失败',
        icon: 'error',
        duration: 3000
      });
      
      this.setData({ 
        submitting: false,
        canSubmit: true 
      });
    }
  },

  // ✅ 新增：显示审核成功提示
  showAuditSuccess() {
    this.setData({
      showAuditModal: true,
      auditMessage: '✅ 动态已提交审核\n\n⏰ 审核状态：等待审核中\n📋 审核时间：24小时内\n👀 审核通过后将在首页显示\n\n💝 感谢您的分享！'
    });
    
    // 先显示成功提示
    wx.showToast({
      title: '提交成功，等待审核',
      icon: 'success',
      duration: 2000
    });
    
    // 8秒后自动关闭弹窗
    setTimeout(() => {
      if (this.data.showAuditModal) {
        this.closeAuditModal();
      }
    }, 8000);
  },

  // ✅ 新增：关闭审核提示
  closeAuditModal() {
    this.setData({ 
      showAuditModal: false 
    }, () => {
      // 延迟返回
      setTimeout(() => {
        this.goBackWithRefresh();
      }, 500);
    });
  },

  // ✅ 修改：返回并刷新
  goBackWithRefresh() {
    const pages = getCurrentPages();
    console.log('当前页面栈:', pages.map(p => p.route));
    
    if (pages.length > 1) {
      const prevPage = pages[pages.length - 2];
      if (prevPage && prevPage.onShow) {
        prevPage.onShow();
      }
    }
    
    wx.navigateBack({
      delta: 1
    });
  },

  // 上传照片（保持原样）
  uploadPhoto(filePath) {
    console.log('上传照片:', filePath);
    
    return new Promise((resolve, reject) => {
      wx.uploadFile({
        url: app.globalData.baseUrl + '/upload/image',
        filePath: filePath,
        name: 'file',
        header: {
          'Authorization': 'Bearer ' + app.globalData.token
        },
        success: (res) => {
          try {
            const data = JSON.parse(res.data);
            if (data.code === 200 || data.code === 0) {
              resolve(data.data.url || data.data);
            } else {
              reject(new Error(data.message || '上传失败'));
            }
          } catch (e) {
            console.error('解析上传响应失败:', e, res.data);
            reject(new Error('图片上传失败'));
          }
        },
        fail: (error) => {
          console.error('上传请求失败:', error);
          reject(error);
        }
      });
    });
  },

  // 删除动态（保持原样）
  async deletePost() {
    console.log('删除动态:', this.data.postId);
    
    wx.showModal({
      title: '提示',
      content: '确定要删除这条动态吗？',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ 
            title: '删除中...',
            mask: true 
          });
          
          try {
            const result = await app.request({
              url: '/api/miniapp/posts/' + this.data.postId,
              method: 'DELETE'
            });
            
            console.log('删除响应:', result);
            
            if (result.code === 200) {
              wx.showToast({
                title: '删除成功',
                icon: 'success'
              });
              
              setTimeout(() => {
                this.goBackWithRefresh();
              }, 1500);
            } else {
              throw new Error(result.message || '删除失败');
            }
          } catch (error) {
            console.error('删除失败:', error);
            wx.showToast({
              title: error.message || '删除失败',
              icon: 'error'
            });
          } finally {
            wx.hideLoading();
          }
        }
      }
    });
  },

  // 返回（保持原样）
  goBack() {
    wx.navigateBack();
  },

  // 阻止弹窗冒泡
  stopPropagation() {
    // 空函数，用于阻止事件冒泡
  }
});