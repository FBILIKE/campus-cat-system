// pages/rescue/tasks/tasks.js
const app = getApp();

Page({
  data: {
    tasks: [],
    loading: false,
    hasMore: true,
    page: 1,
    pageSize: 10,
    currentTab: 'my', // my, assigned, all
    userRole: 'team_member',
    userId: null,
    
    statusMap: {
      'pending': { text: '待开始', color: '#FF9800' },
      'in_progress': { text: '进行中', color: '#2196F3' },
      'completed': { text: '已完成', color: '#4CAF50' },
      'cancelled': { text: '已取消', color: '#757575' }
    },
    
    priorityMap: {
      'low': { text: '低', color: '#4CAF50' },
      'medium': { text: '中', color: '#FF9800' },
      'high': { text: '高', color: '#F44336' }
    }
  },

  onLoad() {
    const userInfo = app.globalData.userInfo;
    if (userInfo && (userInfo.role === 'team_member' || userInfo.role === 'team_leader')) {
      this.setData({ 
        userRole: userInfo.role,
        userId: userInfo.id
      });
      console.log('✅ 用户信息:', { role: this.data.userRole, userId: this.data.userId });
      this.loadTasks();
    } else {
      wx.navigateBack();
      app.showError('没有权限访问');
    }
  },

  onShow() {
    this.loadTasks();
  },

  async loadTasks(refresh = false) {
    if (this.data.loading) return;
    
    this.setData({ loading: true });
    
    if (refresh) {
      this.setData({ 
        page: 1, 
        tasks: [], 
        hasMore: true 
      });
    }

    try {
      const params = {
        page: this.data.page,
        pageSize: this.data.pageSize
      };

      console.log('📋 当前标签页:', this.data.currentTab);
      console.log('👤 当前用户ID:', this.data.userId);
      
      if (this.data.currentTab === 'my') {
        params.assigned_to = this.data.userId;
      } else if (this.data.currentTab === 'assigned') {
        params.assigned_by = this.data.userId;
      }

      console.log('📋 加载任务参数:', params);
      
      const res = await app.request({
        url: '/api/tasks',
        method: 'GET',
        data: params
      });

      console.log('📋 任务接口响应:', res);

      if (res.code === 200) {
        const newTasks = res.data.list || [];
        
        console.log(`✅ 获取到 ${newTasks.length} 个任务`);
        
        const tasks = newTasks.map(task => {
          if (task.due_date) {
            task.due_date_text = this.formatDate(task.due_date);
          }
          
          if (task.created_at) {
            task.created_at_text = this.formatRelativeTime(task.created_at);
          }
          
          if (!task.assigned_to_name && task.assigned_to_real_name) {
            task.assigned_to_name = task.assigned_to_real_name;
          }
          if (!task.assigned_by_name && task.assigned_by_real_name) {
            task.assigned_by_name = task.assigned_by_real_name;
          }
          
          if (task.priority) {
            task.priority_text = this.data.priorityMap[task.priority]?.text || task.priority;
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

      } else {
        throw new Error(res.message || '获取任务失败');
      }

      if (refresh) {
        wx.stopPullDownRefresh();
      }
      
    } catch (error) {
      console.error('❌ 加载任务失败:', error);
      this.setData({ loading: false });
      
      wx.showToast({
        title: error.message || '加载失败',
        icon: 'none'
      });
      
      if (refresh) {
        wx.stopPullDownRefresh();
      }
    }
  },

  formatDate(dateString) {
    if (!dateString) return '无截止日期';
    
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return '日期无效';
      
      const now = new Date();
      const diff = date - now;
      const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
      
      if (days < 0) {
        return '已过期';
      } else if (days === 0) {
        return '今天到期';
      } else if (days === 1) {
        return '明天到期';
      } else if (days <= 7) {
        return `${days}天后到期`;
      } else {
        const month = date.getMonth() + 1;
        const day = date.getDate();
        return `${month}月${day}日到期`;
      }
    } catch (error) {
      return '日期无效';
    }
  },

  formatRelativeTime(timestamp) {
    if (!timestamp) return '';
    
    try {
      const date = new Date(timestamp);
      if (isNaN(date.getTime())) return '';
      
      const now = new Date();
      const diff = now - date;
      const minutes = Math.floor(diff / (1000 * 60));
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      
      if (minutes < 60) {
        return `${minutes}分钟前`;
      } else if (hours < 24) {
        return `${hours}小时前`;
      } else if (days === 1) {
        return '昨天';
      } else if (days < 7) {
        return `${days}天前`;
      } else if (days < 30) {
        return `${Math.floor(days / 7)}周前`;
      } else {
        const month = date.getMonth() + 1;
        const day = date.getDate();
        return `${month}月${day}日`;
      }
    } catch (error) {
      return '';
    }
  },

  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    if (this.data.currentTab === tab) return;
    
    console.log(`🔄 切换标签页: ${this.data.currentTab} -> ${tab}`);
    
    this.setData({ 
      currentTab: tab,
      page: 1,
      hasMore: true,
      tasks: []
    }, () => {
      this.loadTasks(true);
    });
  },

  // 查看任务详情
  viewTaskDetail(e) {
    const taskId = e.currentTarget.dataset.id;
    const task = this.data.tasks.find(t => t.id == taskId);
    
    console.log('👁️ 查看任务详情:', taskId, task);
    console.log('跳转路径:', `/pages/rescue/task-detail/task-detail?id=${taskId}`);
    
    if (task) {
      wx.navigateTo({
        url: `/pages/rescue/task-detail/task-detail?id=${taskId}`,
        success: (res) => {
          console.log('✅ 页面跳转成功:', res);
        },
        fail: (error) => {
          console.error('❌ 页面跳转失败:', error);
          wx.showToast({
            title: '页面跳转失败',
            icon: 'error'
          });
        }
      });
    }
  },

  async startTask(e) {
    const taskId = e.currentTarget.dataset.id;
    const index = e.currentTarget.dataset.index;
    
    wx.showModal({
      title: '确认开始',
      content: '确认开始执行这个任务吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            const result = await app.request({
              url: `/api/tasks/${taskId}`,
              method: 'PUT',
              data: { 
                status: 'in_progress',
                updated_at: new Date().toISOString()
              }
            });
            
            if (result.code === 200) {
              wx.showToast({
                title: '✅ 已开始任务',
                icon: 'success'
              });
              
              const tasks = [...this.data.tasks];
              tasks[index].status = 'in_progress';
              tasks[index].updated_at = new Date().toISOString();
              
              this.setData({ tasks });
            } else {
              throw new Error(result.message || '开始失败');
            }
            
          } catch (error) {
            console.error('❌ 开始任务失败:', error);
            wx.showToast({
              title: error.message || '开始失败',
              icon: 'error'
            });
          }
        }
      }
    });
  },

  async completeTask(e) {
    const taskId = e.currentTarget.dataset.id;
    const index = e.currentTarget.dataset.index;
    const task = this.data.tasks[index];
    
    console.log('🏁 完成任务，ID:', taskId);
    
    wx.showModal({
      title: '完成任务',
      content: '确认完成这个任务吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            console.log('📤 提交完成请求，任务ID:', taskId);
            
            // 注意：使用正确的API路径
            const result = await app.request({
              url: `/api/tasks/${taskId}`,
              method: 'PUT',
              data: { 
                status: 'completed'
                // 不需要提交feedback字段
              }
            });
            
            console.log('📥 完成响应:', result);
            
            if (result.code === 200) {
              wx.showToast({
                title: '✅ 任务已完成',
                icon: 'success'
              });
              
              // 更新本地数据
              const tasks = [...this.data.tasks];
              tasks[index].status = 'completed';
              tasks[index].completed_at = new Date().toISOString();
              tasks[index].updated_at = new Date().toISOString();
              
              this.setData({ tasks });
              
              // 不需要跳转到反馈页面
              console.log('🏁 任务状态已更新，无需反馈');
              
            } else {
              throw new Error(result.message || '完成失败');
            }
            
          } catch (error) {
            console.error('❌ 完成任务失败:', error);
            
            // 更详细的错误提示
            wx.showModal({
              title: '操作失败',
              content: `错误：${error.message || '请重试'}`,
              showCancel: false
            });
          }
        }
      }
    });
  },
  
  // 返回按钮点击事件
  goBack() {
    wx.navigateBack({
      delta: 1
    });
  },

  onPullDownRefresh() {
    console.log('🔄 下拉刷新');
    this.loadTasks(true);
  },

  onReachBottom() {
    console.log('⬇️ 上拉加载更多');
    if (this.data.hasMore && !this.data.loading) {
      this.loadTasks();
    } else if (!this.data.hasMore) {
      wx.showToast({
        title: '没有更多任务了',
        icon: 'none',
        duration: 1000
      });
    }
  }
});