// utils/upload.js
const app = getApp();

class UploadUtil {
  /**
   * 上传图片到服务器
   * @param {string} tempFilePath 临时文件路径
   * @param {string} type 图片类型：avatar, cat_photo
   * @returns {Promise<string>} 返回图片URL
   */
  static uploadImage(tempFilePath, type = 'cat_image') {
    return new Promise((resolve, reject) => {
      if (!tempFilePath.startsWith('wxfile://')) {
        // 如果不是临时文件路径，直接返回
        resolve(tempFilePath);
        return;
      }
      
      console.log('开始上传图片:', tempFilePath, '类型:', type);
      
      wx.uploadFile({
        url: app.globalData.baseUrl + '/api/miniapp/upload',
        filePath: tempFilePath,
        name: 'file',
        formData: {
          type: type
        },
        header: {
          'token': app.globalData.token
        },
        success: (res) => {
          try {
            const data = JSON.parse(res.data);
            console.log('上传图片响应:', data);
            
            if (data.code === 200) {
              const imageUrl = data.data.url || data.data;
              console.log('上传成功，图片URL:', imageUrl);
              resolve(imageUrl);
            } else {
              reject(new Error(data.message || '上传失败'));
            }
          } catch (error) {
            console.error('解析上传响应失败:', error);
            reject(error);
          }
        },
        fail: (err) => {
          console.error('上传图片失败:', err);
          reject(err);
        }
      });
    });
  }

  /**
   * 批量上传图片
   * @param {Array<string>} tempFilePaths 临时文件路径数组
   * @param {string} type 图片类型
   * @returns {Promise<Array<string>>} 返回图片URL数组
   */
  static async uploadImages(tempFilePaths, type = 'cat_image') {
    const uploadedUrls = [];
    
    for (const tempFilePath of tempFilePaths) {
      try {
        const url = await this.uploadImage(tempFilePath, type);
        uploadedUrls.push(url);
      } catch (error) {
        console.error('上传图片失败:', error);
        // 继续上传其他图片
      }
    }
    
    return uploadedUrls;
  }
}

export default UploadUtil;