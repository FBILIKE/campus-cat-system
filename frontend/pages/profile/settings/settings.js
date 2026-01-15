// pages/profile/settings/settings.js
const app = getApp();

Page({
  data: {
    settings: {
      notificationEnabled: true,
      locationEnabled: false,
      autoPlayVideo: false,
      wifiAutoDownload: false,
      privacy: {
        showLocation: false,
        showContact: true
      }
    },
    cacheSize: '0 KB',
    clearingCache: false
  },

  onLoad() {
    this.loadSettings();
    this.calculateCacheSize();
  },

  // 加载设置
  loadSettings() {
    try {
      const savedSettings = wx.getStorageSync('app_settings');
      if (savedSettings) {
        this.setData({
          settings: { ...this.data.settings, ...savedSettings }
        });
      }
    } catch (error) {
      console.error('加载设置失败:', error);
    }
  },

  // 计算缓存大小
  calculateCacheSize() {
    wx.getStorageInfo({
      success: (res) => {
        const sizeKB = (res.currentSize / 1024).toFixed(2);
        this.setData({
          cacheSize: sizeKB + ' KB'
        });
      }
    });
  },

  // 开关切换
  onSwitchChange(e) {
    const { field } = e.currentTarget.dataset;
    const value = e.detail.value;
    
    this.setData({
      [`settings.${field}`]: value
    }, () => {
      this.saveSettings();
    });
  },

  // 隐私设置切换
  onPrivacyChange(e) {
    const { field } = e.currentTarget.dataset;
    const value = e.detail.value;
    
    this.setData({
      [`settings.privacy.${field}`]: value
    }, () => {
      this.saveSettings();
    });
  },

  // 保存设置
  saveSettings() {
    try {
      wx.setStorageSync('app_settings', this.data.settings);
    } catch (error) {
      console.error('保存设置失败:', error);
    }
  },

  // 清除缓存
  clearCache() {
    wx.showModal({
      title: '提示',
      content: '确定要清除缓存吗？',
      success: (res) => {
        if (res.confirm) {
          this.setData({ clearingCache: true });
          
          wx.clearStorage({
            success: () => {
              // 保留登录信息
              const token = wx.getStorageSync('token');
              const userInfo = wx.getStorageSync('userInfo');
              
              wx.setStorageSync('token', token);
              wx.setStorageSync('userInfo', userInfo);
              
              // 重新加载设置
              this.loadSettings();
              this.calculateCacheSize();
              
              this.setData({ clearingCache: false });
              app.showSuccess('缓存已清除');
            },
            fail: (error) => {
              console.error('清除缓存失败:', error);
              this.setData({ clearingCache: false });
              app.showError('清除缓存失败');
            }
          });
        }
      }
    });
  },

  // 关于我们
  aboutUs() {
    wx.showModal({
      title: '关于校园流浪猫管理系统',
      content: '版本：1.0.0\n\n一个专门为校园流浪猫救助和管理设计的系统，帮助爱猫人士更好地关爱校园里的流浪猫。',
      showCancel: false,
      confirmText: '知道了'
    });
  },

  // 用户协议
  userAgreement() {
    wx.showModal({
      title: '用户协议',
      content: '在使用本系统前，请仔细阅读并同意以下协议：\n\n1. 用户应确保提供的信息真实有效\n2. 领养需要经过审核，请配合审核工作\n3. 领养后需按时提交月度反馈报告\n4. 不得利用系统进行违法或不道德行为\n5. 爱护动物，尊重生命',
      showCancel: false,
      confirmText: '已阅读并同意'
    });
  },

  // 隐私政策
  privacyPolicy() {
    wx.showModal({
      title: '隐私政策',
      content: '我们非常重视您的隐私：\n\n1. 您的个人信息将受到严格保护\n2. 仅在必要时收集和使用您的信息\n3. 不会将您的信息分享给第三方\n4. 您可以随时查看和修改个人信息\n5. 如有疑问，请联系系统管理员',
      showCancel: false,
      confirmText: '知道了'
    });
  },

  // 联系客服
  contactUs() {
    wx.showModal({
      title: '联系我们',
      content: '如有问题或建议，请联系：\n\n客服邮箱：cat@campus.edu\n联系电话：123-4567890\n工作时间：周一至周五 9:00-17:00',
      showCancel: false,
      confirmText: '好的'
    });
  },

  // 检查更新
  checkUpdate() {
    app.showLoading('检查中...');
    
    setTimeout(() => {
      app.hideLoading();
      app.showSuccess('已是最新版本');
    }, 1000);
  },

  // 返回
  goBack() {
    wx.navigateBack();
  }
});