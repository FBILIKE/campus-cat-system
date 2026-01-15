// pages/cats/edit/edit.js - 修复图片处理的完整版本
const app = getApp();

Page({
  data: {
    catId: null,
    isEditing: false,
    formData: {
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
      adoption_status: 'not_available',
      rescue_status: 'need_rescue',
      description: ''
    },
    loading: false,
    submitting: false,
    avatarTempPath: '',
    photosTemp: [],
    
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
    currentStatusOptions: [
      { label: '在校', value: 'in_campus' },
      { label: '已救助', value: 'rescued' },
      { label: '已领养', value: 'adopted' },
      { label: '走失', value: 'missing' },
      { label: '去世', value: 'passed_away' }
    ],
    adoptionStatusOptions: [
      { label: '可领养', value: 'available' },
      { label: '不可领养', value: 'not_available' },
      { label: '审核中', value: 'pending' }
    ],
    rescueStatusOptions: [
      { label: '需要救助', value: 'need_rescue' },
      { label: '救助中', value: 'rescuing' },
      { label: '已救助', value: 'rescued' }
    ],
    
    // 选择器索引
    genderIndex: 0,
    healthStatusIndex: 0,
    sterilizationIndex: 0,
    vaccinationIndex: 0,
    currentStatusIndex: 0,
    adoptionStatusIndex: 0,
    rescueStatusIndex: 0,
    
    // 显示文本
    selectedGenderLabel: '未知',
    selectedHealthStatusLabel: '未知',
    selectedSterilizationLabel: '未知',
    selectedVaccinationLabel: '未知',
    selectedCurrentStatusLabel: '在校',
    selectedAdoptionStatusLabel: '不可领养',
    selectedRescueStatusLabel: '需要救助',
    
    // 字数统计
    personalityCount: 0,
    descriptionCount: 0
  },

  onLoad(options) {
    console.log('编辑页面加载，参数:', options);
    
    if (options && options.id) {
      this.setData({
        catId: options.id,
        isEditing: true
      });
      this.loadCatData(options.id);
    } else {
      // 添加模式
      this.setData({
        isEditing: false,
        avatarTempPath: '/images/default-cat.jpg'
      });
    }
  },

  // 🔥 修复：加载猫咪数据 - 添加图片防缓存处理
  async loadCatData(catId) {
    this.setData({ loading: true });
    
    try {
      const res = await app.request({
        url: '/api/miniapp/cats/' + catId,
        method: 'GET'
      });
      
      console.log('猫咪数据响应:', res);
      
      if (res.code === 200 && res.data) {
        const catData = res.data;
        
        // 🔥 修复：处理照片 - 过滤临时文件
        let photos = [];
        if (catData.photos) {
          try {
            if (typeof catData.photos === 'string') {
              photos = JSON.parse(catData.photos);
            } else if (Array.isArray(catData.photos)) {
              photos = catData.photos;
            }
            // 🔥 修复：过滤掉临时文件路径
            photos = photos.filter(photo => !photo.includes('__tmp__'));
            // 使用安全图片URL处理
            photos = photos.map(photo => app.getSafeImageUrl(photo));
          } catch (e) {
            console.error('解析照片数据失败:', e);
            photos = [];
          }
        }
        
        // 🔥 修复：处理头像URL - 过滤临时文件
        let avatarUrl = catData.avatar_url;
        if (avatarUrl && avatarUrl.includes('__tmp__')) {
          console.log('检测到头像是临时文件，使用默认图片');
          avatarUrl = '/images/default-cat.jpg';
        }
        
        avatarUrl = app.getSafeImageUrl(avatarUrl);
        
        if (!avatarUrl || avatarUrl === '/images/default-cat.jpg') {
          // 如果没有头像但有照片，使用第一张照片作为头像
          if (photos.length > 0) {
            avatarUrl = photos[0];
          } else {
            avatarUrl = '/images/default-cat.jpg';
          }
        }
        
        console.log('加载的头像URL:', avatarUrl);
        console.log('加载的照片:', photos);
      }
    } catch (error) {
      console.error('加载猫咪数据失败:', error);
      this.setData({ loading: false });
      wx.showToast({
        title: '加载失败',
        icon: 'error'
      });
    }
  },

  // 获取选项索引
  getOptionIndex(options, value) {
    for (let i = 0; i < options.length; i++) {
      if (options[i].value === value) {
        return i;
      }
    }
    return 0;
  },

  // 输入框变化
  onInputChange(e) {
    const { field } = e.currentTarget.dataset;
    const value = e.detail.value;
    
    const updateData = {
      [`formData.${field}`]: value
    };
    
    // 更新字数统计
    if (field === 'personality') {
      updateData.personalityCount = value.length;
    } else if (field === 'description') {
      updateData.descriptionCount = value.length;
    }
    
    this.setData(updateData);
  },

  // 选择器变化
  onPickerChange(e) {
    const { field } = e.currentTarget.dataset;
    const valueIndex = parseInt(e.detail.value);
    
    const optionMap = {
      'gender': this.data.genderOptions,
      'health_status': this.data.healthStatusOptions,
      'sterilization_status': this.data.sterilizationOptions,
      'vaccination_status': this.data.vaccinationOptions,
      'current_status': this.data.currentStatusOptions,
      'adoption_status': this.data.adoptionStatusOptions,
      'rescue_status': this.data.rescueStatusOptions
    };
    
    const selectedOption = optionMap[field][valueIndex];
    if (selectedOption) {
      const updateData = {
        [`formData.${field}`]: selectedOption.value,
        [`${field}Index`]: valueIndex
      };
      
      // 更新显示文本
      const textFieldMap = {
        'gender': 'selectedGenderLabel',
        'health_status': 'selectedHealthStatusLabel',
        'sterilization_status': 'selectedSterilizationLabel',
        'vaccination_status': 'selectedVaccinationLabel',
        'current_status': 'selectedCurrentStatusLabel',
        'adoption_status': 'selectedAdoptionStatusLabel',
        'rescue_status': 'selectedRescueStatusLabel'
      };
      
      updateData[textFieldMap[field]] = selectedOption.label;
      
      this.setData(updateData);
    }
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
      },
      fail: (err) => {
        console.error('选择头像失败:', err);
      }
    });
  },

  // 选择照片
  choosePhotos() {
    const remainingCount = 9 - this.data.photosTemp.length;
    if (remainingCount <= 0) return;
    
    wx.chooseImage({
      count: remainingCount,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        this.setData({
          photosTemp: this.data.photosTemp.concat(res.tempFilePaths)
        });
      },
      fail: (err) => {
        console.error('选择照片失败:', err);
      }
    });
  },

  // 删除照片
  removePhoto(e) {
    const index = e.currentTarget.dataset.index;
    const photosTemp = [...this.data.photosTemp];
    photosTemp.splice(index, 1);
    this.setData({ photosTemp });
  },

  // 验证表单
  validateForm() {
    const { name } = this.data.formData;
    
    if (!name || name.trim() === '') {
      wx.showToast({
        title: '请输入猫咪名字',
        icon: 'none'
      });
      return false;
    }
    
    return true;
  },

  // 处理提交（主方法）
  handleSubmit() {
    if (!this.validateForm()) {
      return;
    }
    
    if (this.data.submitting) {
      return;
    }
    
    this.submitForm();
  },

  // 🔥 修复：提交表单到服务器 - 处理图片防缓存
  async submitForm() {
    this.setData({ submitting: true });
    wx.showLoading({ title: '保存中...', mask: true });
    
    try {
      // 准备提交数据
      const submitData = { ...this.data.formData };
      
      // 处理头像上传
      let avatarUrl = this.data.avatarTempPath;
      
      // 检查是否需要上传头像
      const shouldUploadAvatar = avatarUrl && avatarUrl.startsWith('wxfile://');
      
      if (shouldUploadAvatar) {
        try {
          wx.showLoading({ title: '上传头像中...', mask: true });
          avatarUrl = await app.uploadImage(avatarUrl, 'avatar');
          console.log('头像上传成功');
        } catch (error) {
          console.error('头像上传失败:', error);
          // 如果上传失败，使用原来的头像或默认头像
          if (this.data.isEditing && this.data.catId) {
            // 编辑模式下，获取原来的头像
            const catRes = await app.request({
              url: '/api/miniapp/cats/' + this.data.catId,
              method: 'GET'
            });
            if (catRes.code === 200 && catRes.data.avatar_url) {
              // 🔥 修复：对已有头像进行防缓存处理
              avatarUrl = app.getSmartImageUrl(catRes.data.avatar_url);
            } else {
              avatarUrl = '';
            }
          } else {
            avatarUrl = '';
          }
        } finally {
          wx.hideLoading();
        }
      } else if (avatarUrl && (avatarUrl.startsWith('http') || avatarUrl.startsWith('/'))) {
        // 🔥 修复：对已有头像URL进行防缓存处理
        avatarUrl = app.getSmartImageUrl(avatarUrl);
      }
      
      if (avatarUrl) {
        submitData.avatar_url = avatarUrl;
      }
      
      // 处理猫咪照片
      const photos = [];
      const photosToUpload = [];
      
      // 分离需要上传的照片和已有的照片
      for (let photo of this.data.photosTemp) {
        if (photo.startsWith('wxfile://')) {
          photosToUpload.push(photo);
        } else {
          // 🔥 修复：对已有照片进行防缓存处理
          photos.push(app.getSmartImageUrl(photo));
        }
      }
      
      // 批量上传新照片
      if (photosToUpload.length > 0) {
        try {
          wx.showLoading({ title: '上传照片中...', mask: true });
          const uploadedUrls = await app.uploadImages(photosToUpload, 'cat_photo');
          photos.push(...uploadedUrls);
          console.log('照片上传完成');
        } catch (error) {
          console.error('部分照片上传失败:', error);
        } finally {
          wx.hideLoading();
        }
      }
      
      // 将照片数组转换为JSON字符串
      submitData.photos = JSON.stringify(photos);
      
      // 执行提交
      let url, method;
      if (this.data.isEditing) {
        url = '/api/miniapp/cats/' + this.data.catId;
        method = 'PUT';
      } else {
        url = '/api/miniapp/cats';
        method = 'POST';
      }
      
      const res = await app.request({
        url: url,
        method: method,
        data: submitData
      });
      
      wx.hideLoading();
      
      if (res.code === 200) {
        wx.showToast({
          title: this.data.isEditing ? '保存成功' : '添加成功',
          icon: 'success',
          duration: 2000
        });
        
        // 延迟返回
        setTimeout(() => {
          wx.navigateBack({
            delta: 1,
            success: () => {
              // 获取上一页并刷新数据
              const pages = getCurrentPages();
              const prevPage = pages[pages.length - 1];
              
              if (prevPage) {
                if (prevPage.route === 'pages/cats/detail/detail') {
                  // 详情页重新加载数据
                  prevPage.onLoad && prevPage.onLoad({ id: this.data.catId });
                } else if (prevPage.route === 'pages/cats/list/list') {
                  // 列表页刷新数据
                  prevPage.loadCats && prevPage.loadCats(true);
                }
              }
            }
          });
        }, 1500);
      } else {
        throw new Error(res.message || '操作失败');
      }
      
    } catch (error) {
      console.error('提交失败:', error);
      wx.hideLoading();
      wx.showToast({
        title: error.message || '提交失败，请重试',
        icon: 'error',
        duration: 2000
      });
    } finally {
      this.setData({ submitting: false });
    }
  },

  // 返回
  goBack() {
    wx.navigateBack();
  }
});