// pages/cats/create/create.js - 修复版
const app = getApp();

Page({
  data: {
    // 猫咪信息
    name: '',
    gender: 'unknown',
    age: '',
    color: '',
    health_status: 'unknown',
    personality: '',
    sterilization_status: 'unknown',
    vaccination_status: 'unknown',
    location: '',
    current_status: 'in_campus',
    description: '',
    
    // 头像和照片
    avatarTempPath: '/images/default-cat.jpg',
    photos: [],
    
    // 索引值和显示文本
    genderIndex: 0,
    genderText: '未知',
    healthStatusIndex: 0,
    healthStatusText: '未知',
    sterilizationIndex: 0,
    sterilizationText: '未知',
    vaccinationIndex: 0,
    vaccinationText: '未知',
    statusIndex: 0,
    statusText: '在校',
    
    // 字符长度
    personalityLength: 0,
    descriptionLength: 0,
    
    // 状态
    uploading: false,
    submitting: false,
    
    // 选项列表
    genderOptions: [
      { label: '未知', value: 'unknown' },
      { label: '公', value: 'male' },
      { label: '母', value: 'female' }
    ],
    healthStatusOptions: [
      { label: '未知', value: 'unknown' },
      { label: '健康', value: 'healthy' },
      { label: '生病', value: 'ill' },
      { label: '康复中', value: 'recovering' }
    ],
    sterilizationOptions: [
      { label: '未知', value: 'unknown' },
      { label: '已绝育', value: 'yes' },
      { label: '未绝育', value: 'no' }
    ],
    vaccinationOptions: [
      { label: '未知', value: 'unknown' },
      { label: '已接种', value: 'vaccinated' },
      { label: '未接种', value: 'not_vaccinated' }
    ],
    statusOptions: [
      { label: '在校', value: 'in_campus' },
      { label: '已救助', value: 'rescued' },
      { label: '已领养', value: 'adopted' },
      { label: '走失', value: 'missing' },
      { label: '去世', value: 'passed_away' }
    ]
  },

  onLoad() {
    // 检查权限：必须是队长
    if (!app.hasPermission('canCreateCat')) {
      wx.showModal({
        title: '权限不足',
        content: '只有队长可以创建猫咪信息',
        showCancel: false,
        success: () => {
          wx.navigateBack();
        }
      });
      return;
    }
    
    console.log('进入创建猫咪页面，用户有权限');
    this.setData({
      photos: ['https://via.placeholder.com/300x200'],
      avatarTempPath: 'https://via.placeholder.com/300x200'
    });
  },

  // 选择头像
  chooseAvatar() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        this.setData({
          avatarTempPath: res.tempFilePaths[0]
        });
      }
    });
  },

  // 选择照片
  choosePhotos() {
    const remainingCount = 9 - this.data.photos.length;
    if (remainingCount <= 0) return;
    
    wx.chooseImage({
      count: remainingCount,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        // 移除默认图片（如果是占位图）
        let currentPhotos = [...this.data.photos];
        if (currentPhotos.length === 1 && currentPhotos[0].startsWith('https://via.placeholder.com')) {
          currentPhotos = [];
        }
        
        this.setData({
          photos: currentPhotos.concat(res.tempFilePaths)
        });
      }
    });
  },

  // 删除照片
  removePhoto(e) {
    const index = e.currentTarget.dataset.index;
    const photos = [...this.data.photos];
    photos.splice(index, 1);
    this.setData({ photos });
  },

  // 输入框变化
  onInputChange(e) {
    const { field } = e.currentTarget.dataset;
    const value = e.detail.value;
    
    this.setData({
      [field]: value
    });
    
    // 更新字符长度
    if (field === 'personality') {
      this.setData({
        personalityLength: value.length
      });
    } else if (field === 'description') {
      this.setData({
        descriptionLength: value.length
      });
    }
  },

  // 选择器变化
  onPickerChange(e) {
    const { field } = e.currentTarget.dataset;
    const valueIndex = parseInt(e.detail.value);
    
    let value, text, indexKey, textKey;
    
    switch(field) {
      case 'gender':
        value = this.data.genderOptions[valueIndex].value;
        text = this.data.genderOptions[valueIndex].label;
        indexKey = 'genderIndex';
        textKey = 'genderText';
        break;
      case 'health_status':
        value = this.data.healthStatusOptions[valueIndex].value;
        text = this.data.healthStatusOptions[valueIndex].label;
        indexKey = 'healthStatusIndex';
        textKey = 'healthStatusText';
        break;
      case 'sterilization_status':
        value = this.data.sterilizationOptions[valueIndex].value;
        text = this.data.sterilizationOptions[valueIndex].label;
        indexKey = 'sterilizationIndex';
        textKey = 'sterilizationText';
        break;
      case 'vaccination_status':
        value = this.data.vaccinationOptions[valueIndex].value;
        text = this.data.vaccinationOptions[valueIndex].label;
        indexKey = 'vaccinationIndex';
        textKey = 'vaccinationText';
        break;
      case 'current_status':
        value = this.data.statusOptions[valueIndex].value;
        text = this.data.statusOptions[valueIndex].label;
        indexKey = 'statusIndex';
        textKey = 'statusText';
        break;
    }
    
    if (value && text && indexKey && textKey) {
      this.setData({
        [field]: value,
        [indexKey]: valueIndex,
        [textKey]: text
      });
    }
  },

  // 提交表单
  // pages/cats/create/create.js - 修改提交处理逻辑
// pages/cats/create/create.js - 修改后的 submitForm 方法
async submitForm() {
  const { name, gender, age, color, health_status, personality,
          sterilization_status, vaccination_status, location,
          current_status, description, avatarTempPath, photos } = this.data;
  
  // 验证必填项
  if (!name.trim()) {
    wx.showToast({
      title: '请输入猫咪名称',
      icon: 'none'
    });
    return;
  }
  
  if (!location.trim()) {
    wx.showToast({
      title: '请输入猫咪常出没地点',
      icon: 'none'
    });
    return;
  }
  
  this.setData({ 
    submitting: true,
    uploading: true 
  });
  
  wx.showLoading({ title: '提交中...', mask: true });
  
  try {
    console.log('🎯 开始创建猫咪流程');
    
    let avatarUrl = 'https://via.placeholder.com/300x200';
    let uploadedPhotos = [];
    
    // 1. 上传头像（可选）
    if (avatarTempPath && avatarTempPath.startsWith('wxfile://')) {
      console.log('👤 上传头像...');
      try {
        const uploadedAvatar = await this.uploadImageToServer(avatarTempPath, 'avatar');
        if (uploadedAvatar && uploadedAvatar.startsWith('/uploads/')) {
          avatarUrl = app.globalData.baseUrl + uploadedAvatar;
        }
      } catch (error) {
        console.error('❌ 头像上传失败，使用默认:', error);
      }
    }
    
    // 2. 上传猫咪照片（必须至少一张）
    console.log(`📸 处理 ${photos.length} 张照片...`);
    
    if (photos.length > 0) {
      for (let i = 0; i < photos.length; i++) {
        const photo = photos[i];
        if (photo && photo.startsWith('wxfile://')) {
          try {
            const url = await this.uploadImageToServer(photo, 'cat_photo');
            if (url && url.startsWith('/uploads/')) {
              const fullUrl = app.globalData.baseUrl + url;
              uploadedPhotos.push(fullUrl);
              console.log(`✅ 照片 ${i+1} 上传成功:`, fullUrl);
            }
          } catch (error) {
            console.error(`❌ 照片 ${i+1} 上传失败:`, error);
          }
        } else if (photo && photo.startsWith('https://via.placeholder.com')) {
          // 如果是占位图，直接添加
          uploadedPhotos.push(photo);
        }
      }
    }
    
    // 🔥 关键：如果没有任何照片，使用默认占位图
    if (uploadedPhotos.length === 0) {
      console.log('⚠️ 没有照片，添加默认占位图');
      uploadedPhotos = ['https://via.placeholder.com/300x200'];
    }
    
    // 🔥 关键：如果头像也是占位图，使用第一张照片作为头像
    if (avatarUrl === 'https://via.placeholder.com/300x200' && uploadedPhotos.length > 0) {
      avatarUrl = uploadedPhotos[0];
    }
    
    console.log('📊 最终图片数据:', {
      头像: avatarUrl,
      照片数量: uploadedPhotos.length,
      照片: uploadedPhotos
    });
    
    // 3. 准备提交数据
    const submitData = {
      name: name.trim(),
      gender: gender || 'unknown',
      age: age ? age.trim() : '',
      color: color ? color.trim() : '',
      health_status: health_status || 'unknown',
      personality: personality ? personality.trim() : '',
      sterilization_status: sterilization_status || 'unknown',
      vaccination_status: vaccination_status || 'unknown',
      location: location.trim(),
      current_status: current_status || 'in_campus',
      description: description ? description.trim() : '',
      // 🔥 确保格式与旧猫咪一致
      avatar_url: avatarUrl,
      photos: JSON.stringify(uploadedPhotos)  // 必须是JSON字符串
    };
    
    console.log('📤 提交数据:', submitData);
    
    // 4. 创建猫咪
    const res = await app.request({
      url: '/api/miniapp/cats',
      method: 'POST',
      data: submitData
    });
    
    console.log('📥 创建响应:', res);
    
    if (res.code === 200) {
      wx.showToast({
        title: '创建成功',
        icon: 'success'
      });
      
      setTimeout(() => {
        const pages = getCurrentPages();
        const prevPage = pages[pages.length - 2];
        if (prevPage && prevPage.loadCats) {
          prevPage.loadCats(true);
        }
        wx.navigateBack();
      }, 1500);
    } else {
      throw new Error(res.message || '创建失败');
    }
    
  } catch (error) {
    console.error('❌ 创建失败:', error);
    wx.showToast({
      title: error.message || '创建失败',
      icon: 'error'
    });
  } finally {
    this.setData({ submitting: false, uploading: false });
  }
},
// 上传图片到服务器的辅助函数
// 简化上传函数
uploadImageToServer(filePath, type = 'cat_photo') {
  return new Promise((resolve, reject) => {
    const token = wx.getStorageSync('token');
    if (!token) {
      reject(new Error('请先登录'));
      return;
    }
    
    const uploadUrl = app.globalData.baseUrl + 
      (type === 'avatar' ? '/api/miniapp/upload' : '/api/miniapp/cats/upload');
    
    wx.uploadFile({
      url: uploadUrl,
      filePath: filePath,
      name: 'photos',
      header: {
        'Authorization': 'Bearer ' + token
      },
      success: (res) => {
        if (res.statusCode === 200) {
          try {
            const data = JSON.parse(res.data);
            if (data.code === 200 && data.data && data.data.photos && data.data.photos.length > 0) {
              resolve(data.data.photos[0]);
            } else {
              reject(new Error(data.message || '上传失败'));
            }
          } catch (e) {
            reject(new Error('解析失败'));
          }
        } else {
          reject(new Error(`上传失败: ${res.statusCode}`));
        }
      },
      fail: (error) => {
        reject(error);
      }
    });
  });
},
// pages/cats/create/create.js - 修改上传函数
uploadImageToServer(filePath, type = 'cat_photo') {
  return new Promise((resolve, reject) => {
    console.log('🔄 上传图片，路径:', filePath, '类型:', type);
    
    const token = wx.getStorageSync('token');
    if (!token) {
      reject(new Error('请先登录'));
      return;
    }
    
    // 🔥 关键：使用正确的上传接口
    let uploadUrl = app.globalData.baseUrl;
    if (type === 'avatar') {
      uploadUrl += '/api/miniapp/upload';  // 头像上传接口
    } else {
      uploadUrl += '/api/miniapp/cats/upload';  // 猫咪照片上传接口
    }
    
    console.log('🌐 上传到:', uploadUrl);
    
    wx.uploadFile({
      url: uploadUrl,
      filePath: filePath,
      name: 'photos',
      header: {
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'multipart/form-data'
      },
      success: (res) => {
        console.log('📨 上传响应:', res);
        
        if (res.statusCode === 200) {
          try {
            const data = JSON.parse(res.data);
            console.log('📊 解析后的数据:', data);
            
            if (data.code === 200 && data.data && data.data.photos && data.data.photos.length > 0) {
              const url = data.data.photos[0];
              
              // 🔥 关键验证：确保返回的是服务器路径
              if (url && url.startsWith('/uploads/')) {
                console.log('✅ 上传成功，服务器路径:', url);
                resolve(url);
              } else {
                console.error('❌ 返回的不是服务器路径:', url);
                reject(new Error('图片上传失败：返回路径不正确'));
              }
            } else {
              reject(new Error(data.message || '上传失败'));
            }
          } catch (e) {
            console.error('❌ 解析失败:', e);
            reject(new Error('解析响应失败'));
          }
        } else {
          console.error('❌ HTTP错误:', res.statusCode);
          reject(new Error(`上传失败，状态码：${res.statusCode}`));
        }
      },
      fail: (error) => {
        console.error('❌ 网络错误:', error);
        reject(error);
      }
    });
  });
},

  // 返回
  goBack() {
    wx.navigateBack();
  }
});