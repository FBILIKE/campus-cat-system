// pages/members/manage/manage.js
const app = getApp();

Page({
  data: {
    memberId: null,
    memberInfo: null,
    tasks: [],
    loading: false,
    hasMore: true,
    page: 1,
    pageSize: 10,
    currentTab: 'tasks', // tasks, stats, assignments
    userRole: 'team_leader',
    showTaskModal: false,
    taskForm: {
      title: '',
      description: '',
      task_type: 'other',
      priority: 'medium',
      due_date: '',
      cat_id: null
    },
    submittingTask: false,
    cats: [],
    showCatSelector: false,
    selectedCat: null,
    
    taskTypes: [
      { label: '救助任务', value: 'rescue' },
      { label: '喂养任务', value: 'feed' },
      { label: '医疗任务', value: 'medical' },
      { label: '其他任务', value: 'other' }
    ],
    
    priorityLevels: [
      { label: '低', value: 'low' },
      { label: '中', value: 'medium' },
      { label: '高', value: 'high' }
    ],
    
    statusMap: {
      'pending': { text: '待开始', color: '#FF9800' },
      'in_progress': { text: '进行中', color: '#2196F3' },
      'completed': { text: '已完成', color: '#4CAF50' },
      'cancelled': { text: '已取消', color: '#757575' }
    },
    
    stats: {
      totalTasks: 0,
      completedTasks: 0,
      completionRate: 0,
      overdueTasks: 0,
      avgCompletionTime: 0
    }
  },

  onLoad(options) {
    if (options && options.id) {
      this.setData({ memberId: options.id });
      
      const userInfo = app.globalData.userInfo;
      if (userInfo && userInfo.role === 'team_leader') {
        this.setData({ userRole: userInfo.role });
        this.loadMemberInfo(options.id);
        this.loadMemberTasks(options.id);
        this.loadMemberStats(options.id);
      } else {
        wx.navigateBack();
        app.showError('没有权限访问');
      }
    } else {
      wx.navigateBack();
    }
  },

  // 加载队员信息
  async loadMemberInfo(memberId) {
    try {
      const res = await app.request({
        url: '/users/' + memberId,
        method: 'GET'
      });
      
      this.setData({
        memberInfo: res.data
      });
      
    } catch (error) {
      console.error('加载队员信息失败:', error);
      app.showError('加载失败');
    }
  },

  // 加载队员任务
  async loadMemberTasks(memberId, refresh = false) {
    if (this.data.loading) return;
    
    this.setData({ loading: true });
    
    if (refresh) {
      this.setData({ page: 1, tasks: [], hasMore: true });
    }

    try {
      const params = {
        page: this.data.page,
        page_size: this.data.pageSize,
        assigned_to: memberId
      };

      const res = await app.request({
        url: '/tasks',
        method: 'GET',
        data: params
      });

      const newTasks = res.data.list || [];
      
      // 格式化时间
      const tasks = newTasks.map(task => {
        if (task.due_date) {
          task.due_date_text = this.formatDate(task.due_date);
        }
        
        if (task.completed_at) {
          task.completed_at_text = this.formatTime(task.completed_at);
        }
        
        return task;
      });

      const allTasks = refresh ? tasks : [...this.data.tasks, ...tasks];
      
      this.setData({
        tasks: allTasks,
        loading: false,
        hasMore: newTasks.length >= this.data.pageSize,
        page: this.data.page + 1
      });

      if (refresh) {
        wx.stopPullDownRefresh();
      }
      
    } catch (error) {
      console.error('加载任务失败:', error);
      this.setData({ loading: false });
      if (refresh) {
        wx.stopPullDownRefresh();
      }
    }
  },

  // 加载队员统计
  async loadMemberStats(memberId) {
    try {
      const res = await app.request({
        url: `/team/members/${memberId}/stats`,
        method: 'GET'
      });
      
      const stats = res.data;
      
      // 计算完成率
      const completionRate = stats.total_tasks > 0 ? 
        Math.round((stats.completed_tasks / stats.total_tasks) * 100) : 0;
      
      this.setData({
        stats: {
          totalTasks: stats.total_tasks || 0,
          completedTasks: stats.completed_tasks || 0,
          completionRate: completionRate,
          overdueTasks: stats.overdue_tasks || 0,
          avgCompletionTime: stats.avg_completion_time || 0
        }
      });
      
    } catch (error) {
      console.error('加载统计失败:', error);
    }
  },

  // 加载猫咪列表
  async loadCats() {
    try {
      const res = await app.request({
        url: '/cats',
        method: 'GET',
        data: {
          is_active: true,
          page_size: 100
        }
      });
      
      this.setData({ cats: res.data.list || [] });
    } catch (error) {
      console.error('加载猫咪列表失败:', error);
    }
  },

  // 格式化日期
  formatDate(dateString) {
    const date = new Date(dateString);
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return `${month}月${day}日`;
  },

  // 格式化时间
  formatTime(timestamp) {
    const date = new Date(timestamp * 1000);
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${month}-${day} ${hours}:${minutes}`;
  },

  // 切换标签页
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    if (this.data.currentTab === tab) return;
    
    this.setData({ currentTab: tab });
  },

  // 查看任务详情
  viewTaskDetail(e) {
    const taskId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/rescue/task-detail/detail?id=${taskId}`
    });
  },

  // 显示分配任务弹窗
  showTaskModal() {
    this.loadCats(); // 加载猫咪列表
    
    // 设置默认截止日期为明天
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const formattedDate = tomorrow.toISOString().split('T')[0];
    
    this.setData({
      showTaskModal: true,
      taskForm: {
        title: '',
        description: '',
        task_type: 'other',
        priority: 'medium',
        due_date: formattedDate,
        cat_id: null
      },
      selectedCat: null
    });
  },

  // 隐藏任务弹窗
  hideTaskModal() {
    this.setData({ showTaskModal: false });
  },

  // 任务表单输入
  onTaskInputChange(e) {
    const { field } = e.currentTarget.dataset;
    this.setData({
      [`taskForm.${field}`]: e.detail.value
    });
  },

  // 选择任务类型
  onTaskTypeChange(e) {
    const value = e.detail.value;
    const taskType = this.data.taskTypes[value].value;
    this.setData({
      'taskForm.task_type': taskType
    });
  },

  // 选择优先级
  onPriorityChange(e) {
    const value = e.detail.value;
    const priority = this.data.priorityLevels[value].value;
    this.setData({
      'taskForm.priority': priority
    });
  },

  // 选择截止日期
  onDateChange(e) {
    this.setData({
      'taskForm.due_date': e.detail.value
    });
  },

  // 选择关联猫咪
  showCatSelector() {
    this.setData({ showCatSelector: true });
  },

  selectCat(e) {
    const cat = e.currentTarget.dataset.cat;
    this.setData({
      selectedCat: cat,
      'taskForm.cat_id': cat.id,
      showCatSelector: false
    });
  },

  clearCat() {
    this.setData({
      selectedCat: null,
      'taskForm.cat_id': null
    });
  },

  // 验证任务表单
  validateTaskForm() {
    const { title, description } = this.data.taskForm;
    
    if (!title.trim()) {
      app.showError('请输入任务标题');
      return false;
    }
    
    if (!description.trim()) {
      app.showError('请输入任务描述');
      return false;
    }
    
    return true;
  },

  // 分配任务
  async assignTask() {
    if (!this.validateTaskForm()) {
      return;
    }

    this.setData({ submittingTask: true });
    app.showLoading('分配中...');

    try {
      const res = await app.request({
        url: '/tasks',
        method: 'POST',
        data: {
          ...this.data.taskForm,
          assigned_to: this.data.memberId,
          status: 'pending'
        }
      });

      app.showSuccess('任务分配成功');
      
      // 关闭弹窗
      this.hideTaskModal();
      
      // 重新加载任务列表
      this.loadMemberTasks(this.data.memberId, true);
      this.loadMemberStats(this.data.memberId);
      
    } catch (error) {
      console.error('分配任务失败:', error);
      app.showError(error.message || '分配失败');
    } finally {
      this.setData({ submittingTask: false });
      app.hideLoading();
    }
  },

  // 取消任务
  async cancelTask(e) {
    const taskId = e.currentTarget.dataset.id;
    const taskTitle = e.currentTarget.dataset.title;
    
    wx.showModal({
      title: '取消任务',
      content: `确定要取消任务 "${taskTitle}" 吗？`,
      success: async (res) => {
        if (res.confirm) {
          try {
            await app.request({
              url: `/tasks/${taskId}/cancel`,
              method: 'POST'
            });
            
            app.showSuccess('任务已取消');
            
            // 重新加载任务列表
            this.loadMemberTasks(this.data.memberId, true);
            this.loadMemberStats(this.data.memberId);
            
          } catch (error) {
            console.error('取消任务失败:', error);
            app.showError(error.message || '取消失败');
          }
        }
      }
    });
  },

  // 重新分配任务
  reassignTask(e) {
    const taskId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/rescue/reassign/reassign?task_id=${taskId}`
    });
  },

  // 发送提醒
  async sendReminder(e) {
    const taskId = e.currentTarget.dataset.id;
    const taskTitle = e.currentTarget.dataset.title;
    
    wx.showModal({
      title: '发送提醒',
      content: `确定要发送任务 "${taskTitle}" 的提醒吗？`,
      success: async (res) => {
        if (res.confirm) {
          try {
            await app.request({
              url: `/tasks/${taskId}/remind`,
              method: 'POST'
            });
            
            app.showSuccess('提醒已发送');
            
          } catch (error) {
            console.error('发送提醒失败:', error);
            app.showError(error.message || '发送失败');
          }
        }
      }
    });
  },

  // 查看队员反馈
  viewMemberFeedbacks() {
    wx.navigateTo({
      url: `/pages/members/feedbacks/list?id=${this.data.memberId}`
    });
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadMemberTasks(this.data.memberId, true);
    this.loadMemberStats(this.data.memberId);
  },

  // 上拉加载更多
  onReachBottom() {
    if (this.data.hasMore && !this.data.loading && this.data.currentTab === 'tasks') {
      this.loadMemberTasks(this.data.memberId);
    }
  },

  // 返回
  goBack() {
    wx.navigateBack();
  },

  // 阻止事件冒泡
  stopPropagation() {
    // 空函数，用于阻止事件冒泡
  }
});