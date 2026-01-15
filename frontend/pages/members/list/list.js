// pages/members/list/list.js
const app = getApp();

Page({
  data: {
    members: [],
    loading: false,
    hasMore: true,
    page: 1,
    pageSize: 10,
    searchKeyword: '',
    showSearch: false,
    currentTab: 'all', // all, team_member, team_leader
    userRole: 'student',
    showAddMember: false,
    newMemberUsername: '',
    addingMember: false,
    showTransferModal: false,
    selectedMemberId: null,
    selectedMemberName: ''
  },

  onLoad() {
    const userInfo = app.globalData.userInfo;
    if (userInfo && userInfo.role === 'team_leader') {
      this.setData({ userRole: userInfo.role });
      this.loadMembers();
    } else {
      wx.navigateBack();
      app.showError('没有权限访问');
    }
  },

  onShow() {
    this.loadMembers();
  },

  async loadMembers(refresh = false) {
    if (this.data.loading) return;
    
    this.setData({ loading: true });
    
    if (refresh) {
      this.setData({ page: 1, members: [], hasMore: true });
    }

    try {
      const params = {
        page: this.data.page,
        page_size: this.data.pageSize,
        role: 'team_member' // 只获取队员
      };

      if (this.data.searchKeyword) {
        params.keyword = this.data.searchKeyword;
      }

      if (this.data.currentTab === 'team_leader') {
        params.role = 'team_leader';
      } else if (this.data.currentTab === 'all') {
        // 获取所有小队成员
        const [membersRes, leadersRes] = await Promise.all([
          app.request({
            url: '/users',
            method: 'GET',
            data: { ...params, role: 'team_member' }
          }),
          app.request({
            url: '/users',
            method: 'GET',
            data: { ...params, role: 'team_leader' }
          })
        ]);

        const allMembers = [
          ...(membersRes.data.list || []),
          ...(leadersRes.data.list || [])
        ];

        const members = allMembers.map(member => ({
          ...member,
          status_text: member.status === 'active' ? '正常' : 
                      member.status === 'inactive' ? '停用' : '封禁'
        }));

        const allData = refresh ? members : [...this.data.members, ...members];
        
        this.setData({
          members: allData,
          loading: false,
          hasMore: false // 合并数据，不支持分页
        });

        if (refresh) {
          wx.stopPullDownRefresh();
        }
        
        return;
      }

      const res = await app.request({
        url: '/users',
        method: 'GET',
        data: params
      });

      const newMembers = res.data.list || [];
      
      const members = newMembers.map(member => ({
        ...member,
        status_text: member.status === 'active' ? '正常' : 
                    member.status === 'inactive' ? '停用' : '封禁'
      }));

      const allMembers = refresh ? members : [...this.data.members, ...members];
      
      this.setData({
        members: allMembers,
        loading: false,
        hasMore: newMembers.length >= this.data.pageSize,
        page: this.data.page + 1
      });

      if (refresh) {
        wx.stopPullDownRefresh();
      }
      
    } catch (error) {
      console.error('加载队员失败:', error);
      this.setData({ loading: false });
      if (refresh) {
        wx.stopPullDownRefresh();
      }
    }
  },

  // 切换标签页
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    if (this.data.currentTab === tab) return;
    
    this.setData({ currentTab: tab }, () => {
      this.loadMembers(true);
    });
  },

  // 搜索输入
  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value });
  },

  onSearchConfirm() {
    this.loadMembers(true);
    this.setData({ showSearch: false });
  },

  toggleSearch() {
    this.setData({ showSearch: !this.data.showSearch });
  },

  // 查看队员详情
  viewMemberDetail(e) {
    const memberId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/members/detail/detail?id=${memberId}`
    });
  },

  // 显示添加队员弹窗
  showAddMemberModal() {
    this.setData({
      showAddMember: true,
      newMemberUsername: ''
    });
  },

  // 隐藏添加队员弹窗
  hideAddMemberModal() {
    this.setData({ showAddMember: false });
  },

  // 输入新队员学号/工号
  onNewMemberInput(e) {
    this.setData({ newMemberUsername: e.detail.value });
  },

  // 添加队员
  async addMember() {
    const { newMemberUsername } = this.data;
    
    if (!newMemberUsername.trim()) {
      app.showError('请输入学号/工号');
      return;
    }

    this.setData({ addingMember: true });
    app.showLoading('添加中...');

    try {
      await app.request({
        url: '/team/members',
        method: 'POST',
        data: {
          username: newMemberUsername.trim(),
          role: 'team_member'
        }
      });

      app.showSuccess('添加成功');
      
      this.setData({
        showAddMember: false,
        addingMember: false,
        newMemberUsername: ''
      });
      
      // 重新加载列表
      this.loadMembers(true);
      
    } catch (error) {
      console.error('添加队员失败:', error);
      app.showError(error.message || '添加失败');
      this.setData({ addingMember: false });
    } finally {
      app.hideLoading();
    }
  },

  // 移除队员
  async removeMember(e) {
    const memberId = e.currentTarget.dataset.id;
    const memberName = e.currentTarget.dataset.name;
    
    wx.showModal({
      title: '移除队员',
      content: `确定要移除队员 ${memberName} 吗？`,
      success: async (res) => {
        if (res.confirm) {
          try {
            await app.request({
              url: `/team/members/${memberId}`,
              method: 'DELETE'
            });
            
            app.showSuccess('移除成功');
            
            // 重新加载列表
            this.loadMembers(true);
            
          } catch (error) {
            console.error('移除队员失败:', error);
            app.showError(error.message || '移除失败');
          }
        }
      }
    });
  },

  // 转移队长权限
  showTransferLeaderModal(e) {
    const memberId = e.currentTarget.dataset.id;
    const memberName = e.currentTarget.dataset.name;
    
    this.setData({
      showTransferModal: true,
      selectedMemberId: memberId,
      selectedMemberName: memberName
    });
  },

  hideTransferModal() {
    this.setData({ showTransferModal: false });
  },

  // 确认转移队长权限
  async confirmTransferLeader() {
    const { selectedMemberId, selectedMemberName } = this.data;
    
    wx.showModal({
      title: '转移队长权限',
      content: `确定要将队长权限转移给 ${selectedMemberName} 吗？`,
      success: async (res) => {
        if (res.confirm) {
          try {
            await app.request({
              url: `/team/transfer-leadership`,
              method: 'POST',
              data: {
                new_leader_id: selectedMemberId
              }
            });
            
            app.showSuccess('队长权限已转移');
            
            // 重新加载列表
            this.loadMembers(true);
            
            // 关闭弹窗
            this.hideTransferModal();
            
          } catch (error) {
            console.error('转移权限失败:', error);
            app.showError(error.message || '转移失败');
          }
        }
      }
    });
  },

  // 修改队员状态
  async updateMemberStatus(e) {
    const memberId = e.currentTarget.dataset.id;
    const currentStatus = e.currentTarget.dataset.status;
    const memberName = e.currentTarget.dataset.name;
    
    const statusText = currentStatus === 'active' ? '停用' : '启用';
    
    wx.showModal({
      title: `${statusText}队员`,
      content: `确定要${statusText}队员 ${memberName} 吗？`,
      success: async (res) => {
        if (res.confirm) {
          try {
            const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
            
            await app.request({
              url: `/users/${memberId}/status`,
              method: 'PUT',
              data: {
                status: newStatus
              }
            });
            
            app.showSuccess(`${statusText}成功`);
            
            // 重新加载列表
            this.loadMembers(true);
            
          } catch (error) {
            console.error('修改状态失败:', error);
            app.showError(error.message || '操作失败');
          }
        }
      }
    });
  },

  // 查看队员任务统计
  viewMemberStats(e) {
    const memberId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/members/stats/stats?id=${memberId}`
    });
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadMembers(true);
  },

  // 上拉加载更多
  onReachBottom() {
    if (this.data.hasMore && !this.data.loading && this.data.currentTab !== 'all') {
      this.loadMembers();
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