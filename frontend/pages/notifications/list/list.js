// pages/notifications/list/list.js - 简化版
const app = getApp();

Page({
  data: {
    notifications: [],
    loading: false,
    hasMore: true,
    page: 1,
    pageSize: 10
  },

  onLoad() {
    this.loadNotifications(true);
  },

  onShow() {
    // 每次显示页面都刷新
    this.loadNotifications(true);
  },

  // 获取图标表情
  getIconEmoji(item) {
    const iconMap = {
      'success': '✅',
      'warning': '⚠️',
      'error': '❌',
      'info': 'ℹ️',
      'feedback': '📝',
      'adoption': '🏠',
      'system': '🔔'
    };
    return iconMap[item.icon_type] || '📄';
  },

  async loadNotifications(refresh = false) {
    if (this.data.loading) return;
    
    this.setData({ loading: true });
    
    if (refresh) {
      this.setData({ 
        page: 1, 
        notifications: [], 
        hasMore: true 
      });
    }

    try {
      const res = await app.request({
        url: '/api/miniapp/notifications/user',
        method: 'GET',
        data: {
          page: this.data.page,
          page_size: this.data.pageSize
        }
      });

      console.log('获取通知响应:', res);

      if (res.code === 200) {
        const newNotifications = res.data.notifications || [];
        
        // 处理通知数据
        const notifications = newNotifications.map(notification => {
          // 添加图标表情
          notification.icon_emoji = this.getIconEmoji(notification);
          
          // 格式化时间
          if (notification.created_at) {
            notification.created_at_text = this.formatTime(notification.created_at);
          }
          
          return notification;
        });

        const allNotifications = refresh ? notifications : [...this.data.notifications, ...notifications];
        
        this.setData({
          notifications: allNotifications,
          loading: false,
          hasMore: allNotifications.length < (res.data.total || 0),
          page: this.data.page + 1,
          unreadCount: res.data.unread_count || 0
        });

        if (refresh) {
          wx.stopPullDownRefresh();
        }
      } else {
        throw new Error(res.message || '加载失败');
      }
    } catch (error) {
      console.error('加载通知失败:', error);
      this.setData({ loading: false });
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
      
      if (refresh) {
        wx.stopPullDownRefresh();
      }
    }
  },

  // 查看通知详情
  viewNotification(e) {
    const notificationId = e.currentTarget.dataset.id;
    const index = e.currentTarget.dataset.index;
    const notification = this.data.notifications[index];
    
    // 如果有跳转链接，跳转到对应页面
    if (notification.action_url) {
      this.handleNotificationAction(notification);
    }
  },

  // 处理通知点击跳转
  handleNotificationAction(notification) {
    // 根据通知类型处理不同的跳转
    switch (notification.related_type) {
      case 'feedback_submit':
      case 'feedback_reviewed':
      case 'feedback_overdue':
        // 跳转到反馈详情页面
        if (notification.related_data && notification.related_data.adoption_id) {
          wx.navigateTo({
            url: `/pages/adoption/my-feedback/feedback?adoption_id=${notification.related_data.adoption_id}`
          });
        }
        break;
        
      case 'adoption_apply':
      case 'adoption_approve':
      case 'adoption_reject':
      case 'adoption_reviewing':
        // 跳转到我的领养页面
        wx.switchTab({
          url: '/pages/adoption/my/my'
        });
        break;
        
      case 'adoption_new':
        // 队长收到新申请，跳转到审核页面
        wx.switchTab({
          url: '/pages/adoption/review/review'
        });
        break;
        
      default:
        // 如果有action_url，跳转到指定页面
        if (notification.action_url) {
          wx.navigateTo({
            url: notification.action_url
          });
        }
    }
  },

  // 格式化时间
  formatTime(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    
    if (diff < 60 * 1000) {
      return '刚刚';
    } else if (diff < 60 * 60 * 1000) {
      const minutes = Math.floor(diff / (60 * 1000));
      return `${minutes}分钟前`;
    } else if (diff < 24 * 60 * 60 * 1000) {
      const hours = Math.floor(diff / (60 * 60 * 1000));
      return `${hours}小时前`;
    } else if (diff < 30 * 24 * 60 * 60 * 1000) {
      const days = Math.floor(diff / (24 * 60 * 60 * 1000));
      return `${days}天前`;
    } else {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadNotifications(true);
  },

  // 上拉加载更多
  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadNotifications();
    }
  }
});