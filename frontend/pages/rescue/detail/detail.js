// pages/rescue/detail/detail.js
const app = getApp()

Page({
  /**
   * 页面的初始数据
   */
  data: {
    rescueId: null,
    rescueData: null,
    userInfo: null,
    isLoading: true,
    refreshing: false,
    
    // 状态文本映射
    statusText: {
      'pending': '待处理',
      'processing': '处理中',
      'assigned': '已分配',
      'completed': '已完成',
      'rejected': '已拒绝'
    },
    
    urgencyText: {
      'low': '低',
      'medium': '中',
      'high': '高'
    },
    
    roleText: {
      'student': '学生',
      'team_member': '队员',
      'team_leader': '队长',
      'admin': '管理员'
    },
    
    taskStatusText: {
      'pending': '待处理',
      'in_progress': '进行中',
      'completed': '已完成',
      'cancelled': '已取消'
    },
    
    taskTypeText: {
      'rescue': '救援',
      'feed': '喂养',
      'medical': '医疗',
      'other': '其他'
    },
    
    priorityText: {
      'low': '低',
      'medium': '中',
      'high': '高'
    },
    
    // 时间线数据
    timelineData: [],
    
    // 关联任务
    relatedTasks: [],
    
    // 是否显示操作按钮
    showActionButtons: true
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {
    const rescueId = options.id
    if (!rescueId) {
      wx.showToast({
        title: '参数错误',
        icon: 'error',
        duration: 2000
      })
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
      return
    }
    
    this.setData({
      rescueId: rescueId,
      userInfo: app.globalData.userInfo
    })
    
    this.loadRescueDetail()
  },

  /**
   * 加载救援详情
   */
  async loadRescueDetail() {
    this.setData({ isLoading: true })
    
    try {
      const rescueData = await this.fetchRescueDetail(this.data.rescueId)
      
      if (rescueData) {
        // 构建时间线数据
        const timelineData = this.buildTimeline(rescueData)
        
        // 获取关联任务
        const relatedTasks = await this.fetchRelatedTasks(this.data.rescueId)
        
        // 更新数据
        this.setData({
          rescueData: rescueData,
          timelineData: timelineData,
          relatedTasks: relatedTasks,
          showActionButtons: this.shouldShowActionButtons(rescueData)
        })
      }
    } catch (error) {
      console.error('加载救援详情失败:', error)
      wx.showToast({
        title: '加载失败',
        icon: 'error',
        duration: 2000
      })
    } finally {
      this.setData({ 
        isLoading: false,
        refreshing: false
      })
    }
  },

  /**
   * 构建时间线数据
   */
  buildTimeline(rescueData) {
    const timeline = []
    
    // 申请时间
    timeline.push({
      title: '申请提交',
      time: this.formatTime(rescueData.created_at),
      desc: '用户提交救援申请'
    })
    
    // 分配时间
    if (rescueData.assigned_to && rescueData.status !== 'pending') {
      timeline.push({
        title: '任务分配',
        time: this.formatTime(rescueData.updated_at),
        desc: `分配给${rescueData.assignee?.real_name || '队员'}`
      })
    }
    
    // 开始处理
    if (rescueData.status === 'processing') {
      timeline.push({
        title: '开始处理',
        time: this.formatTime(rescueData.updated_at),
        desc: '队员开始处理救援任务'
      })
    }
    
    // 完成或拒绝
    if (rescueData.status === 'completed') {
      timeline.push({
        title: '救援完成',
        time: this.formatTime(rescueData.completed_at || rescueData.updated_at),
        desc: rescueData.feedback || '救援任务已完成'
      })
    } else if (rescueData.status === 'rejected') {
      timeline.push({
        title: '申请拒绝',
        time: this.formatTime(rescueData.updated_at),
        desc: rescueData.feedback || '申请已被拒绝'
      })
    }
    
    return timeline
  },

  /**
   * 判断是否显示操作按钮
   */
  /**
 * 判断是否显示操作按钮
 */
shouldShowActionButtons(rescueData) {
  const { userInfo } = this.data
  
  if (!userInfo) return false
  
  // 如果是申请人
  if (rescueData.user_id === userInfo.id) {
    return true
  }
  
  // 如果是队员且被分配了任务
  if (rescueData.assigned_to === userInfo.id) {
    return true
  }
  
  // 如果是队长或管理员
  if (userInfo.role && ['team_leader', 'admin'].includes(userInfo.role)) {
    return true
  }
  
  return false
},

  /**
   * 刷新数据
   */
  onRefresh() {
    this.setData({ refreshing: true })
    this.loadRescueDetail()
  },

  /**
   * 返回上一页
   */
  goBack() {
    wx.navigateBack()
  },

  /**
   * 显示操作菜单
   */
  showActionSheet() {
    const { rescueData, userInfo } = this.data
    const items = []
    
    // 通用操作
    items.push('分享', '刷新')
    
    // 举报操作（如果不是申请人）
    if (rescueData.user_id !== userInfo?.id) {
      items.push('举报')
    }
    
    // 管理员/队长操作
    if (['team_leader', 'admin'].includes(userInfo?.role)) {
      if (rescueData.status !== 'completed' && rescueData.status !== 'rejected') {
        items.push('编辑信息')
      }
      items.push('删除申请')
    }
    
    wx.showActionSheet({
      itemList: items,
      success: (res) => {
        const item = items[res.tapIndex]
        switch(item) {
          case '分享':
            this.shareRescue()
            break
          case '刷新':
            this.onRefresh()
            break
          case '举报':
            this.reportRescue()
            break
          case '编辑信息':
            this.editRescue()
            break
          case '删除申请':
            this.deleteRescue()
            break
        }
      }
    })
  },

  /**
   * 打开地图查看位置
   */
  openLocation() {
    const { rescueData } = this.data
    if (!rescueData || !rescueData.location) {
      wx.showToast({
        title: '位置信息不可用',
        icon: 'none',
        duration: 2000
      })
      return
    }
    
    // 这里可以调用微信地图API
    wx.openLocation({
      name: rescueData.cat_name || '救援地点',
      address: rescueData.location,
      latitude: 0, // 需要实际经纬度
      longitude: 0
    })
  },

  /**
   * 预览图片
   */
  previewImage(e) {
    const index = e.currentTarget.dataset.index
    const { rescueData } = this.data
    
    wx.previewImage({
      current: rescueData.photos[index],
      urls: rescueData.photos
    })
  },

  /**
   * 联系申请人
   */
  contactApplicant() {
    const { rescueData } = this.data
    if (!rescueData.applicant?.phone) return
    
    wx.makePhoneCall({
      phoneNumber: rescueData.applicant.phone
    })
  },

  /**
   * 联系被分配人
   */
  contactAssignee() {
    const { rescueData } = this.data
    if (!rescueData.assignee?.phone) return
    
    wx.makePhoneCall({
      phoneNumber: rescueData.assignee.phone
    })
  },

  /**
   * 查看任务详情
   */
  viewTask(e) {
    const taskId = e.currentTarget.dataset.id
    wx.navigateTo({
      url: `/pages/task/detail/detail?id=${taskId}`
    })
  },

  /**
   * 取消申请（学生操作）
   */
  cancelApplication() {
    const { rescueData } = this.data
    
    wx.showModal({
      title: '确认取消',
      content: '确定要取消这个救援申请吗？',
      success: (res) => {
        if (res.confirm) {
          this.updateRescueStatus('cancelled')
        }
      }
    })
  },

  /**
   * 评价救援（学生操作）
   */
  rateRescue() {
    wx.navigateTo({
      url: `/pages/rescue/rate/rate?id=${this.data.rescueId}`
    })
  },

  /**
   * 接受任务（队员操作）
   */
  acceptTask() {
    const { userInfo } = this.data
    
    wx.showModal({
      title: '确认接受',
      content: '确定要接受这个救援任务吗？',
      success: (res) => {
        if (res.confirm) {
          this.assignToSelf(userInfo.id)
        }
      }
    })
  },

  /**
   * 更新进度（队员操作）
   */
  updateProgress() {
    const { rescueData } = this.data
    const newStatus = rescueData.status === 'assigned' ? 'processing' : rescueData.status
    
    wx.showModal({
      title: '更新进度',
      content: '请选择要更新的状态：',
      showCancel: false,
      success: () => {
        wx.showActionSheet({
          itemList: ['处理中', '遇到问题', '需要支援'],
          success: (res) => {
            const actions = ['processing', 'report_issue', 'need_support']
            if (actions[res.tapIndex] === 'processing') {
              this.updateRescueStatus('processing')
            } else {
              this.reportIssue(actions[res.tapIndex])
            }
          }
        })
      }
    })
  },

  /**
   * 完成救援（队员操作）
   */
  completeRescue() {
    wx.showModal({
      title: '完成救援',
      content: '请填写处理反馈：',
      editable: true,
      placeholderText: '请输入处理情况和结果...',
      success: (res) => {
        if (res.confirm && res.content) {
          this.completeWithFeedback(res.content)
        }
      }
    })
  },

  /**
   * 报告问题（队员操作）
   */
  reportIssue(type = 'report_issue') {
    wx.showModal({
      title: '报告问题',
      content: '请描述遇到的问题：',
      editable: true,
      placeholderText: '请输入遇到的问题...',
      success: (res) => {
        if (res.confirm && res.content) {
          this.reportProblem(type, res.content)
        }
      }
    })
  },

  /**
   * 分配任务（队长/管理员操作）
   */
  assignTask() {
    // 跳转到队员选择页面
    wx.navigateTo({
      url: `/pages/rescue/assign/assign?id=${this.data.rescueId}`
    })
  },

  /**
   * 重新分配（队长/管理员操作）
   */
  reassignTask() {
    this.assignTask()
  },

  /**
   * 拒绝申请（队长/管理员操作）
   */
  rejectApplication() {
    wx.showModal({
      title: '拒绝申请',
      content: '请输入拒绝原因：',
      editable: true,
      placeholderText: '请输入拒绝原因...',
      success: (res) => {
        if (res.confirm && res.content) {
          this.updateRescueStatus('rejected', res.content)
        }
      }
    })
  },

  /**
   * 标记完成（队长/管理员操作）
   */
  markAsCompleted() {
    wx.showModal({
      title: '标记完成',
      content: '确定要将此救援标记为完成吗？',
      success: (res) => {
        if (res.confirm) {
          this.updateRescueStatus('completed')
        }
      }
    })
  },

  /**
   * 分享救援信息
   */
  shareRescue() {
    const { rescueData } = this.data
    
    wx.showShareMenu({
      withShareTicket: true
    })
  },

  /**
   * 举报救援申请
   */
  reportRescue() {
    wx.navigateTo({
      url: `/pages/report/report?type=rescue&id=${this.data.rescueId}`
    })
  },

  /**
   * 编辑救援信息
   */
  editRescue() {
    wx.navigateTo({
      url: `/pages/rescue/edit/edit?id=${this.data.rescueId}`
    })
  },

  /**
   * 删除救援申请
   */
  deleteRescue() {
    const { rescueData } = this.data
    
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这个救援申请吗？此操作不可恢复。',
      success: async (res) => {
        if (res.confirm) {
          try {
            await this.deleteRescueRequest()
            wx.showToast({
              title: '删除成功',
              icon: 'success',
              duration: 2000
            })
            setTimeout(() => {
              wx.navigateBack()
            }, 1500)
          } catch (error) {
            wx.showToast({
              title: '删除失败',
              icon: 'error',
              duration: 2000
            })
          }
        }
      }
    })
  },

  /**
   * API调用：获取救援详情
   */
  async fetchRescueDetail(id) {
    return new Promise((resolve, reject) => {
      wx.request({
        url: `${app.globalData.baseUrl}/api/rescue/${id}`,
        method: 'GET',
        header: {
          'Authorization': `Bearer ${app.globalData.token}`
        },
        success: (res) => {
          if (res.statusCode === 200) {
            resolve(res.data.data)
          } else {
            reject(new Error(res.data.message || '获取详情失败'))
          }
        },
        fail: reject
      })
    })
  },

  /**
   * API调用：获取关联任务
   */
  async fetchRelatedTasks(rescueId) {
    return new Promise((resolve) => {
      wx.request({
        url: `${app.globalData.baseUrl}/api/tasks?rescue_id=${rescueId}`,
        method: 'GET',
        header: {
          'Authorization': `Bearer ${app.globalData.token}`
        },
        success: (res) => {
          if (res.statusCode === 200) {
            resolve(res.data.data || [])
          } else {
            resolve([])
          }
        },
        fail: () => resolve([])
      })
    })
  },

  /**
   * API调用：更新救援状态
   */
  async updateRescueStatus(status, feedback = '') {
    try {
      const data = { status }
      if (feedback) {
        data.feedback = feedback
      }
      
      await this.updateRescueRequest(data)
      
      wx.showToast({
        title: '操作成功',
        icon: 'success',
        duration: 2000
      })
      
      // 重新加载数据
      setTimeout(() => {
        this.loadRescueDetail()
      }, 500)
      
    } catch (error) {
      wx.showToast({
        title: '操作失败',
        icon: 'error',
        duration: 2000
      })
    }
  },

  /**
   * API调用：分配给自己
   */
  async assignToSelf(userId) {
    try {
      await this.updateRescueRequest({
        assigned_to: userId,
        status: 'assigned'
      })
      
      wx.showToast({
        title: '接受成功',
        icon: 'success',
        duration: 2000
      })
      
      setTimeout(() => {
        this.loadRescueDetail()
      }, 500)
      
    } catch (error) {
      wx.showToast({
        title: '接受失败',
        icon: 'error',
        duration: 2000
      })
    }
  },

  /**
   * API调用：完成并反馈
   */
  async completeWithFeedback(feedback) {
    try {
      await this.updateRescueRequest({
        status: 'completed',
        feedback: feedback,
        completed_at: new Date().toISOString()
      })
      
      wx.showToast({
        title: '提交成功',
        icon: 'success',
        duration: 2000
      })
      
      setTimeout(() => {
        this.loadRescueDetail()
      }, 500)
      
    } catch (error) {
      wx.showToast({
        title: '提交失败',
        icon: 'error',
        duration: 2000
      })
    }
  },

  /**
   * API调用：报告问题
   */
  async reportProblem(type, description) {
    try {
      // 这里可以调用专门的报告问题接口
      await this.updateRescueRequest({
        status: 'processing', // 保持处理中状态
        feedback: `[${type}] ${description}`
      })
      
      wx.showToast({
        title: '报告已提交',
        icon: 'success',
        duration: 2000
      })
      
    } catch (error) {
      wx.showToast({
        title: '报告失败',
        icon: 'error',
        duration: 2000
      })
    }
  },

  /**
   * API调用：更新救援请求
   */
  async updateRescueRequest(data) {
    return new Promise((resolve, reject) => {
      wx.request({
        url: `${app.globalData.baseUrl}/api/rescue/${this.data.rescueId}`,
        method: 'PUT',
        data: data,
        header: {
          'Authorization': `Bearer ${app.globalData.token}`,
          'content-type': 'application/json'
        },
        success: (res) => {
          if (res.statusCode === 200) {
            resolve(res.data)
          } else {
            reject(new Error(res.data.message || '更新失败'))
          }
        },
        fail: reject
      })
    })
  },

  /**
   * API调用：删除救援请求
   */
  async deleteRescueRequest() {
    return new Promise((resolve, reject) => {
      wx.request({
        url: `${app.globalData.baseUrl}/api/rescue/${this.data.rescueId}`,
        method: 'DELETE',
        header: {
          'Authorization': `Bearer ${app.globalData.token}`
        },
        success: (res) => {
          if (res.statusCode === 200) {
            resolve(res.data)
          } else {
            reject(new Error(res.data.message || '删除失败'))
          }
        },
        fail: reject
      })
    })
  },

  /**
   * 格式化时间
   */
  formatTime(timestamp) {
    if (!timestamp) return '未知时间'
    
    const date = new Date(timestamp)
    const now = new Date()
    const diff = now - date
    const diffDays = Math.floor(diff / (1000 * 60 * 60 * 24))
    
    if (diffDays === 0) {
      // 今天
      return date.toLocaleTimeString('zh-CN', { 
        hour: '2-digit', 
        minute: '2-digit' 
      })
    } else if (diffDays === 1) {
      // 昨天
      return '昨天 ' + date.toLocaleTimeString('zh-CN', { 
        hour: '2-digit', 
        minute: '2-digit' 
      })
    } else if (diffDays < 7) {
      // 一周内
      const weekdays = ['日', '一', '二', '三', '四', '五', '六']
      return `周${weekdays[date.getDay()]} ${date.toLocaleTimeString('zh-CN', { 
        hour: '2-digit', 
        minute: '2-digit' 
      })}`
    } else {
      // 更早
      return date.toLocaleDateString('zh-CN')
    }
  },

  /**
   * 格式化日期
   */
  formatDate(dateString) {
    if (!dateString) return '未设置'
    
    const date = new Date(dateString)
    const now = new Date()
    const diffTime = date - now
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    
    if (diffDays === 0) {
      return '今天'
    } else if (diffDays === 1) {
      return '明天'
    } else if (diffDays === -1) {
      return '昨天'
    } else if (diffDays < 0) {
      return `${Math.abs(diffDays)}天前`
    } else {
      return `${diffDays}天后`
    }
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
    // 页面显示时刷新数据（比如从编辑页面返回）
    if (this.data.rescueData) {
      this.loadRescueDetail()
    }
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
    this.onRefresh()
    wx.stopPullDownRefresh()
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
    const { rescueData } = this.data
    
    return {
      title: `救援申请：${rescueData?.cat_name || '校园猫咪救援'}`,
      path: `/pages/rescue/detail/detail?id=${this.data.rescueId}`,
      imageUrl: rescueData?.photos?.[0] || '/images/share-rescue.jpg'
    }
  }
})