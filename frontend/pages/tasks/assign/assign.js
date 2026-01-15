// pages/rescue/assign/assign.js - 完整修复版
const app = getApp()

Page({
  data: {
    loading: true,
    refreshing: false,
    loadingMore: false,
    hasMore: true,
    page: 1,
    pageSize: 10,
    
    rescues: [],
    pendingRescues: [],
    processingRescues: [],
    assignedRescues: [],
    
    selectedRescue: null,
    selectedRescueId: null,
    showAssignPanel: false,
    
    members: [],
    filteredMembers: [],
    selectedMemberId: null,
    selectedMember: null,
    memberSearchKeyword: '',
    
    taskTitle: '',
    taskTypeIndex: 0,
    priorityIndex: 1,
    dueDate: '',
    
    activeTab: 'pending',
    searchKeyword: '',
    
    typeOptions: [
      { label: '🆘 救援任务', value: 'rescue' },
      { label: '🍼 喂养任务', value: 'feed' },
      { label: '🏥 医疗任务', value: 'medical' },
      { label: '📝 其他任务', value: 'other' }
    ],
    
    priorityOptions: [
      { label: '🟢 低', value: 'low' },
      { label: '🟡 中', value: 'medium' },
      { label: '🔴 高', value: 'high' }
    ],
    
    minDate: new Date().toISOString().split('T')[0],
    maxDate: new Date(new Date().setMonth(new Date().getMonth() + 3)).toISOString().split('T')[0],
    
    urgencyText: {
      'low': '🟢 低',
      'medium': '🟡 中',
      'high': '🔴 高'
    },
    
    roleText: {
      'team_member': '👤 队员',
      'team_leader': '👑 队长',
      'admin': '⚙️ 管理员'
    },
    
    // 新增：任务状态显示
    taskStatusText: {
      'pending': '📋 待开始',
      'in_progress': '🚀 进行中',
      'completed': '✅ 已完成',
      'cancelled': '❌ 已取消'
    },
    
    taskStatusColor: {
      'pending': { text: '📋 待开始', color: '#FF9800', bgColor: '#FFF3E0' },
      'in_progress': { text: '🚀 进行中', color: '#2196F3', bgColor: '#E3F2FD' },
      'completed': { text: '✅ 已完成', color: '#4CAF50', bgColor: '#E8F5E9' },
      'cancelled': { text: '❌ 已取消', color: '#F44336', bgColor: '#FFEBEE' }
    }    
  },

  onLoad(options) {
    console.log('🚀 加载分配任务页面')
    
    if (!app.globalData.token) {
      wx.showToast({
        title: '🔑 请先登录',
        icon: 'error'
      })
      setTimeout(() => wx.navigateBack(), 1500)
      return
    }
    
    const userRole = app.globalData.userInfo?.role
    const allowedRoles = ['team_leader', 'admin']
    
    if (!allowedRoles.includes(userRole)) {
      wx.showToast({
        title: '🚫 权限不足',
        icon: 'error'
      })
      setTimeout(() => wx.navigateBack(), 1500)
      return
    }
    
    console.log(`✅ 权限检查通过，用户角色: ${userRole}`)
    
    this.setData({
      dueDate: this.getDefaultDueDate()
    })
    
    this.loadRescues(true)
    this.loadMembers()
    
    if (options.rescueId) {
      this.openAssignPanel(options.rescueId)
    }
  },

  getDefaultDueDate() {
    const date = new Date()
    date.setDate(date.getDate() + 3)
    return date.toISOString().split('T')[0]
  },

  switchTab(e) {
    const tab = e.currentTarget.dataset.tab
    
    // 如果已经是当前标签页，不重复加载
    if (this.data.activeTab === tab) return
    
    console.log(`🔄 切换标签页: ${this.data.activeTab} -> ${tab}`)
    console.log(`📊 当前数据状态:`, {
      待处理: this.data.pendingRescues.length,
      处理中: this.data.processingRescues.length,
      已分配: this.data.assignedRescues.length
    })
    
    wx.showLoading({ title: '切换中...' })
    
    this.setData({
      activeTab: tab,
      page: 1,
      hasMore: true,
      // 清空当前显示的数据
      pendingRescues: [],
      processingRescues: [],
      assignedRescues: [],
      loading: true
    })
    
    this.loadRescues(true)
    
    setTimeout(() => {
      wx.hideLoading()
    }, 500)
    
    this.updatePageTitle(tab)
  },

  updatePageTitle(tab) {
    const titles = {
      'pending': '🆘 待处理申请',
      'processing': '⏳ 处理中申请',
      'assigned': '✅ 已分配申请'
    }
    
    wx.setNavigationBarTitle({
      title: titles[tab] || '📋 分配任务'
    })
  },

  // 添加搜索确认和清除方法
  handleSearch(e) {
    this.setData({ searchKeyword: e.detail.value })
    this.loadRescues(true)
  },

  clearSearch() {
    this.setData({ searchKeyword: '' })
    this.loadRescues(true)
  },

  onSearchInput(e) {
    const keyword = e.detail.value
    this.setData({ searchKeyword: keyword })
    clearTimeout(this.searchTimer)
    this.searchTimer = setTimeout(() => {
      this.loadRescues(true)
    }, 500)
  },

  async loadRescues(reset = false) {
    if (reset) {
      this.setData({
        page: 1,
        hasMore: true,
        loading: true
      })
    } else if (this.data.loadingMore) {
      return
    } else {
      this.setData({ loadingMore: true })
    }
    
    try {
      const params = {
        page: this.data.page,
        limit: this.data.pageSize
      }
      
      // 传递状态参数
      if (this.data.activeTab === 'pending') {
        params.status = 'pending'
      } else if (this.data.activeTab === 'processing') {
        params.status = 'processing'
      } else if (this.data.activeTab === 'assigned') {
        params.status = 'assigned'
      }
      
      // 搜索参数
      if (this.data.searchKeyword) {
        params.search = this.data.searchKeyword
      }
      
      console.log('📋 加载救助申请，参数:', params)
      
      const result = await this.fetchRescuesForLeader(params)
      
      if (result.success) {
        const rescues = result.data.rescues || []
        const total = result.data.total || 0
        
        console.log(`📋 获取到 ${rescues.length} 条救助申请，总数: ${total}`)
        
        // 调试：查看API返回数据的状态分布
        const statusCount = {}
        rescues.forEach(r => {
          statusCount[r.status] = (statusCount[r.status] || 0) + 1
        })
        console.log('📊 API返回数据状态分布:', statusCount)
        
        if (rescues.length > 0) {
          console.log('🔍 第一条申请的任务状态:', {
            id: rescues[0].id,
            status: rescues[0].status,
            task_id: rescues[0].task_id,
            task_status: rescues[0].task_status
          })
        }
        
        let newRescues = reset ? rescues : [...this.data.rescues, ...rescues]
        
        // 处理每个救助申请的数据
        newRescues = this.processRescueData(newRescues)      
        
        // 根据当前标签页筛选显示的数据
        let pendingRescues = []
        let processingRescues = []
        let assignedRescues = []
        
        // 只显示当前标签页对应的数据
        if (this.data.activeTab === 'pending') {
          pendingRescues = newRescues.filter(rescue => rescue.status === 'pending')
          console.log(`🆘 待处理申请数量: ${pendingRescues.length}`)
        } else if (this.data.activeTab === 'processing') {
          processingRescues = newRescues.filter(rescue => rescue.status === 'processing')
          console.log(`⏳ 处理中申请数量: ${processingRescues.length}`)
        } else if (this.data.activeTab === 'assigned') {
          assignedRescues = newRescues.filter(rescue => rescue.status === 'assigned')
          console.log(`✅ 已分配申请数量: ${assignedRescues.length}`)
        }
        
        this.setData({
          rescues: newRescues,
          pendingRescues: pendingRescues,
          processingRescues: processingRescues,
          assignedRescues: assignedRescues,
          hasMore: newRescues.length < total,
          page: reset ? 2 : this.data.page + 1
        })
        
        console.log(`✅ 加载完成，当前标签: ${this.data.activeTab}, 显示数据:`, {
          待处理: pendingRescues.length,
          处理中: processingRescues.length,
          已分配: assignedRescues.length
        })
      } else {
        console.error('❌ 获取救助申请失败:', result.message)
        wx.showToast({
          title: result.message || '加载失败',
          icon: 'error'
        })
      }
    } catch (error) {
      console.error('❌ 加载救助申请失败:', error)
      wx.showToast({
        title: '❌ 加载失败',
        icon: 'error'
      })
    } finally {
      this.setData({
        loading: false,
        refreshing: false,
        loadingMore: false
      })
    }
  },

  // 处理救助申请数据，添加显示信息
  processRescueData(rescues) {
    return rescues.map(rescue => {
      // 解析照片
      if (rescue.photos && typeof rescue.photos === 'string') {
        try {
          rescue.photos = JSON.parse(rescue.photos)
        } catch (e) {
          rescue.photos = []
        }
      } else {
        rescue.photos = rescue.photos || []
      }
      
      // 获取救助申请显示状态
      rescue.displayStatus = this.getRescueDisplayStatus(rescue)
      
      // 重点：如果已有任务信息，添加任务状态显示
      if (rescue.task_status) {
        rescue.taskDisplayStatus = this.getTaskDisplayStatus(rescue.task_status)
        
        // 设置任务相关信息（如果前端还没有）
        rescue.task_title = rescue.task_title || `救助${rescue.cat_name || '猫咪'}`
        rescue.task_priority = rescue.task_priority || rescue.priority || 'medium'
        rescue.task_due_date = rescue.task_due_date || rescue.due_date
        rescue.task_type = rescue.task_type || 'other'
        
        // 检查是否已完成
        rescue.isTaskCompleted = rescue.task_status === 'completed'
      }
      
      // 格式化时间
      if (rescue.created_at) {
        rescue.created_at_formatted = this.formatDateTime(rescue.created_at)
      }
      
      if (rescue.updated_at) {
        rescue.updated_at_formatted = this.formatDateTime(rescue.updated_at)
      }
      
      // 格式化任务完成时间
      if (rescue.completed_at) {
        rescue.completed_at_formatted = this.formatDateTime(rescue.completed_at)
      }
      
      return rescue
    })
  },

  // 队长查看所有救助申请
  fetchRescuesForLeader(params = {}) {
    return new Promise((resolve, reject) => {
      const queryString = Object.keys(params)
        .filter(key => key !== 'scope')
        .map(key => `${key}=${encodeURIComponent(params[key])}`)
        .join('&')
      
      const url = `${app.globalData.baseUrl}/api/miniapp/rescue-applications?scope=all${queryString ? '&' + queryString : ''}`
      console.log('🔗 请求队长救助申请接口:', url)
      
      wx.request({
        url: url,
        header: {
          'Authorization': `Bearer ${app.globalData.token}`
        },
        success: (res) => {
          console.log('📋 接口响应状态码:', res.statusCode)
          
          if (res.statusCode === 200 && res.data.code === 200) {
            const data = res.data.data || {}
            
            let applications = []
            if (data.list && Array.isArray(data.list)) {
              applications = data.list
              console.log('✅ 从data.list获取申请，数量:', applications.length)
            } else if (Array.isArray(data)) {
              applications = data
              console.log('✅ 从data数组获取申请，数量:', applications.length)
            }
            
            // 分类统计，用于调试
            const pending = applications.filter(r => r.status === 'pending')
            const processing = applications.filter(r => r.status === 'processing')
            const assigned = applications.filter(r => r.status === 'assigned')
            console.log('📊 后端返回数据分类统计:', {
              待处理: pending.length,
              处理中: processing.length,
              已分配: assigned.length
            })
            
            resolve({
              success: true,
              data: {
                rescues: applications,
                total: data.total || applications.length,
                page: data.page || 1,
                limit: data.limit || 10
              }
            })
          } else if (res.statusCode === 403) {
            console.log('⚠️ 需要队长权限，尝试普通接口')
            this.fetchRescuesAsMember(params).then(resolve).catch(reject)
          } else {
            console.log('⚠️ API返回异常:', res.data)
            resolve({
              success: false,
              message: res.data?.message || '获取失败'
            })
          }
        },
        fail: (err) => {
          console.error('❌ 请求失败:', err)
          resolve({
            success: false,
            message: '网络请求失败'
          })
        }
      })
    })
  },

  // 添加普通用户接口作为备用
  fetchRescuesAsMember(params = {}) {
    return new Promise((resolve, reject) => {
      const url = `${app.globalData.baseUrl}/api/miniapp/rescue-applications`
      console.log('🔄 使用普通用户接口:', url)
      
      wx.request({
        url: url,
        header: {
          'Authorization': `Bearer ${app.globalData.token}`
        },
        success: (res) => {
          if (res.statusCode === 200 && res.data.code === 200) {
            const data = res.data.data || {}
            let applications = []
            
            if (data.list && Array.isArray(data.list)) {
              applications = data.list
            } else if (Array.isArray(data)) {
              applications = data
            }
            
            // 根据状态筛选
            if (params.status) {
              applications = applications.filter(app => app.status === params.status)
            }
            
            resolve({
              success: true,
              data: {
                rescues: applications,
                total: applications.length,
                page: 1,
                limit: 10
              }
            })
          } else {
            resolve({
              success: false,
              message: res.data?.message || '获取失败'
            })
          }
        },
        fail: reject
      })
    })
  },

  // 获取救助申请显示状态
  getRescueDisplayStatus(rescue) {
    console.log('🔍 获取救助申请显示状态:', {
      id: rescue.id,
      status: rescue.status,
      task_id: rescue.task_id,
      task_status: rescue.task_status,
      assigned_to: rescue.assigned_to
    })
    
    // 如果已分配并且有关联任务
    if (rescue.status === 'assigned' && rescue.task_id) {
      // 优先使用任务状态
      if (rescue.task_status) {
        return this.data.taskStatusColor[rescue.task_status] || 
               { text: '📋 已分配', color: '#9C27B0', bgColor: '#F3E5F5' }
      } else {
        // 已分配但没有任务状态
        return { text: '✅ 已分配', color: '#4CAF50', bgColor: '#E8F5E9' }
      }
    } 
    // 其他状态
    else {
      switch(rescue.status) {
        case 'pending':
          return { text: '🆘 待处理', color: '#FF9800', bgColor: '#FFF3E0' }
        case 'processing':
          return { text: '⏳ 处理中', color: '#2196F3', bgColor: '#E3F2FD' }
        case 'assigned':
          return { text: '✅ 已分配', color: '#4CAF50', bgColor: '#E8F5E9' }
        case 'completed':
          return { text: '🏁 已完成', color: '#9C27B0', bgColor: '#F3E5F5' }
        case 'rejected':
          return { text: '❌ 已拒绝', color: '#F44336', bgColor: '#FFEBEE' }
        default:
          return { text: rescue.status || '未知', color: '#757575', bgColor: '#f5f5f5' }
      }
    }
  },

  // 获取任务显示状态
  getTaskDisplayStatus(taskStatus) {
    if (!taskStatus) {
      return { text: '📋 任务待开始', color: '#FF9800', bgColor: '#FFF3E0' }
    }
    
    return this.data.taskStatusColor[taskStatus] || 
           { text: '📋 任务状态未知', color: '#757575', bgColor: '#f5f5f5' }
  },

  // 加载队员列表
  async loadMembers() {
    try {
      const members = await this.fetchAvailableMembers()
      
      const validMembers = Array.isArray(members) ? members : []
      
      this.setData({
        members: validMembers,
        filteredMembers: validMembers
      })
      
      if (validMembers.length === 0) {
        wx.showToast({
          title: '⚠️ 暂无可用队员',
          icon: 'none',
          duration: 2000
        })
      }
      
    } catch (error) {
      console.error('❌ 加载队员列表失败:', error)
      this.setData({
        members: [],
        filteredMembers: []
      })
    }
  },

  // 获取可用队员
  fetchAvailableMembers() {
    return new Promise((resolve, reject) => {
      console.log('👥 开始获取队员列表...')
      console.log('🔗 请求URL:', `${app.globalData.baseUrl}/api/miniapp/members/available`)
      
      wx.request({
        url: `${app.globalData.baseUrl}/api/miniapp/members/available`,
        header: {
          'Authorization': `Bearer ${app.globalData.token}`,
          'content-type': 'application/json'
        },
        success: (res) => {
          console.log('👥 获取队员响应状态码:', res.statusCode)
          
          if (res.statusCode === 200 && res.data.code === 200) {
            let members = []
            const data = res.data.data
            
            if (data && data.members && Array.isArray(data.members)) {
              members = data.members
              console.log('✅ 从data.members获取队员，数量:', members.length)
            } else if (Array.isArray(data)) {
              members = data
              console.log('✅ 从data数组获取队员，数量:', members.length)
            }
            
            const currentUserId = app.globalData.userInfo?.id
            const currentUserRole = app.globalData.userInfo?.role
            
            members = members.filter(member => {
              if (currentUserId && member.id == currentUserId) return false
              if (currentUserRole === 'team_leader' && member.role !== 'team_member') return false
              return true
            })
            
            console.log('✅ 获取到队员:', members.length, '个')
            resolve(members)
          } else {
            console.log('⚠️ 队员API返回异常:', res.data)
            resolve([])
          }
        },
        fail: (err) => {
          console.error('❌ 获取队员请求失败:', err)
          resolve([])
        }
      })
    })
  },

  onMemberSearch(e) {
    const keyword = e.detail.value
    this.setData({ memberSearchKeyword: keyword })
    this.filterMembers(keyword)
  },

  filterMembers(keyword) {
    const { members } = this.data
    if (!keyword.trim()) {
      this.setData({ filteredMembers: members })
      return
    }
    
    const filtered = members.filter(member => 
      (member.real_name && member.real_name.includes(keyword)) || 
      (member.phone && member.phone.includes(keyword))
    )
    
    this.setData({ filteredMembers: filtered })
  },

  refreshData() {
    this.setData({ refreshing: true })
    this.loadRescues(true)
    this.loadMembers()
  },

  onRefresh() {
    this.refreshData()
  },

  loadMore() {
    if (this.data.hasMore && !this.data.loadingMore) {
      this.loadRescues(false)
    }
  },

  onAssignButtonClick(e) {
    const rescueId = e.currentTarget.dataset.id
    const rescue = this.data.rescues.find(r => r.id == rescueId)
    if (rescue) {
      this.openAssignPanel(rescueId, rescue)
    }
  },

  async openAssignPanel(rescueId, rescue = null) {
    if (rescue) {
      this.prepareAssignPanel(rescue)
    } else {
      try {
        wx.showLoading({ title: '⏳ 加载中...' })
        const rescueData = await this.fetchRescueData(rescueId)
        if (rescueData) {
          this.prepareAssignPanel(rescueData)
        }
      } catch (error) {
        console.error('❌ 加载救助申请详情失败:', error)
        wx.showToast({
          title: '❌ 加载失败',
          icon: 'error'
        })
      } finally {
        wx.hideLoading()
      }
    }
  },

  prepareAssignPanel(rescue) {
    console.log('📋 准备分配面板:', rescue)
    
    let priorityIndex = 1
    if (rescue.urgency_level === 'high') priorityIndex = 2
    else if (rescue.urgency_level === 'low') priorityIndex = 0
    
    let taskTitle = `🆘 救助${rescue.cat_name || '猫咪'}`
    if (rescue.location) taskTitle += `（📍 ${rescue.location}）`
    
    this.setData({
      selectedRescue: rescue,
      selectedRescueId: rescue.id,
      showAssignPanel: true,
      taskTitle,
      priorityIndex,
      taskTypeIndex: 0,
      selectedMemberId: null,
      selectedMember: null,
      memberSearchKeyword: ''
    })
    
    this.filterMembers('')
  },

  closeAssignPanel() {
    this.setData({
      showAssignPanel: false,
      selectedRescue: null,
      selectedRescueId: null,
      selectedMemberId: null,
      selectedMember: null
    })
  },

  onTaskTitleInput(e) {
    this.setData({ taskTitle: e.detail.value })
  },

  onTaskTypeChange(e) {
    this.setData({ taskTypeIndex: e.detail.value })
  },

  onPriorityChange(e) {
    this.setData({ priorityIndex: e.detail.value })
  },

  onDueDateChange(e) {
    this.setData({ dueDate: e.detail.value })
  },

  selectMember(e) {
    const memberId = e.currentTarget.dataset.id
    const member = this.data.filteredMembers.find(m => m.id == memberId)
    
    console.log('👤 选择队员:', memberId, member)
    
    this.setData({
      selectedMemberId: memberId,
      selectedMember: member
    })
  },

  async confirmAssign() {
    const { selectedRescue, selectedMemberId } = this.data
    
    if (!selectedMemberId) {
      wx.showToast({
        title: '❌ 请选择队员',
        icon: 'none'
      })
      return
    }
    
    const rescueId = selectedRescue?.id
    
    if (!rescueId || isNaN(parseInt(rescueId))) {
      wx.showToast({
        title: '❌ 数据错误',
        icon: 'error'
      })
      return
    }
    
    wx.showLoading({ title: '⏳ 分配中...' })
    
    try {
      const taskTitle = this.data.taskTitle || `救助${selectedRescue.cat_name || '猫咪'}`;
      const taskType = this.data.typeOptions[this.data.taskTypeIndex]?.value || 'rescue';
      const priority = this.data.priorityOptions[this.data.priorityIndex]?.value || 'medium';
      const dueDate = this.data.dueDate || this.getDefaultDueDate();
      
      const result = await this.assignRescueToMember(
        rescueId, 
        selectedMemberId, 
        'assigned',
        taskTitle,
        taskType,
        priority,
        dueDate
      )
      
      console.log('✅ 分配成功:', result)
      
      wx.showToast({
        title: '✅ 分配成功',
        icon: 'success',
        duration: 2000
      })
      
      setTimeout(() => {
        this.closeAssignPanel()
        this.loadRescues(true)
      }, 1000)
      
    } catch (error) {
      console.error('❌ 分配失败:', error)
      wx.showToast({
        title: `❌ 分配失败: ${error.message || '未知错误'}`,
        icon: 'error',
        duration: 3000
      })
    } finally {
      wx.hideLoading()
    }
  },

  assignRescueToMember(rescueId, assigned_to, status = 'assigned', taskTitle, taskType, priority, dueDate) {
    return new Promise((resolve, reject) => {
      console.log('📤 分配API调用开始')
      console.log('🔍 参数 rescueId:', rescueId, '类型:', typeof rescueId)
      console.log('🔍 参数 assigned_to:', assigned_to)
      
      const id = parseInt(rescueId)
      console.log('🎯 最终ID:', id)
      
      if (isNaN(id)) {
        reject(new Error('无效的救助申请ID'))
        return
      }
      
      const url = `${app.globalData.baseUrl}/api/miniapp/rescue-applications/${id}/assign`
      console.log('🔗 请求URL:', url)
      
      const requestData = {
        assigned_to: assigned_to,
        status: status,
        task_title: taskTitle,
        task_type: taskType,
        priority: priority,
        due_date: dueDate
      };
      
      console.log('📤 请求数据:', requestData)
      
      wx.request({
        url: url,
        method: 'PUT',
        data: requestData,
        header: {
          'Authorization': `Bearer ${app.globalData.token}`,
          'content-type': 'application/json'
        },
        success: (res) => {
          console.log('📥 API响应状态:', res.statusCode)
          
          if (res.statusCode === 200) {
            if (res.data.code === 200) {
              resolve(res.data)
            } else if (res.data.code === 400) {
              reject(new Error(res.data.message || '请求参数错误'))
            } else if (res.data.code === 404) {
              reject(new Error(res.data.message || '接口不存在或救助申请不存在'))
            } else if (res.data.code === 500) {
              reject(new Error(res.data.message || '服务器内部错误'))
            } else {
              reject(new Error(res.data?.message || '分配失败'))
            }
          } else if (res.statusCode === 404) {
            const altUrl = `${app.globalData.baseUrl}/api/rescue-applications/${id}/assign`
            console.log('🔄 尝试备用URL:', altUrl)
            
            wx.request({
              url: altUrl,
              method: 'PUT',
              data: requestData,
              header: {
                'Authorization': `Bearer ${app.globalData.token}`,
                'content-type': 'application/json'
              },
              success: (altRes) => {
                console.log('📥 备用URL响应:', altRes.statusCode, altRes.data)
                if (altRes.statusCode === 200 && altRes.data.code === 200) {
                  resolve(altRes.data)
                } else {
                  reject(new Error(altRes.data?.message || '分配失败'))
                }
              },
              fail: (err) => {
                reject(new Error('所有API路径都尝试失败'))
              }
            })
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${res.data?.message || '请求失败'}`))
          }
        },
        fail: (err) => {
          console.error('❌ 网络请求失败:', err)
          reject(new Error('网络请求失败，请检查连接'))
        }
      })
    })
  },

  fetchRescueData(rescueId) {
    return new Promise((resolve, reject) => {
      const url = `${app.globalData.baseUrl}/api/miniapp/rescue-applications/${rescueId}`
      
      wx.request({
        url: url,
        header: {
          'Authorization': `Bearer ${app.globalData.token}`
        },
        success: (res) => {
          if (res.statusCode === 200 && res.data.code === 200) {
            const data = res.data.data
            if (data.photos && typeof data.photos === 'string') {
              try {
                data.photos = JSON.parse(data.photos)
              } catch (e) {
                data.photos = []
              }
            }
            resolve(data)
          } else {
            reject(new Error(res.data?.message || '获取详情失败'))
          }
        },
        fail: reject
      })
    })
  },

  // 格式化时间
  formatTime(dateTime) {
    if (!dateTime) return '🕐 未知时间'
    try {
      const date = new Date(dateTime)
      const now = new Date()
      const diff = now - date
      const diffMinutes = Math.floor(diff / (1000 * 60))
      const diffHours = Math.floor(diff / (1000 * 60 * 60))
      const diffDays = Math.floor(diff / (1000 * 60 * 60 * 24))
      
      if (diffMinutes < 60) {
        return `${diffMinutes}分钟前`
      } else if (diffHours < 24) {
        return `${diffHours}小时前`
      } else if (diffDays === 1) {
        return '昨天'
      } else if (diffDays < 7) {
        return `${diffDays}天前`
      } else {
        return `${date.getMonth() + 1}月${date.getDate()}日`
      }
    } catch (error) {
      return '时间错误'
    }
  },

  // 格式化日期（用于任务截止日期）
  formatDate(dateString) {
    if (!dateString) return '未设置'
    try {
      const date = new Date(dateString)
      return `${date.getMonth() + 1}月${date.getDate()}日`
    } catch (error) {
      return dateString
    }
  },

  formatDateTime(dateTime) {
    return this.formatTime(dateTime)
  },

  // 返回上一页
  goBack() {
    console.log('⬅️ 返回上一页')
    wx.navigateBack()
  },

  // 查看任务详情
  viewTaskDetail(e) {
    const taskId = e.currentTarget.dataset.taskId
    if (!taskId) {
      wx.showToast({
        title: '该申请暂无任务',
        icon: 'none'
      })
      return
    }
    
    wx.navigateTo({
      url: `/pages/rescue/task-detail/task-detail?id=${taskId}`,
    })
  },

  // 检查任务是否超时
  checkTaskOverdue(dueDate) {
    if (!dueDate) return false 
    try {
      const due = new Date(dueDate)
      const now = new Date()
      return now > due
    } catch (error) {
      return false
    }
  },

  // 完成任务（队长操作）
  completeTask(e) {
    const rescueId = e.currentTarget.dataset.id
    const rescue = this.data.rescues.find(r => r.id == rescueId)
    
    if (!rescue || !rescue.task_id) {
      wx.showToast({
        title: '该申请暂无任务',
        icon: 'none'
      })
      return
    }
    
    wx.showModal({
      title: '确认完成',
      content: `确认标记任务"${rescue.task_title || '救助任务'}"为已完成吗？`,
      success: (res) => {
        if (res.confirm) {
          this.updateTaskStatus(rescue.task_id, 'completed')
        }
      }
    })
  },

  // 更新任务状态
  updateTaskStatus(taskId, status) {
    wx.showLoading({ title: '更新中...' })
    
    const url = `${app.globalData.baseUrl}/api/miniapp/tasks/${taskId}/status`
    
    wx.request({
      url: url,
      method: 'PUT',
      data: { status },
      header: {
        'Authorization': `Bearer ${app.globalData.token}`,
        'content-type': 'application/json'
      },
      success: (res) => {
        wx.hideLoading()
        if (res.statusCode === 200 && res.data.code === 200) {
          wx.showToast({
            title: '✅ 任务状态已更新',
            icon: 'success'
          })
          // 刷新数据
          this.loadRescues(true)
        } else {
          wx.showToast({
            title: res.data?.message || '更新失败',
            icon: 'error'
          })
        }
      },
      fail: (err) => {
        wx.hideLoading()
        wx.showToast({
          title: '网络请求失败',
          icon: 'error'
        })
      }
    })
  },

  onReady() {},
  
  onShow() {
    this.loadRescues(true)
    this.loadMembers()
  },
  
  onHide() {},
  
  onUnload() {},
  
  onPullDownRefresh() {
    this.onRefresh()
    wx.stopPullDownRefresh()
  },
  
  onReachBottom() {
    this.loadMore()
  },
  
  onShareAppMessage() {
    return {
      title: '📋 分配任务',
      path: '/pages/rescue/assign/assign'
    }
  }
})