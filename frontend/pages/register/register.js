// pages/register/register.js
const app = getApp()

Page({
  /**
   * 页面的初始数据
   */
  data: {
    formData: {
      username: '',
      password: '',
      confirmPassword: '',
      realName: '',
      phone: '',
      email: '',
      department: '',
      role: 'student'
    },
    errors: {},
    agreed: false,
    isLoading: false
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {
    // 如果有邀请码或推荐角色，可以在这里处理
    if (options.role) {
      this.setData({
        'formData.role': options.role
      })
    }
  },

  /**
   * 输入框变化处理
   */
  onInputChange(e) {
    const field = e.currentTarget.dataset.field
    const value = e.detail.value
    
    this.setData({
      [`formData.${field}`]: value,
      [`errors.${field}`]: '' // 清除对应字段的错误信息
    })
  },

  /**
   * 选择角色
   */
  selectRole(e) {
    const role = e.currentTarget.dataset.role
    this.setData({
      'formData.role': role
    })
  },

  /**
   * 协议勾选
   */
  onAgreementChange(e) {
    this.setData({
      agreed: e.detail.value
    })
  },

  /**
   * 表单验证
   */
  validateForm() {
    const { formData } = this.data
    const errors = {}
    let isValid = true

    // 验证用户名（学号/工号）
    if (!formData.username.trim()) {
      errors.username = '请输入学号/工号'
      isValid = false
    } else if (!/^\w{6,20}$/.test(formData.username)) {
      errors.username = '学号/工号格式不正确(6-20位字母数字)'
      isValid = false
    }

    // 验证密码
    if (!formData.password) {
      errors.password = '请输入密码'
      isValid = false
    } else if (formData.password.length < 6 || formData.password.length > 20) {
      errors.password = '密码长度需在6-20位之间'
      isValid = false
    }

    // 验证确认密码
    if (!formData.confirmPassword) {
      errors.confirmPassword = '请确认密码'
      isValid = false
    } else if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = '两次输入的密码不一致'
      isValid = false
    }

    // 验证真实姓名
    if (!formData.realName.trim()) {
      errors.realName = '请输入真实姓名'
      isValid = false
    }

    // 验证手机号
    if (!formData.phone) {
      errors.phone = '请输入手机号'
      isValid = false
    } else if (!/^1[3-9]\d{9}$/.test(formData.phone)) {
      errors.phone = '手机号格式不正确'
      isValid = false
    }

    // 验证邮箱（可选，如果有输入则需要验证格式）
    if (formData.email && !/^[\w-]+(\.[\w-]+)*@[\w-]+(\.[\w-]+)+$/.test(formData.email)) {
      errors.email = '邮箱格式不正确'
      isValid = false
    }

    this.setData({ errors })
    return isValid
  },

  /**
   * 处理注册
   */
  async handleRegister(e) {
    // 验证表单
    if (!this.validateForm()) {
      wx.showToast({
        title: '请检查表单',
        icon: 'none',
        duration: 2000
      })
      return
    }

    // 验证协议
    if (!this.data.agreed) {
      wx.showToast({
        title: '请先阅读并同意协议',
        icon: 'none',
        duration: 2000
      })
      return
    }

    this.setData({ isLoading: true })

    try {
      const { formData } = this.data
      
      // 准备注册数据
      const registerData = {
        username: formData.username,
        password: formData.password,
        real_name: formData.realName,
        phone: formData.phone,
        role: formData.role
      }

      // 可选字段
      if (formData.email) registerData.email = formData.email
      if (formData.department) registerData.department = formData.department
      
      // 根据角色设置默认头像
      registerData.avatar_url = 'https://via.placeholder.com/150'
      
      // 如果是学生角色，将学号也存入student_id字段
      if (formData.role === 'student') {
        registerData.student_id = formData.username
      }

      // 调用注册API
      const result = await this.registerUser(registerData)

      if (result.success) {
        // 注册成功
        wx.showToast({
          title: '注册成功',
          icon: 'success',
          duration: 2000
        })

        // 根据角色跳转到不同页面
        setTimeout(() => {
          if (formData.role === 'team_member') {
            // 队员需要审核，跳转到审核提示页
            wx.redirectTo({
              url: `/pages/register/waiting?role=${formData.role}`
            })
          } else {
            // 学生直接跳转到登录页
            wx.redirectTo({
              url: '/pages/login/login'
            })
          }
        }, 1500)

      } else {
        // 注册失败
        wx.showToast({
          title: result.message || '注册失败',
          icon: 'none',
          duration: 2000
        })
      }

    } catch (error) {
      console.error('注册失败:', error)
      wx.showToast({
        title: '网络错误，请重试',
        icon: 'none',
        duration: 2000
      })
    } finally {
      this.setData({ isLoading: false })
    }
  },

  /**
   * 注册API调用
   */
  async registerUser(data) {
    return new Promise((resolve, reject) => {
      wx.request({
        url: `${app.globalData.baseUrl}/api/auth/register`,
        method: 'POST',
        data: data,
        header: {
          'content-type': 'application/json'
        },
        success: (res) => {
          if (res.statusCode === 200 || res.statusCode === 201) {
            resolve({
              success: true,
              data: res.data
            })
          } else {
            resolve({
              success: false,
              message: res.data.message || '注册失败'
            })
          }
        },
        fail: (err) => {
          reject(err)
        }
      })
    })
  },

  /**
   * 查看用户协议
   */
  navigateToAgreement() {
    wx.navigateTo({
      url: '/pages/agreement/agreement?type=user'
    })
  },

  /**
   * 查看隐私政策
   */
  navigateToPrivacy() {
    wx.navigateTo({
      url: '/pages/agreement/agreement?type=privacy'
    })
  },

  /**
   * 跳转到登录页
   */
  navigateToLogin() {
    wx.redirectTo({
      url: '/pages/login/login'
    })
  },

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady() {

  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow() {
    // 每次显示页面时重置表单（除了可能需要保留的字段）
    this.setData({
      errors: {},
      isLoading: false
    })
  },

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide() {

  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload() {

  },

  /**
   * 页面相关事件处理函数--监听用户下拉动作
   */
  onPullDownRefresh() {

  },

  /**
   * 页面上拉触底事件的处理函数
   */
  onReachBottom() {

  },

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage() {
    return {
      title: '校园猫咪社区',
      path: '/pages/register/register',
      imageUrl: '/images/share-register.jpg'
    }
  }
})