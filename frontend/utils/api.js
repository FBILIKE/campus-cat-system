const app = getApp();

export const API = {
  // 认证相关
  login: (data) => app.request({ url: '/auth/login', method: 'POST', data }),
  register: (data) => app.request({ url: '/auth/register', method: 'POST', data }),
  getProfile: () => app.request({ url: '/users/profile', method: 'GET' }),
  updateProfile: (data) => app.request({ url: '/users/profile', method: 'PUT', data }),
  
  // 猫咪相关
  getCats: (params) => app.request({ url: '/cats', method: 'GET', data: params }),
  getCatDetail: (id) => app.request({ url: `/cats/${id}`, method: 'GET' }),
  searchCats: (keyword) => app.request({ url: '/cats/search', method: 'GET', data: { keyword } }),
  getTodayUpdatedCats: () => app.request({ url: '/cats/today-updated', method: 'GET' }),
  addFavorite: (catId) => app.request({ url: `/cats/${catId}/favorite`, method: 'POST' }),
  removeFavorite: (catId) => app.request({ url: `/cats/${catId}/favorite`, method: 'DELETE' }),
  getMyFavorites: (params) => app.request({ url: '/cats/favorites/my', method: 'GET', data: params }),
  
  // 救助相关
  applyRescue: (data) => app.request({ url: '/rescue/apply', method: 'POST', data }),
  
  // 通知相关
  getNotifications: (params) => app.request({ url: '/notifications', method: 'GET', data: params })
};