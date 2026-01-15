// pages/profile/edit/edit.js - 重构为JSON格式头像
const app = getApp();

Page({
  data: {
    userInfo: null,
    formData: {
      real_name: '',
      department: '',
      student_id: '',
      phone: '',
      email: ''
    },
    // 🔥 改为数组格式，支持多张头像（虽然通常只显示第一张）
    tempAvatar: ['/images/default-avatar.png'],
    originalAvatar: null,
    loading: false,
    // 🔥 新增：当前选中的头像索引
    currentAvatarIndex: 0
  },

  onLoad() {
    const userInfo = app.globalData.userInfo;
    if (!userInfo) {
      wx.showToast({
        title: '请先登录',
        icon: 'error',
        success: () => {
          wx.navigateBack();
        }
      });
      return;
    }
    
    console.log('用户ID:', userInfo.id);
    
    // 🔥 处理头像数据：支持字符串和JSON格式
    let avatarArray = ['/images/default-avatar.png'];
    if (userInfo.avatar_url) {
      try {
        // 尝试解析为JSON数组
        if (userInfo.avatar_url.startsWith('[')) {
          avatarArray = JSON.parse(userInfo.avatar_url);
        } else if (userInfo.avatar_url.startsWith('/')) {
          // 如果是单个路径，转换为数组
          avatarArray = [userInfo.avatar_url];
        }
      } catch (e) {
        console.log('头像数据解析失败，使用默认:', e);
        avatarArray = ['/images/default-avatar.png'];
      }
    }
    
    // 🔥 转换头像URL为可显示的完整URL
    const displayAvatars = avatarArray.map(avatar => {
      if (avatar === '/images/default-avatar.png' || !avatar) {
        return '/images/default-avatar.png';
      }
      // 如果是相对路径，拼接完整URL
      if (avatar.startsWith('/uploads/')) {
        return app.globalData.baseUrl + avatar;
      }
      return avatar;
    });
    
    this.setData({
      userInfo: userInfo,
      formData: {
        real_name: userInfo.real_name || '',
        department: userInfo.department || '',
        student_id: userInfo.student_id || '',
        phone: userInfo.phone || '',
        email: userInfo.email || ''
      },
      tempAvatar: displayAvatars,
      originalAvatar: userInfo.avatar_url // 保存原始数据
    });
    
    console.log('用户头像数据:', {
      original: userInfo.avatar_url,
      processed: displayAvatars
    });
  },

  // 🔥 修改：选择头像（可以选择多张，但通常只选一张）
  chooseAvatar() {
    wx.chooseImage({
      count: 1, // 头像通常只选一张，但可以修改为多张
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (chooseRes) => {
        const tempFilePaths = chooseRes.tempFilePaths;
        console.log('选择的头像临时路径:', tempFilePaths);
        
        // 🔥 上传头像到服务器
        this.uploadAndAddAvatar(tempFilePaths[0]);
      },
      fail: (err) => {
        console.error('选择图片失败:', err);
      }
    });
  },

  // 🔥 新增：上传头像并添加到数组
  async uploadAndAddAvatar(tempFilePath) {
    wx.showLoading({ title: '上传中...', mask: true });
    
    try {
      // 参考动态的上传方式
      const uploadedUrl = await this.uploadAvatarToServer(tempFilePath);
      console.log('头像上传成功，服务器返回:', uploadedUrl);
      
      // 🔥 更新头像数组（头像通常只保留最新的一张）
      const newAvatars = [uploadedUrl]; // 只保留最新的一张
      
      // 更新显示的头像
      this.setData({ 
        tempAvatar: [app.globalData.baseUrl + uploadedUrl + '?t=' + Date.now()]
      });
      
      wx.showToast({
        title: '头像已更新',
        icon: 'success'
      });
      
    } catch (error) {
      console.error('头像上传失败:', error);
      wx.showToast({
        title: '上传失败',
        icon: 'error'
      });
    } finally {
      wx.hideLoading();
    }
  },

  // 🔥 修改：上传头像方法（参照动态上传方式）
  uploadAvatarToServer(filePath) {
    return new Promise((resolve, reject) => {
      if (!filePath) {
        reject(new Error('没有选择头像'));
        return;
      }
      
      wx.uploadFile({
        url: app.globalData.baseUrl + '/api/miniapp/upload',
        filePath: filePath,
        name: 'file',
        formData: { 
          type: 'avatar'
        },
        header: {
          'Authorization': 'Bearer ' + app.globalData.token
        },
        success: (res) => {
          try {
            const data = JSON.parse(res.data);
            console.log('上传响应:', data);
            
            if (res.statusCode === 200 && data.code === 200) {
              let avatarUrl = '';
              
              // 处理服务器返回的URL（参照动态上传格式）
              if (data.data && data.data.url) {
                avatarUrl = data.data.url; // 相对路径：/uploads/avatars/xxx.jpg
              } else if (data.data) {
                avatarUrl = data.data;
              }
              
              if (avatarUrl) {
                console.log('成功获取头像URL:', avatarUrl);
                resolve(avatarUrl);
              } else {
                reject(new Error('服务器未返回头像URL'));
              }
            } else {
              reject(new Error(data.message || '上传失败'));
            }
          } catch (e) {
            reject(new Error('服务器响应异常'));
          }
        },
        fail: (error) => {
          reject(new Error('网络错误: ' + error.errMsg));
        }
      });
    });
  },

  // 🔥 修改：保存修改
  async saveChanges() {
    if (this.data.loading) return;
    
    if (!this.validateForm()) {
      return;
    }
    
    this.setData({ loading: true });
    wx.showLoading({ title: '保存中...', mask: true });
    
    try {
      const updateData = { ...this.data.formData };
      
      // 🔥 处理头像数据：转换为JSON格式保存
      // 注意：tempAvatar 中是显示用的完整URL，需要转换为相对路径
      let avatarJson = '[]';
      if (this.data.tempAvatar && this.data.tempAvatar.length > 0) {
        const avatarUrls = this.data.tempAvatar.map(url => {
          // 如果是完整URL，转换为相对路径
          if (url.includes(app.globalData.baseUrl + '/uploads/')) {
            return url.replace(app.globalData.baseUrl, '');
          }
          return url;
        });
        avatarJson = JSON.stringify(avatarUrls);
      }
      
      // 🔥 将JSON格式的头像数据添加到更新数据中
      updateData.avatar_url = avatarJson;
      
      console.log('更新用户数据（包含JSON头像）:', updateData);
      
      // 调用更新接口
      const res = await app.request({
        url: '/api/miniapp/users/profile',
        method: 'PUT',
        data: updateData,
        hasToken: true
      });
      
      wx.hideLoading();
      
      console.log('保存响应:', res);
      
      if (res.code === 200) {
        // 重新获取最新的用户信息
        const newUserInfo = await this.fetchUserProfile();
        if (newUserInfo) {
          console.log('重新获取的用户信息:', newUserInfo);
          app.globalData.userInfo = newUserInfo;
          wx.setStorageSync('userInfo', newUserInfo);
        }
        
        wx.showToast({
          title: '保存成功',
          icon: 'success',
          duration: 1500,
          success: () => {
            setTimeout(() => {
              wx.navigateBack({
                success: () => {
                  // 通知profile页面刷新
                  const pages = getCurrentPages();
                  const prevPage = pages[pages.length - 2];
                  if (prevPage && prevPage.route === 'pages/profile/profile') {
                    prevPage.loadUserData && prevPage.loadUserData();
                  }
                }
              });
            }, 1500);
          }
        });
        
      } else {
        throw new Error(res.message || '保存失败');
      }
      
    } catch (error) {
      console.error('保存失败:', error);
      wx.hideLoading();
      wx.showToast({
        title: error.message || '保存失败',
        icon: 'error',
        duration: 3000
      });
    } finally {
      this.setData({ loading: false });
    }
  },

  // 🔥 新增：删除头像
  removeAvatar(e) {
    const index = e.currentTarget.dataset.index;
    const tempAvatar = [...this.data.tempAvatar];
    
    wx.showModal({
      title: '提示',
      content: '确定要删除这个头像吗？',
      success: (res) => {
        if (res.confirm) {
          tempAvatar.splice(index, 1);
          
          // 如果没有头像了，使用默认头像
          if (tempAvatar.length === 0) {
            tempAvatar.push('/images/default-avatar.png');
          }
          
          this.setData({ tempAvatar });
        }
      }
    });
  },

  // 🔥 新增：预览头像
  previewAvatar(e) {
    const index = e.currentTarget.dataset.index;
    const urls = this.data.tempAvatar;
    
    wx.previewImage({
      current: urls[index],
      urls: urls
    });
  },

  // 🔥 新增：设置为默认头像
  setAsDefaultAvatar(e) {
    const index = e.currentTarget.dataset.index;
    const tempAvatar = [...this.data.tempAvatar];
    
    // 将选中的头像移到第一个位置
    const selectedAvatar = tempAvatar.splice(index, 1)[0];
    tempAvatar.unshift(selectedAvatar);
    
    this.setData({ 
      tempAvatar,
      currentAvatarIndex: 0 
    });
    
    wx.showToast({
      title: '已设为默认头像',
      icon: 'success'
    });
  },

  // 获取最新的用户信息
  async fetchUserProfile() {
    try {
      const res = await app.request({
        url: '/api/miniapp/users/profile',
        method: 'GET',
        hasToken: true
      });
      
      console.log('重新获取用户信息响应:', res);
      
      if (res.code === 200) {
        return res.data;
      }
    } catch (error) {
      console.error('获取用户信息失败:', error);
    }
    return null;
  },

  // 验证表单
  validateForm() {
    const { real_name, phone, email } = this.data.formData;
    
    // 验证姓名必填
    if (!real_name || real_name.trim() === '') {
      wx.showToast({
        title: '请输入姓名',
        icon: 'none'
      });
      return false;
    }
    
    // 验证手机号格式
    if (phone && !/^1[3-9]\d{9}$/.test(phone)) {
      wx.showToast({
        title: '手机号格式不正确',
        icon: 'none'
      });
      return false;
    }
    
    // 验证邮箱格式
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      wx.showToast({
        title: '邮箱格式不正确',
        icon: 'none'
      });
      return false;
    }
    
    return true;
  },

  // 表单输入变化
  onInputChange(e) {
    const { field } = e.currentTarget.dataset;
    const value = e.detail.value;
    
    this.setData({
      [`formData.${field}`]: value
    });
  },

  // 返回
  goBack() {
    wx.navigateBack();
  }
});