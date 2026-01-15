// pages/rescue/task-detail/task-detail.js
const app = getApp()

Page({
  data: {
    taskId: null,
    task: null,
    loading: true,
    userId: null,
    userRole: null
  },

  onLoad(options) {
    console.log('🚀 任务详情页加载，参数:', options);
    
    const taskId = options.id;
    const userInfo = app.globalData.userInfo;
    
    console.log('任务ID:', taskId);
    console.log('用户信息:', userInfo);
    
    if (!taskId) {
      wx.showToast({
        title: '任务ID无效',
        icon: 'error'
      })
      setTimeout(() => wx.navigateBack(), 1500)
      return
    }
    
    if (!userInfo) {
      wx.showToast({
        title: '请先登录',
        icon: 'error'
      })
      setTimeout(() => {
        wx.reLaunch({
          url: '/pages/login/login'
        })
      }, 1500)
      return
    }
    
    this.setData({
      taskId: taskId,
      userId: userInfo.id,
      userRole: userInfo.role
    })
    
    // 首先尝试加载救助详情
    this.loadRescueDetail()
  },

  // 加载救助详情
  async loadRescueDetail() {
    this.setData({ loading: true })
    
    try {
      console.log('📋 加载救助详情，ID:', this.data.taskId)
      
      // 使用现有的救助申请接口
      const res = await app.request({
        url: `/api/miniapp/rescue-applications/${this.data.taskId}`,
        method: 'GET'
      })
      
      console.log('📋 救助详情响应:', res)
      
      if (res.code === 200) {
        const task = this.formatRescueData(res.data)
        console.log('✅ 救助详情加载成功:', task)
        
        this.setData({
          task: task,
          loading: false
        })
      } else {
        // 如果救助接口也失败，显示错误
        throw new Error(res.message || '获取详情失败')
      }
    } catch (error) {
      console.error('❌ 加载救助详情失败:', error)
      
      // 尝试其他接口
      await this.tryAlternativeApis()
    }
  },

  // 尝试其他API接口
  async tryAlternativeApis() {
    console.log('🔄 尝试其他API接口...')
    
    const apisToTry = [
      // 尝试不同的API路径
      { url: `/api/tasks/${this.data.taskId}`, name: 'tasks接口' },
      { url: `/api/rescue-applications/${this.data.taskId}`, name: 'rescue-applications接口' },
      { url: `/api/miniapp/task/${this.data.taskId}`, name: 'task接口' }
    ]
    
    for (const api of apisToTry) {
      try {
        console.log(`🔍 尝试 ${api.name}: ${api.url}`)
        
        const res = await app.request({
          url: api.url,
          method: 'GET'
        })
        
        if (res.code === 200) {
          console.log(`✅ ${api.name} 成功:`, res.data)
          
          let task
          if (api.name.includes('rescue')) {
            task = this.formatRescueData(res.data)
          } else {
            task = this.formatTaskData(res.data)
          }
          
          this.setData({
            task: task,
            loading: false
          })
          
          wx.showToast({
            title: `使用${api.name}数据`,
            icon: 'none',
            duration: 2000
          })
          
          return
        }
      } catch (err) {
        console.log(`❌ ${api.name} 失败:`, err.message)
      }
    }
    
    // 所有接口都失败，显示模拟数据
    this.loadMockData()
  },

  // 格式化救助数据（用于rescue_applications表）
  formatRescueData(rescue) {
    if (!rescue) return null
    
    // 救助状态映射
    const rescueStatusMap = {
      'pending': { text: '待处理', color: '#FF9800', bgColor: '#FFF3E0' },
      'processing': { text: '处理中', color: '#2196F3', bgColor: '#E3F2FD' },
      'assigned': { text: '已分配', color: '#4CAF50', bgColor: '#E8F5E9' },
      'completed': { text: '已完成', color: '#9C27B0', bgColor: '#F3E5F5' },
      'rejected': { text: '已拒绝', color: '#F44336', bgColor: '#FFEBEE' }
    }
    
    // 紧急程度映射
    const urgencyMap = {
      'low': { text: '低', color: '#4CAF50' },
      'medium': { text: '中', color: '#FF9800' },
      'high': { text: '高', color: '#F44336' }
    }
    
    const statusInfo = rescueStatusMap[rescue.status] || { text: rescue.status, color: '#757575', bgColor: '#f5f5f5' }
    rescue.statusText = statusInfo.text
    rescue.statusColor = statusInfo.color
    rescue.statusBgColor = statusInfo.bgColor
    
    const urgencyInfo = urgencyMap[rescue.urgency_level] || { text: rescue.urgency_level, color: '#757575' }
    rescue.urgencyText = urgencyInfo.text
    rescue.urgencyColor = urgencyInfo.color
    
    // 格式化时间
    rescue.createdTime = this.formatTime(rescue.created_at)
    rescue.updatedTime = this.formatTime(rescue.updated_at)
    
    // 处理照片数据
    if (rescue.photos && typeof rescue.photos === 'string') {
      try {
        rescue.photos = JSON.parse(rescue.photos)
      } catch (e) {
        rescue.photos = []
      }
    } else {
      rescue.photos = rescue.photos || []
    }
    
    // 设置类型为救助申请
    rescue.type = 'rescue'
    rescue.title = rescue.cat_name ? `救助: ${rescue.cat_name}` : '救助任务'
    
    return rescue
  },

  // 格式化任务数据（用于tasks表）
  formatTaskData(task) {
    if (!task) return null
    
    const taskStatusMap = {
      'pending': { text: '待开始', color: '#FF9800', bgColor: '#FFF3E0' },
      'in_progress': { text: '进行中', color: '#2196F3', bgColor: '#E3F2FD' },
      'completed': { text: '已完成', color: '#4CAF50', bgColor: '#E8F5E9' },
      'cancelled': { text: '已取消', color: '#F44336', bgColor: '#FFEBEE' }
    }
    
    const priorityMap = {
      'low': { text: '低', color: '#4CAF50' },
      'medium': { text: '中', color: '#FF9800' },
      'high': { text: '高', color: '#F44336' }
    }
    
    const statusInfo = taskStatusMap[task.status] || { text: task.status, color: '#757575', bgColor: '#f5f5f5' }
    task.statusText = statusInfo.text
    task.statusColor = statusInfo.color
    task.statusBgColor = statusInfo.bgColor
    
    const priorityInfo = priorityMap[task.priority] || { text: task.priority, color: '#757575' }
    task.priorityText = priorityInfo.text
    task.priorityColor = priorityInfo.color
    
    // 格式化时间
    task.createdTime = this.formatTime(task.created_at)
    task.updatedTime = this.formatTime(task.updated_at)
    
    if (task.due_date) {
      task.dueDateText = this.formatDueDate(task.due_date)
    }
    
    // 确保显示名称
    task.assignedToName = task.assigned_to_name || task.assignee_name || task.assigned_to_real_name || '未分配'
    task.assignedByName = task.assigned_by_name || task.assigner_name || task.assigned_by_real_name || '未知'
    
    // 设置类型为任务
    task.type = 'task'
    
    return task
  },

  // 加载模拟数据
  loadMockData() {
    console.log('📱 加载模拟数据...')
    
    const mockTask = {
      id: this.data.taskId,
      title: '救助任务 #' + this.data.taskId,
      type: 'mock',
      description: '这是一个模拟的任务描述，用于测试页面显示。请检查后端API接口是否正常。',
      status: 'pending',
      statusText: '待处理',
      statusColor: '#FF9800',
      statusBgColor: '#FFF3E0',
      priorityText: '中',
      priorityColor: '#FF9800',
      cat_name: '流浪猫咪',
      location: '未知位置',
      situation: '需要救援的猫咪情况描述，请等待详细信息...',
      urgency_level: 'medium',
      urgencyText: '中',
      urgencyColor: '#FF9800',
      createdTime: this.formatTime(new Date()),
      updatedTime: this.formatTime(new Date()),
      photos: [],
      feedback: '',
      assigned_to: this.data.userId,
      assigned_to_name: '当前用户',
      user_name: '提交人',
      isMock: true
    }
    
    this.setData({
      task: mockTask,
      loading: false
    })
    
    wx.showToast({
      title: '显示模拟数据',
      icon: 'none',
      duration: 3000
    })
  },

  // 格式化时间
  formatTime(timestamp) {
    if (!timestamp) return ''
    
    try {
      const date = new Date(timestamp)
      if (isNaN(date.getTime())) return ''
      
      const now = new Date()
      const diff = now - date
      const minutes = Math.floor(diff / (1000 * 60))
      const hours = Math.floor(diff / (1000 * 60 * 60))
      const days = Math.floor(diff / (1000 * 60 * 60 * 24))
      
      if (minutes < 60) {
        return `${minutes}分钟前`
      } else if (hours < 24) {
        return `${hours}小时前`
      } else if (days === 1) {
        return '昨天'
      } else if (days < 7) {
        return `${days}天前`
      } else {
        const month = date.getMonth() + 1
        const day = date.getDate()
        const hour = date.getHours().toString().padStart(2, '0')
        const minute = date.getMinutes().toString().padStart(2, '0')
        return `${month}月${day}日 ${hour}:${minute}`
      }
    } catch (error) {
      return ''
    }
  },

  // 格式化截止日期
  formatDueDate(dateString) {
    if (!dateString) return ''
    
    try {
      const date = new Date(dateString)
      if (isNaN(date.getTime())) return ''
      
      const now = new Date()
      const diff = date - now
      const days = Math.ceil(diff / (1000 * 60 * 60 * 24))
      
      if (days < 0) {
        return '已过期'
      } else if (days === 0) {
        return '今天到期'
      } else if (days === 1) {
        return '明天到期'
      } else if (days <= 7) {
        return `${days}天后到期`
      } else {
        const month = date.getMonth() + 1
        const day = date.getDate()
        return `${month}月${day}日`
      }
    } catch (error) {
      return ''
    }
  },
  // 查看照片
  previewImage(e) {
    const index = e.currentTarget.dataset.index
    const { task } = this.data
    
    if (task.photos && task.photos.length > 0) {
      wx.previewImage({
        current: task.photos[index],
        urls: task.photos
      })
    }
  },

  // 返回上一页
  goBack() {
    wx.navigateBack()
  },

  // 重新加载
  onRefresh() {
    if (this.data.taskId) {
      this.setData({ task: null, loading: true })
      this.loadRescueDetail()
    }
  },

  onShow() {
    // 页面显示时刷新数据
    if (this.data.taskId && !this.data.task) {
      this.loadRescueDetail()
    }
  }
})