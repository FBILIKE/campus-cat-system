// 队长功能主JavaScript文件

// 队长功能主JavaScript文件 - 简化版

// 页面数据状态
let currentLeader = null;
let currentMembers = [];
let currentTasks = [];
let currentCats = [];
let currentRescueTasks = [];
let currentAdoptions = [];
let currentAlerts = [];
let currentNotifications = [];
let currentViewingCatId = null;


// 照片上传功能相关函数

// 全局变量
let selectedFiles = [];
let currentUploadCatId = null;



// 打开上传照片模态框
// 打开上传照片模态框 - 确保创建所有必要元素
function openUploadPhotoModal() {
    console.log('📸 打开上传照片模态框');

    // 确保有猫咪ID
    if (!currentViewingCatId) {
        console.error('❌ 没有猫咪ID，无法上传');
        showError('请先选择猫咪');
        return;
    }

    currentUploadCatId = currentViewingCatId;
    console.log(`🐱 为猫咪 ${currentUploadCatId} 打开上传模态框`);

    // 1. 检查模态框是否存在
    let modal = document.getElementById('uploadPhotoModal');

    // 2. 如果不存在，创建它
    if (!modal) {
        console.log('📝 创建上传照片模态框');
        modal = document.createElement('div');
        modal.id = 'uploadPhotoModal';
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h3 class="modal-title">上传猫咪照片</h3>
                    <button class="modal-close" onclick="closeModal('uploadPhotoModal')">×</button>
                </div>
                <div class="modal-body">
                    <form id="uploadPhotoForm">
                        <div id="uploadCatInfo" style="margin-bottom: 15px; padding: 10px; background: #f8f9fa; border-radius: 5px;">
                            为猫咪 ID: ${currentUploadCatId} 上传照片
                        </div>
                        
                        <div class="form-group">
                            <label for="uploadPhotos">选择照片（可多选）</label>
                            <input type="file" 
                                   id="uploadPhotos" 
                                   name="photos" 
                                   multiple 
                                   accept="image/*" 
                                   onchange="previewUploadPhotos()"
                                   style="display: block; width: 100%; padding: 10px; margin: 10px 0; border: 2px dashed #ccc; border-radius: 5px; cursor: pointer;">
                            <small class="text-muted">支持 JPG, PNG, GIF 格式，单张不超过 5MB</small>
                        </div>
                        
                        <div id="photoUploadPreviewContainer" style="display: none; margin: 15px 0;">
                            <h5>照片预览 (<span id="uploadPhotoCount">0</span> 张)</h5>
                            <div id="photoUploadPreviews" style="display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px;"></div>
                        </div>
                        
                        <div class="form-group">
                            <label for="photoDescription">照片描述（可选）</label>
                            <textarea id="photoDescription" class="form-control" rows="3" placeholder="添加照片描述..."></textarea>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" onclick="closeModal('uploadPhotoModal')">取消</button>
                    <button type="button" class="btn btn-primary" onclick="uploadSelectedPhotos()" id="uploadPhotoBtn">
                        <i class="fas fa-upload"></i> 上传照片
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        console.log('✅ 上传照片模态框创建完成');
    }

    // 3. 重置表单
    const form = document.getElementById('uploadPhotoForm');
    if (form) form.reset();

    // 4. 重置预览
    const previewContainer = document.getElementById('photoUploadPreviews');
    if (previewContainer) previewContainer.innerHTML = '';

    const container = document.getElementById('photoUploadPreviewContainer');
    if (container) container.style.display = 'none';

    // 5. 更新猫咪信息显示
    const catInfo = document.getElementById('uploadCatInfo');
    if (catInfo) {
        catInfo.textContent = `为猫咪 ID: ${currentUploadCatId} 上传照片`;
    }

    // 6. 打开模态框
    openModal('uploadPhotoModal');
    console.log('✅ 上传照片模态框已打开');
}
// 预览选择的照片
function previewUploadPhotos() {
    console.log('🖼️ 预览照片函数被调用');

    const input = document.getElementById('uploadPhotos');
    const previewContainer = document.getElementById('photoUploadPreviews');
    const container = document.getElementById('photoUploadPreviewContainer');

    if (!input) {
        console.error('❌ 找不到文件输入元素');
        return;
    }

    console.log('文件输入元素找到，文件数量:', input.files ? input.files.length : 0);

    if (!input.files || input.files.length === 0) {
        console.log('没有选择文件，隐藏预览容器');
        if (container) container.style.display = 'none';
        return;
    }

    if (container) {
        container.style.display = 'block';
        console.log('显示预览容器');
    }

    if (previewContainer) {
        previewContainer.innerHTML = '';
        console.log('清空预览容器');
    }

    const files = Array.from(input.files);
    console.log(`选择 ${files.length} 个文件:`, files.map(f => f.name));

    files.forEach((file, index) => {
        const reader = new FileReader();

        reader.onload = function (e) {
            console.log(`文件 ${index + 1} 预览加载完成:`, file.name);

            if (previewContainer) {
                const preview = document.createElement('div');
                preview.className = 'photo-preview-item';
                preview.style.cssText = 'width: 100px; height: 100px; margin: 5px; position: relative; border: 1px solid #ddd; border-radius: 5px; overflow: hidden;';

                preview.innerHTML = `
                    <img src="${e.target.result}" alt="预览 ${index + 1}" style="width: 100%; height: 100%; object-fit: cover;">
                    <div class="preview-overlay" style="position: absolute; top: 5px; right: 5px;">
                        <button type="button" class="remove-preview-btn" onclick="removeUploadPreview(${index})" style="background: rgba(0,0,0,0.7); color: white; border: none; border-radius: 50%; width: 20px; height: 20px; cursor: pointer;">
                            <i class="fas fa-times" style="font-size: 12px;"></i>
                        </button>
                    </div>
                `;
                previewContainer.appendChild(preview);
            }
        };

        reader.onerror = function (e) {
            console.error(`文件 ${file.name} 预览加载失败:`, e);
        };

        reader.readAsDataURL(file);
    });

    // 更新计数
    const countElement = document.getElementById('uploadPhotoCount');
    if (countElement) {
        countElement.textContent = files.length;
        console.log('更新照片计数:', files.length);
    }
}
// 上传选择的照片 - 修复版
// 上传选择的照片 - 安全版本
async function uploadSelectedPhotos() {
    try {
        console.log('🚀 开始上传照片...');

        // 1. 检查文件输入元素是否存在
        const input = document.getElementById('uploadPhotos');
        if (!input) {
            console.error('❌ 找不到文件输入元素，可能模态框未打开');

            // 尝试自动打开模态框
            if (!currentUploadCatId && currentViewingCatId) {
                currentUploadCatId = currentViewingCatId;
            }

            if (currentUploadCatId) {
                showWarning('请先打开上传照片窗口');
                openUploadPhotoModal();
                return;
            } else {
                showError('请先选择猫咪并打开上传照片窗口');
                return;
            }
        }

        // 2. 检查是否选择了文件
        if (!input.files || input.files.length === 0) {
            showWarning('请先选择照片');
            console.log('❌ 没有选择文件');

            // 手动触发文件选择
            input.click();
            return;
        }
        console.log(`✅ 已选择 ${input.files.length} 个文件:`,
            Array.from(input.files).map(f => `${f.name} (${f.size} bytes)`));

        if (!currentUploadCatId) {
            console.log('❌ 没有设置猫咪ID，尝试使用当前查看的猫咪:', currentViewingCatId);
            currentUploadCatId = currentViewingCatId;
        }

        if (!currentUploadCatId) {
            showError('无法确定当前猫咪ID');
            console.log('❌ 无法确定猫咪ID');
            return;
        }

        console.log(`🐱 上传猫咪ID: ${currentUploadCatId}`);

        const description = document.getElementById('photoDescription')?.value || '';
        console.log(`📝 描述: ${description || '无'}`);

        // 显示加载状态
        const uploadBtn = document.getElementById('uploadPhotoBtn');
        const originalHtml = uploadBtn.innerHTML;
        uploadBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 上传中...';
        uploadBtn.disabled = true;

        // 获取token
        const token = localStorage.getItem('token');
        console.log('🔑 Token存在:', !!token);
        if (!token) {
            showError('请先登录');
            uploadBtn.innerHTML = originalHtml;
            uploadBtn.disabled = false;
            return;
        }

        // 创建 FormData
        const formData = new FormData();
        formData.append('cat_id', currentUploadCatId);
        formData.append('description', description);

        // 添加所有文件
        Array.from(input.files).forEach(file => {
            formData.append('photos', file);
        });

        console.log('📤 发送上传请求到 /api/cats/upload-photo');

        // 发送请求
        const response = await fetch('/api/cats/upload-photo', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: formData
        });

        console.log('📥 响应状态:', response.status);

        // 获取响应文本
        const responseText = await response.text();
        console.log('📄 响应文本:', responseText.substring(0, 500));

        let result;
        try {
            result = JSON.parse(responseText);
            console.log('✅ JSON解析成功:', result);
        } catch (e) {
            console.error('❌ JSON解析失败:', e);
            console.log('原始响应:', responseText);
            throw new Error('服务器响应格式错误: ' + responseText.substring(0, 100));
        }

        if (response.ok && result.code === 200) {
            console.log('✅ 上传成功:', result);
            showSuccess(`成功上传 ${input.files.length} 张照片！`);

            // 关闭模态框
            closeModal('uploadPhotoModal');

            // 重新加载猫咪详情
            if (currentViewingCatId) {
                console.log('🔄 重新加载猫咪详情...');
                await loadCatDetailData(currentViewingCatId);
            }

        } else {
            throw new Error(result.message || '上传失败');
        }

    } catch (error) {
        console.error('❌ 上传失败:', error);
        console.error('错误堆栈:', error.stack);
        showError('上传照片失败: ' + error.message);
    } finally {
        // 恢复上传按钮
        const uploadBtn = document.getElementById('uploadPhotoBtn');
        if (uploadBtn) {
            uploadBtn.innerHTML = '<i class="fas fa-upload"></i> 上传照片';
            uploadBtn.disabled = false;
        }
    }
}
// 删除猫咪照片（更新版本）
async function deleteCatPhoto(photoUrl, catId, photoIndex = null) {
    try {
        if (!confirm('确定要删除这张照片吗？')) {
            return;
        }

        console.log('🗑️ 删除照片:', { catId, photoUrl, photoIndex });

        const data = {};
        if (photoIndex !== null) {
            data.photo_index = photoIndex;
        } else {
            data.photo_url = photoUrl;
        }

        const response = await authFetch(`/api/cats/${catId}/delete-photo`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || '删除失败');
        }

        const result = await response.json();
        console.log('✅ 删除成功:', result);

        // 显示成功消息
        showSuccess('照片删除成功！');

        // 重新加载猫咪详情
        if (currentViewingCatId === catId) {
            await loadCatDetailData(catId);
        }

        return result;

    } catch (error) {
        console.error('❌ 删除失败:', error);
        showError('删除照片失败: ' + error.message);
        throw error;
    }
}

// 图片加载失败处理
function handlePhotoError(img) {
    console.warn('图片加载失败:', img.src);
    img.onerror = null; // 防止循环
    img.src = '/assets/images/cat-placeholder.png'; // 备用图片路径

    // 如果备用图片也加载失败
    img.onerror = function () {
        this.style.display = 'none';
        this.parentElement.innerHTML = '<div class="photo-error">图片无法加载</div>';
    };
}


// 创建上传照片模态框（如果不存在）
function createUploadPhotoModal() {
    const modalContainer = document.getElementById('modalContainer');
    if (!modalContainer) {
        console.error('modalContainer not found');
        return;
    }

    const modalHtml = `
        <div class="modal" id="uploadPhotoModal">
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h3 class="modal-title">上传猫咪照片</h3>
                    <button class="modal-close" onclick="closeModal('uploadPhotoModal')">×</button>
                </div>
                <div class="modal-body">
                    <form id="uploadPhotoForm">
                        <input type="hidden" id="uploadCatId" value="${currentUploadingCatId || ''}">
                        
                        <div class="form-group">
                            <label>选择照片（可多选）</label>
                            <div class="file-upload-area" id="photoDropArea" onclick="document.getElementById('photoFiles').click()">
                                <div class="upload-placeholder">
                                    <i class="fas fa-cloud-upload-alt" style="font-size: 48px; color: #6c757d;"></i>
                                    <p style="margin: 10px 0;">点击选择照片</p>
                                    <p class="text-muted" style="font-size: 12px;">支持 JPG, PNG, GIF 格式，单张不超过 5MB</p>
                                </div>
                                <div class="selected-files" id="selectedFiles" style="display: none;">
                                    <h5>已选文件：</h5>
                                    <div id="fileList"></div>
                                </div>
                            </div>
                            <input type="file" id="photoFiles" name="photos" multiple 
                                   accept="image/*" style="display: none;"
                                   onchange="handleFileSelect(event)">
                        </div>
                        
                        <div class="form-group">
                            <label>照片描述（可选）</label>
                            <textarea id="photoDescription" class="form-control" rows="3" 
                                      placeholder="添加照片描述..."></textarea>
                        </div>
                        
                        <div class="progress-container" id="uploadProgressContainer" style="display: none;">
                            <div class="progress">
                                <div id="uploadProgressBar" class="progress-bar" role="progressbar" 
                                     style="width: 0%;">0%</div>
                            </div>
                            <div id="uploadStatus" class="text-center mt-2"></div>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" onclick="closeModal('uploadPhotoModal')">
                        取消
                    </button>
                    <button type="button" class="btn btn-primary" onclick="uploadCatPhotos()" id="uploadBtn">
                        <i class="fas fa-upload"></i> 开始上传
                    </button>
                </div>
            </div>
        </div>
    `;

    modalContainer.insertAdjacentHTML('beforeend', modalHtml);
}

// 处理文件选择
function handleFileSelect(event) {
    console.log('handleFileSelect called');
    const files = Array.from(event.target.files);

    if (files.length === 0) return;

    console.log('Selected files:', files);

    // 验证文件
    const validFiles = files.filter(file => {
        if (file.size > 5 * 1024 * 1024) { // 5MB限制
            showError(`文件 ${file.name} 超过5MB限制`);
            return false;
        }

        if (!file.type.startsWith('image/')) {
            showError(`文件 ${file.name} 不是图片格式`);
            return false;
        }

        return true;
    });

    selectedFiles = [...selectedFiles, ...validFiles];
    updateFileList();
}

// 更新文件列表显示
function updateFileList() {
    const fileList = document.getElementById('fileList');
    const selectedFilesDiv = document.getElementById('selectedFiles');

    if (!fileList || !selectedFilesDiv) {
        console.error('File list elements not found');
        return;
    }

    if (selectedFiles.length === 0) {
        selectedFilesDiv.style.display = 'none';
        return;
    }

    selectedFilesDiv.style.display = 'block';

    fileList.innerHTML = selectedFiles.map((file, index) => `
        <div class="file-item">
            <div class="file-info">
                <span class="file-icon">
                    <i class="fas fa-image"></i>
                </span>
                <span class="file-name" title="${file.name}">
                    ${file.name}
                </span>
                <span class="file-size">
                    (${formatFileSize(file.size)})
                </span>
            </div>
            <button type="button" class="remove-file" onclick="removeFile(${index})">
                <i class="fas fa-times"></i>
            </button>
        </div>
    `).join('');
}

// 移除文件
function removeFile(index) {
    selectedFiles.splice(index, 1);
    updateFileList();
}

// 格式化文件大小
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// 图片错误处理函数
function handlePhotoError(imgElement) {
    console.log('图片加载失败:', imgElement.src);
    imgElement.style.display = 'none';

    // 显示占位图
    const parent = imgElement.parentElement;
    if (parent.classList.contains('photo-item')) {
        parent.innerHTML = `
            <div style="width: 100%; height: 100%; background: #f8f9fa; display: flex; align-items: center; justify-content: center; border-radius: 8px;">
                <i class="fas fa-image" style="font-size: 24px; color: #ccc;"></i>
            </div>
        `;
    }
}

// 查看照片
// 查看照片大图
function viewPhoto(photoUrl, catName) {
    console.log('查看照片:', photoUrl);

    // 创建大图查看器
    const modalId = 'photoViewerModal';
    let modal = document.getElementById(modalId);

    if (!modal) {
        modal = document.createElement('div');
        modal.id = modalId;
        modal.className = 'modal';
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.9);
            z-index: 9999;
            display: flex;
            align-items: center;
            justify-content: center;
        `;

        modal.innerHTML = `
            <div style="position: relative; max-width: 90vw; max-height: 90vh;">
                <button onclick="closeModal('${modalId}')" style="
                    position: absolute;
                    top: -40px;
                    right: 0;
                    background: transparent;
                    border: none;
                    color: white;
                    font-size: 24px;
                    cursor: pointer;
                    z-index: 10000;
                ">×</button>
                
                <img id="largePhotoView" src="" 
                     alt="大图预览" 
                     style="
                        max-width: 100%;
                        max-height: 80vh;
                        object-fit: contain;
                        border-radius: 8px;
                     ">
                
                <div style="
                    position: absolute;
                    bottom: -40px;
                    left: 0;
                    right: 0;
                    text-align: center;
                    color: white;
                    font-size: 14px;
                ">
                    <a href="#" id="downloadLargePhoto" 
                       style="
                            color: white;
                            text-decoration: none;
                            background: rgba(0,123,255,0.8);
                            padding: 8px 16px;
                            border-radius: 4px;
                            margin-top: 10px;
                            display: inline-block;
                       "
                       download>
                        <i class="fas fa-download"></i> 下载
                    </a>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
    }

    // 设置图片和下载链接
    const img = document.getElementById('largePhotoView');
    const downloadLink = document.getElementById('downloadLargePhoto');

    img.src = photoUrl;
    downloadLink.href = photoUrl;
    downloadLink.download = `${catName || '猫咪'}_${Date.now()}.jpg`;

    // 显示模态框
    modal.style.display = 'flex';

    // 点击背景关闭
    modal.onclick = function (e) {
        if (e.target === modal) {
            closeModal(modalId);
        }
    };
}


// 进度更新函数（替换原来的updateProgress）
function updateProgress(progressBar, uploadStatus, completed, total) {
    const progress = Math.round((completed / total) * 100);

    if (progressBar) {
        progressBar.style.width = `${progress}%`;
        progressBar.textContent = `${progress}%`;

        // 进度条样式变化
        if (progress >= 100) {
            progressBar.className = 'progress-bar bg-success';
        } else if (progress >= 75) {
            progressBar.className = 'progress-bar bg-info';
        } else if (progress >= 50) {
            progressBar.className = 'progress-bar';
        }
    }

    if (uploadStatus) {
        const statusElement = uploadStatus.querySelector('span') || uploadStatus;
        statusElement.innerHTML = `已上传 ${completed}/${total} (${progress}%)`;
    }
}


// 删除猫咪照片
async function deleteCatPhoto(photoUrl, catId, photoIndex) {
    if (!confirm('确定要删除这张照片吗？')) {
        return;
    }

    try {
        const response = await authFetch(`/api/cats/${catId}/delete-photo`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                photo_url: photoUrl,
                photo_index: photoIndex
            })
        });

        if (!response.ok) {
            throw new Error('删除失败');
        }

        showSuccess('照片删除成功');

        // 重新加载猫咪详情
        await loadCatDetailData(catId);

    } catch (error) {
        console.error('删除照片失败:', error);
        showError('删除照片失败: ' + error.message);
    }
}

// 上传猫咪照片
async function uploadCatPhotos() {
    console.log('🖼️ 开始上传猫咪照片');

    try {
        // 1. 参数验证和准备
        if (selectedFiles.length === 0) {
            showError('请先选择要上传的照片');
            return;
        }

        const catId = currentUploadingCatId || document.getElementById('uploadCatId')?.value;
        if (!catId) {
            showError('无法获取猫咪ID');
            return;
        }

        const description = document.getElementById('photoDescription')?.value || '';

        // 2. 验证文件类型和大小
        const validFiles = selectedFiles.filter(file => {
            const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
            if (!validTypes.includes(file.type)) {
                console.warn(`❌ 文件 ${file.name} 类型不支持: ${file.type}`);
                return false;
            }

            const maxSize = 5 * 1024 * 1024; // 5MB
            if (file.size > maxSize) {
                console.warn(`❌ 文件 ${file.name} 超过大小限制: ${formatFileSize(file.size)}`);
                return false;
            }

            return true;
        });

        if (validFiles.length === 0) {
            showError('请选择有效的图片文件（JPG、PNG、GIF、WEBP，不超过5MB）');
            return;
        }

        // 3. 初始化UI
        const progressContainer = document.getElementById('uploadProgressContainer');
        const progressBar = document.getElementById('uploadProgressBar');
        const uploadStatus = document.getElementById('uploadStatus');
        const uploadBtn = document.getElementById('uploadBtn');

        if (progressContainer) progressContainer.style.display = 'block';
        if (progressBar) {
            progressBar.style.width = '0%';
            progressBar.textContent = '0%';
            progressBar.className = 'progress-bar progress-bar-striped progress-bar-animated';
        }
        if (uploadStatus) {
            uploadStatus.innerHTML = `
                <span style="color: #666;">
                    <i class="fas fa-check-circle"></i> 验证通过: ${validFiles.length}个文件
                    ${validFiles.length < selectedFiles.length ?
                    `<br><small style="color: #ffc107;">${selectedFiles.length - validFiles.length}个文件不符合要求</small>` : ''}
                </span>
            `;
        }
        if (uploadBtn) {
            uploadBtn.disabled = true;
            uploadBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 上传中...';
        }

        // 4. 逐个上传文件
        const results = [];
        const totalFiles = validFiles.length;

        for (let i = 0; i < totalFiles; i++) {
            const file = validFiles[i];
            try {
                const result = await uploadSingleFile(file, catId, description);
                results.push({ ...result, success: true });

                // 更新进度 - 使用新定义的updateProgress函数
                updateProgress(progressBar, uploadStatus, i + 1, totalFiles);

            } catch (error) {
                console.error(`❌ 文件 ${file.name} 上传失败:`, error);
                results.push({
                    file: file.name,
                    success: false,
                    error: error.message,
                    retry: true
                });

                // 更新进度（失败也计入进度）
                updateProgress(progressBar, uploadStatus, i + 1, totalFiles);
            }
        }

        // 5. 处理上传结果
        const successfulUploads = results.filter(r => r.success).length;
        const failedUploads = results.filter(r => !r.success).length;

        console.log(`📊 上传结果: ${successfulUploads}成功, ${failedUploads}失败`, results);

        // 6. 更新最终状态
        if (progressBar) {
            if (failedUploads === 0) {
                progressBar.className = 'progress-bar bg-success';
            } else if (successfulUploads > 0) {
                progressBar.className = 'progress-bar bg-warning';
            } else {
                progressBar.className = 'progress-bar bg-danger';
            }
        }

        if (uploadStatus) {
            if (failedUploads === 0) {
                uploadStatus.innerHTML = `
                    <span style="color: #28a745;">
                        <i class="fas fa-check-circle"></i> 
                        所有文件上传成功！
                        <br><small style="color: #666;">正在刷新猫咪信息...</small>
                    </span>
                `;

                // 成功时刷新猫咪数据
                setTimeout(() => {
                    if (typeof loadCatDetailData === 'function') {
                        loadCatDetailData(catId);
                    }
                    // 等待数据刷新后再关闭模态框
                    setTimeout(() => {
                        closeModal('uploadPhotoModal');
                    }, 1000);
                }, 500);

            } else if (successfulUploads > 0) {
                // 显示详细的失败信息
                const failedFiles = results.filter(r => !r.success).slice(0, 3).map(r => r.file).join(', ');
                uploadStatus.innerHTML = `
                    <span style="color: #ffc107;">
                        <i class="fas fa-exclamation-triangle"></i> 
                        部分成功：${successfulUploads}/${totalFiles}个文件
                    </span>
                    ${failedFiles ? `<br><small style="color: #dc3545;">失败文件：${failedFiles}${results.filter(r => !r.success).length > 3 ? '等' : ''}</small>` : ''}
                    <br><small style="color: #666;">您可以重试失败的文件</small>
                `;
            } else {
                uploadStatus.innerHTML = `
                    <span style="color: #dc3545;">
                        <i class="fas fa-times-circle"></i> 
                        所有文件上传失败
                    </span>
                    <br><small style="color: #666;">请检查网络连接或联系管理员</small>
                `;
            }
        }

        // 7. 显示用户通知
        if (failedUploads === 0) {
            showSuccess(`${successfulUploads}张照片上传成功！`);
        } else if (successfulUploads > 0) {
            showWarning(`${successfulUploads}张照片成功，${failedUploads}张照片失败`);
        } else {
            showError('所有照片上传失败，请检查网络连接后重试');
        }

    } catch (error) {
        console.error('❌ 上传过程中出现严重错误:', error);
        showError('上传失败: ' + (error.message || '请检查网络连接'));

        const uploadStatus = document.getElementById('uploadStatus');
        if (uploadStatus) {
            uploadStatus.innerHTML = `
                <span style="color: #dc3545;">
                    <i class="fas fa-times-circle"></i> 
                    上传失败: ${error.message || '未知错误'}
                </span>
            `;
        }
    } finally {
        // 8. 重置按钮状态
        const uploadBtn = document.getElementById('uploadBtn');
        if (uploadBtn) {
            uploadBtn.disabled = false;
            uploadBtn.innerHTML = '<i class="fas fa-upload"></i> 重新上传';
        }
    }
}

// 新增：批量上传文件（支持单文件和批量API）
async function uploadFilesBatch(files, catId, description, progressBar, uploadStatus) {
    const results = [];
    const totalFiles = files.length;

    // 检查是否支持批量上传API
    const useBatchAPI = await checkBatchUploadSupport();

    if (useBatchAPI) {
        // 使用批量上传API
        console.log('🔄 使用批量上传API');
        return await uploadFilesBatchAPI(files, catId, description, progressBar, uploadStatus);
    } else {
        // 逐个上传文件（兼容旧API）
        console.log('🔄 使用逐个上传API');
        for (let i = 0; i < totalFiles; i++) {
            const file = files[i];
            try {
                const result = await uploadSingleFile(file, catId, description);
                results.push({ ...result, success: true });

                // 更新进度
                updateProgress(progressBar, uploadStatus, i + 1, totalFiles);

            } catch (error) {
                console.error(`❌ 文件 ${file.name} 上传失败:`, error);
                results.push({
                    file: file.name,
                    success: false,
                    error: error.message,
                    retry: true
                });

                // 更新进度（失败也计入进度）
                updateProgress(progressBar, uploadStatus, i + 1, totalFiles);
            }
        }
    }

    return results;
}

// 新增：检查是否支持批量上传
async function checkBatchUploadSupport() {
    try {
        // 可以尝试调用一个测试端点或检查API文档
        // 这里假设我们默认不支持批量上传
        return false;
    } catch (error) {
        console.warn('检查批量上传支持失败:', error);
        return false;
    }
}

// 修复：上传单个文件（完全重写）
async function uploadSingleFile(file, catId, description) {
    console.log(`📤 上传文件: ${file.name} (${formatFileSize(file.size)})`);

    const formData = new FormData();
    formData.append('cat_id', catId);
    formData.append('photo', file);
    if (description) {
        formData.append('description', description);
    }

    try {
        // 使用现有的 authFetch 函数
        const response = await authFetch('/api/cats/upload-photo', {
            method: 'POST',
            body: formData
        });

        console.log(`📥 API响应状态:`, response.status);

        if (!response.ok) {
            let errorMessage = `上传失败: ${response.status}`;
            try {
                const errorData = await response.json();
                errorMessage = errorData.message || errorData.error || errorMessage;
            } catch (e) {
                // 如果响应不是JSON，尝试获取文本
                try {
                    const text = await response.text();
                    if (text) errorMessage = text.substring(0, 100);
                } catch (e2) {
                    // 忽略
                }
            }
            throw new Error(errorMessage);
        }

        // 解析响应数据
        const responseText = await response.text();
        let data;
        try {
            data = JSON.parse(responseText);
        } catch (e) {
            throw new Error('服务器返回了无效的JSON数据');
        }

        if (data.code !== 200 && data.code !== 201) {
            throw new Error(data.message || data.error || '上传失败');
        }

        console.log(`✅ 文件上传成功:`, data.data || data);
        return {
            file: file.name,
            success: true,
            data: data.data || data,
            photoUrl: data.data?.url || data.data?.photo_url || data.url
        };

    } catch (error) {
        console.error(`❌ 上传失败:`, error);

        // 根据错误类型提供更友好的提示
        let userMessage = error.message;
        if (error.message.includes('Network Error') || error.message.includes('Failed to fetch')) {
            userMessage = '网络连接失败';
        } else if (error.message.includes('timeout') || error.message.includes('abort')) {
            userMessage = '请求超时';
        } else if (error.message.includes('413')) {
            userMessage = '文件太大';
        } else if (error.message.includes('415')) {
            userMessage = '不支持的图片格式';
        } else if (error.message.includes('500') || error.message.includes('502') || error.message.includes('503')) {
            userMessage = '服务器暂时不可用';
        }

        throw new Error(userMessage);
    }
}




// 辅助函数：更新进度条
function updateProgressBar(progressBar, uploadStatus, completed, total) {
    const progress = Math.round((completed / total) * 100);

    if (progressBar) {
        progressBar.style.width = `${progress}%`;
        progressBar.textContent = `${progress}%`;

        // 根据进度改变样式
        if (progress >= 100) {
            progressBar.className = 'progress-bar bg-success';
        } else if (progress >= 75) {
            progressBar.className = 'progress-bar bg-info';
        }
    }

    if (uploadStatus) {
        uploadStatus.textContent = `已上传 ${completed}/${total} (${progress}%)`;
    }
}

// 辅助函数：更新最终状态
function updateFinalStatus(successful, failed, total, progressBar, uploadStatus, catId) {
    if (progressBar) {
        if (failed === 0) {
            progressBar.className = 'progress-bar bg-success';
        } else if (successful > 0) {
            progressBar.className = 'progress-bar bg-warning';
        } else {
            progressBar.className = 'progress-bar bg-danger';
        }
    }

    if (uploadStatus) {
        if (failed === 0) {
            uploadStatus.innerHTML = `<span style="color: #28a745;"><i class="fas fa-check-circle"></i> 所有文件上传成功！</span>`;

            // 重新加载猫咪详情（仅在完全成功时）
            setTimeout(() => {
                if (typeof loadCatDetailData === 'function') {
                    loadCatDetailData(catId);
                }
                closeModal('uploadPhotoModal');
            }, 1500);

        } else if (successful > 0) {
            uploadStatus.innerHTML = `
                <span style="color: #ffc107;">
                    <i class="fas fa-exclamation-triangle"></i> 
                    部分成功：${successful}/${total}个文件
                </span>
                <br>
                <small style="color: #dc3545;">失败：${failed}个文件</small>
            `;

            // 部分成功时不关闭模态框，让用户可以重试
            if (uploadBtn) {
                uploadBtn.disabled = false;
                uploadBtn.innerHTML = '<i class="fas fa-redo"></i> 重试失败文件';
                uploadBtn.onclick = () => retryFailedUploads(catId, description);
            }

        } else {
            uploadStatus.innerHTML = `
                <span style="color: #dc3545;">
                    <i class="fas fa-times-circle"></i> 
                    全部上传失败
                </span>
            `;
        }
    }
}

// 辅助函数：显示上传结果通知
function showUploadResult(successful, failed, total) {
    if (failed === 0) {
        showSuccess(`${successful}张照片上传成功！`);
    } else if (successful > 0) {
        showWarning(`${successful}张照片成功，${failed}张照片失败`);
    } else {
        showError('所有照片上传失败，请检查网络连接或文件格式');
    }
}

// 辅助函数：处理上传错误
function handleUploadError(error, uploadStatus, progressBar) {
    showError('上传失败: ' + (error.message || '网络错误'));

    if (uploadStatus) {
        uploadStatus.innerHTML = `
            <span style="color: #dc3545;">
                <i class="fas fa-times-circle"></i> 
                上传失败: ${error.message || '网络错误'}
            </span>
        `;
    }

    if (progressBar) {
        progressBar.className = 'progress-bar bg-danger';
    }
}

// 辅助函数：重置上传按钮
function resetUploadButton(uploadBtn) {
    if (uploadBtn) {
        uploadBtn.disabled = false;
        uploadBtn.innerHTML = '<i class="fas fa-upload"></i> 重新上传';
        // 恢复原始点击事件
        uploadBtn.onclick = uploadCatPhotos;
    }
}

// 辅助函数：重试失败的文件（新增）
async function retryFailedUploads(catId, description) {
    // 这里可以记录失败的文件，然后重新上传
    console.log('🔄 重试失败的文件上传');
    // 实现逻辑：筛选出失败的文件，重新调用uploadCatPhotos
}

// 辅助函数：延迟函数
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}



// 添加这些辅助函数到你的 leader.js 文件开头
function showLoading(elementId, message = '加载中...') {
    const element = document.getElementById(elementId);
    if (element) {
        element.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 40px 20px;">
                    <div class="loading-spinner" style="
                        width: 40px;
                        height: 40px;
                        border: 3px solid #f3f3f3;
                        border-top: 3px solid #3498db;
                        border-radius: 50%;
                        animation: spin 1s linear infinite;
                        margin: 0 auto 20px;
                    "></div>
                    <p style="color: #666; margin: 0;">${message}</p>
                </td>
            </tr>
        `;
    }
}

function showError(elementId, message) {
    const element = document.getElementById(elementId);
    if (element) {
        element.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 40px 20px; color: #666;">
                    <div style="font-size: 48px; margin-bottom: 20px; opacity: 0.3;">😿</div>
                    <h4 style="margin-bottom: 10px; color: #dc3545;">加载失败</h4>
                    <p>${message}</p>
                    <button onclick="loadMemberTasks()" style="
                        margin-top: 15px;
                        padding: 8px 16px;
                        background: #007bff;
                        color: white;
                        border: none;
                        border-radius: 4px;
                        cursor: pointer;
                    ">重试</button>
                </td>
            </tr>
        `;
    }
}

// 添加CSS动画
const loadingStyles = `
@keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
}
`;

// 将样式添加到页面
if (!document.querySelector('#loading-styles')) {
    const styleElement = document.createElement('style');
    styleElement.id = 'loading-styles';
    styleElement.textContent = loadingStyles;
    document.head.appendChild(styleElement);
}


// 页面初始化
document.addEventListener('DOMContentLoaded', async function () {
    console.log('队长工作台初始化开始...');

    try {
        // 检查登录状态和角色
        if (!await initAuth()) {
            console.error('认证失败，重定向到登录页');
            window.location.href = '/login.html';
            return;
        }

        console.log('认证成功，当前用户:', currentUser);

        // 验证角色 - 只有队长和管理员可以访问
        const allowedRoles = ['team_leader', 'admin'];
        if (!currentUser || !allowedRoles.includes(currentUser.role)) {
            alert('您没有队长权限');
            logout();
            return;
        }

        currentLeader = currentUser;

        // 更新用户信息
        updateLeaderInfo();

        // 初始化菜单点击事件
        initMenuEvents();

        // 绑定表单事件
        bindFormEvents();

        // 默认显示工作台
        showSection('dashboard');

        // 加载工作台数据
        await loadDashboardData();

        console.log('队长工作台初始化完成');

    } catch (error) {
        console.error('页面初始化失败:', error);
        alert('页面初始化失败: ' + error.message);
    }
});

// 更新队长信息
function updateLeaderInfo() {
    if (currentLeader) {
        safeSetText('userName', currentLeader.real_name || currentLeader.username);
        safeSetText('userRole', getRoleName(currentLeader.role));

        // 设置头像
        const avatar = getElement('userAvatar');
        if (avatar && currentLeader.real_name) {
            avatar.textContent = currentLeader.real_name.charAt(0).toUpperCase();
        }
    }
}

// 初始化菜单事件（简化版，参考队员界面）
function initMenuEvents() {
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', function () {
            const section = this.dataset.section;
            showSection(section);

            // 更新菜单状态
            document.querySelectorAll('.menu-item').forEach(i => {
                i.classList.remove('active');
            });
            this.classList.add('active');
        });
    });
}

// 绑定表单事件（与队员界面保持一致）
function bindFormEvents() {
    // 添加队员表单
    const addMemberForm = getElement('addMemberForm');
    if (addMemberForm) {
        addMemberForm.addEventListener('submit', function (e) {
            e.preventDefault();
            addNewMember();
        });
    }

    // 编辑队员表单
    const editMemberForm = getElement('editMemberForm');
    if (editMemberForm) {
        editMemberForm.addEventListener('submit', function (e) {
            e.preventDefault();
            updateMember();
        });
    }

    const assignTaskForm = document.getElementById('assignTaskForm');
    if (assignTaskForm) {
        assignTaskForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            console.log('📝 分配任务表单提交');
            await createTask();
        });
        console.log('✅ 分配任务表单已绑定');
    }


    // 添加一个格式化时间的函数
    function formatDateForMySQL(date) {
        if (!date) return null;

        const d = new Date(date);

        // 格式化为 MySQL 接受的格式: YYYY-MM-DD HH:MM:SS
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const hours = String(d.getHours()).padStart(2, '0');
        const minutes = String(d.getMinutes()).padStart(2, '0');
        const seconds = String(d.getSeconds()).padStart(2, '0');

        return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
    }


    // 更新救助状态表单
    const updateRescueStatusForm = document.getElementById('updateRescueStatusForm');
    if (updateRescueStatusForm) {
        updateRescueStatusForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            await updateRescueStatus();
        });
    }

    // 新增猫咪表单
    const addCatForm = getElement('addCatForm');
    if (addCatForm) {
        addCatForm.addEventListener('submit', function (e) {
            e.preventDefault();
            addNewCat();
        });
    }

    // 编辑猫咪表单
    const editCatForm = getElement('editCatForm');
    if (editCatForm) {
        editCatForm.addEventListener('submit', function (e) {
            e.preventDefault();
            updateCatInfo();
        });
    }

    // 审核领养表单
    const reviewAdoptionForm = getElement('reviewAdoptionForm');
    if (reviewAdoptionForm) {
        reviewAdoptionForm.addEventListener('submit', function (e) {
            e.preventDefault();
            submitAdoptionReview();
        });
    }

    // 发布通知表单
    const addNotificationForm = getElement('addNotificationForm');
    if (addNotificationForm) {
        addNotificationForm.addEventListener('submit', function (e) {
            e.preventDefault();
            addNewNotification();
        });
    }

    // 编辑通知表单
    const editNotificationForm = getElement('editNotificationForm');
    if (editNotificationForm) {
        editNotificationForm.addEventListener('submit', function (e) {
            e.preventDefault();
            updateNotification();
        });
    }
}

// 显示页面（简化版，参考队员界面）
function showSection(sectionId) {
    console.log('显示页面:', sectionId);

    // 隐藏所有页面
    document.querySelectorAll('.section').forEach(section => {
        section.classList.remove('active');
        section.style.display = 'none';
    });

    // 显示目标页面
    const targetSection = getElement(sectionId + 'Section');
    if (targetSection) {
        targetSection.classList.add('active');
        targetSection.style.display = 'block';

        // 更新标题
        updateContentTitle(sectionId);

        // 加载对应数据
        loadSectionData(sectionId);
    }
}

// 更新内容标题
function updateContentTitle(sectionId) {
    const titles = {
        'dashboard': { title: '工作台', subtitle: '欢迎回来，队长' },
        'all-users': { title: '用户列表', subtitle: '查看所有系统用户' },
        'members': { title: '队员管理', subtitle: '管理爱猫小队队员信息' },
        'member-tasks': { title: '任务分配', subtitle: '分配和管理队员任务' },
        'cats': { title: '猫咪信息管理', subtitle: '查看和管理猫咪信息' },
        'rescue-tasks': { title: '救助任务管理', subtitle: '管理和分配救助任务' },
        'adoption-review': { title: '领养申请审核', subtitle: '审核用户的领养申请' },
        'adoption-feedback': { title: '领养跟踪', subtitle: '跟踪已领养猫咪的生活状况' },
        'abnormal-alerts': { title: '异常提醒', subtitle: '处理和响应系统异常提醒' },
        'notifications': { title: '系统通知管理', subtitle: '发布和管理系统通知' },
        'system-logs': { title: '系统操作日志', subtitle: '查看系统操作记录' }
    };

    const titleData = titles[sectionId] || { title: '页面', subtitle: '' };
    safeSetText('contentTitle', titleData.title);
    safeSetText('contentSubtitle', titleData.subtitle);
}


// 加载工作台数据（优化版，参考队员界面）
// 修改 loadDashboardData 函数
async function loadDashboardData() {
    const overdueCount = await updateOverdueFeedbackCount();
    console.log('开始加载工作台数据');
    try {
        // 直接使用单独的API调用，移除不存在的统一API
        await loadDashboardStats();
        await loadRecentRescueTasks();

    } catch (error) {
        console.error('加载工作台数据失败:', error);
        // 设置默认值
        safeSetText('pendingRescueCount', '0');
        safeSetText('pendingAdoptionCount', '0');
        safeSetText('activeMembers', '0');
        safeSetText('pendingAlertsCount', '0');
    }
}

// 加载统计信息（保持不变）
async function loadDashboardStats() {
    try {
        // 获取待处理救助任务数量
        const rescueRes = await authFetch('/api/rescue-applications?status=pending');
        if (rescueRes.ok) {
            const data = await rescueRes.json();
            const pendingCount = data.code === 200 ? (data.data?.list?.length || data.data?.length || 0) : 0;
            safeSetText('pendingRescueCount', pendingCount);
            updateBadge('pendingRescueBadge', pendingCount);
        }

        // 获取待审核领养申请数量
        const adoptionRes = await authFetch('/api/adoption-applications?status=pending');
        if (adoptionRes.ok) {
            const data = await adoptionRes.json();
            const pendingCount = data.code === 200 ? (data.data?.list?.length || data.data?.length || 0) : 0;
            safeSetText('pendingAdoptionCount', pendingCount);
            updateBadge('pendingAdoptionBadge', pendingCount);
        }

        // 获取活跃队员数量
        const membersRes = await authFetch('/api/users?role=team_member,team_leader&status=active');
        if (membersRes.ok) {
            const data = await membersRes.json();
            const activeCount = data.code === 200 ? (data.data?.list?.length || data.data?.length || 0) : 0;
            safeSetText('activeMembers', activeCount);
        }

        // 获取待处理通知数量
        const alertsRes = await authFetch('/api/notifications?is_active=true');
        if (alertsRes.ok) {
            const data = await alertsRes.json();
            const activeCount = data.code === 200 ? (data.data?.list?.length || data.data?.length || 0) : 0;
            safeSetText('pendingAlertsCount', activeCount);
            updateBadge('abnormalBadge', activeCount);
        }

    } catch (error) {
        console.error('加载统计数据失败:', error);
    }
}

// 加载最新救助任务（保持不变）
async function loadRecentRescueTasks() {
    try {
        const response = await authFetch('/api/rescue-applications?limit=5');

        if (!response.ok) {
            return;
        }

        const data = await response.json();
        const tasks = data.code === 200 ? (data.data?.list || data.data || []) : [];

        const tableBody = getElement('recentRescueTableBody');
        if (!tableBody) return;

        tableBody.innerHTML = '';

        if (!tasks || tasks.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align: center; padding: 20px; color: #666;">
                        暂无救助申请
                    </td>
                </tr>
            `;
            return;
        }

        tasks.forEach(task => {
            const urgencyText = {
                'high': '<span class="badge badge-danger">紧急</span>',
                'medium': '<span class="badge badge-warning">普通</span>',
                'low': '<span class="badge badge-secondary">较低</span>'
            }[task.urgency_level] || '未知';

            const statusText = {
                'pending': '待处理',
                'processing': '处理中',
                'assigned': '已分配',
                'completed': '已完成',
                'rejected': '已拒绝'
            }[task.status] || task.status || '未知';

            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${task.id}</td>
                <td>${task.user_name || task.user?.real_name || task.user?.username || '匿名用户'}</td>
                <td>${(task.cat_name || task.cat_description || task.situation || '未描述').substring(0, 30)}...</td>
                <td>${task.location || '未知'}</td>
                <td>${urgencyText}</td>
                <td>
                    <span class="status-badge ${task.status === 'pending' ? 'status-pending' :
                    task.status === 'completed' ? 'status-active' :
                        'status-processing'}">
                        ${statusText}
                    </span>
                </td>
                <td>
                    <button class="btn btn-secondary btn-sm" onclick="viewRescueDetailModal(${task.id})">查看</button>
                    ${task.status === 'pending' ? `
                        <button class="btn btn-primary btn-sm" onclick="openAssignRescueModal(${task.id})">分配</button>
                    ` : ''}
                </td>
            `;
            tableBody.appendChild(row);
        });

    } catch (error) {
        console.error('加载救助任务失败:', error);
    }
}

// 加载最新领养申请（保持不变）
// 加载最新领养申请（单独获取手机号）
async function loadRecentAdoptions() {
    try {
        const response = await authFetch('/api/adoption-applications?limit=5');

        if (!response.ok) {
            return;
        }

        const data = await response.json();
        const adoptions = data.code === 200 ? (data.data?.list || data.data || []) : [];

        const tableBody = getElement('recentAdoptionTableBody');
        if (!tableBody) return;

        tableBody.innerHTML = '';

        if (!adoptions || adoptions.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align: center; padding: 20px; color: #666;">
                        暂无待审核领养申请
                    </td>
                </tr>
            `;
            return;
        }

        // 为每个申请加载用户手机号
        const adoptionPromises = adoptions.map(async (adoption) => {
            // 获取申请人ID
            const userId = adoption.user_id || adoption.user?.id;
            if (!userId) {
                return { ...adoption, userPhone: '未获取' };
            }

            try {
                // 单独请求用户信息获取手机号
                const userResponse = await authFetch(`/api/users/${userId}`);
                if (userResponse.ok) {
                    const userData = await userResponse.json();
                    const phone = userData.data?.phone || userData.phone || '未提供';
                    return { ...adoption, userPhone: phone };
                }
            } catch (error) {
                console.error(`获取用户 ${userId} 信息失败:`, error);
            }

            return { ...adoption, userPhone: '获取失败' };
        });

        // 等待所有用户信息加载完成
        const adoptionsWithPhone = await Promise.all(adoptionPromises);

        // 渲染表格
        adoptionsWithPhone.forEach(adoption => {
            const statusText = {
                'pending': '待审核',
                'reviewing': '审核中',
                'approved': '已通过',
                'rejected': '已拒绝'
            }[adoption.status] || adoption.status || '未知';

            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${adoption.id}</td>
                <td>${adoption.user_name || adoption.user?.real_name || adoption.user?.username || '未知用户'}</td>
                <td>
                    <span class="phone-number" style="font-family: monospace; white-space: nowrap;">
                        ${adoption.userPhone}
                        ${adoption.userPhone !== '未提供' && adoption.userPhone !== '未获取' && adoption.userPhone !== '获取失败' ?
                    `<button class="btn-copy-phone" onclick="copyPhoneNumber('${adoption.userPhone}')" 
                                    title="复制手机号" 
                                    style="margin-left: 8px; 
                                           background: #f0f0f0; 
                                           border: 1px solid #ddd; 
                                           border-radius: 3px; 
                                           padding: 2px 6px; 
                                           cursor: pointer; 
                                           font-size: 12px;">
                                复制
                            </button>` :
                    ''
                }
                    </span>
                </td>
                <td>${adoption.cat_name || adoption.cat?.name || '未知猫咪'}</td>
                <td>${new Date(adoption.created_at).toLocaleDateString()}</td>
                <td>
                    <span class="status-badge ${adoption.status === 'pending' ? 'status-pending' :
                    adoption.status === 'approved' ? 'status-active' :
                        'status-error'}">
                        ${statusText}
                    </span>
                </td>
                <td>
                    <button class="btn btn-secondary btn-sm" onclick="viewAdoptionDetail(${adoption.id})">查看</button>
                    ${adoption.status === 'pending' || adoption.status === 'reviewing' ? `
                        <button class="btn btn-primary btn-sm" onclick="reviewAdoption(${adoption.id})">审核</button>
                    ` : ''}
                </td>
            `;
            tableBody.appendChild(row);
        });

    } catch (error) {
        console.error('加载领养申请失败:', error);
    }
}

// 搜索领养反馈
function searchFeedbacks() {
    const searchTerm = getElement('feedbackSearch')?.value.toLowerCase() || '';

    if (!searchTerm) {
        renderFeedbacksTable(currentFeedbacks);
        return;
    }

    const filteredFeedbacks = currentFeedbacks.filter(feedback => {
        const catName = feedback.cat_name || '';
        const adopterName = feedback.adopter_name || '';
        const description = feedback.description || '';

        return catName.toLowerCase().includes(searchTerm) ||
            adopterName.toLowerCase().includes(searchTerm) ||
            description.toLowerCase().includes(searchTerm);
    });

    renderFeedbacksTable(filteredFeedbacks);
}

// 更新统计数据中的超期未交反馈数量
async function updateOverdueFeedbackCount() {
    try {
        const response = await authFetch('/api/adoption-feedbacks/overdue/count');
        if (response.ok) {
            const data = await response.json();
            if (data.code === 200) {
                const count = data.data?.count || 0;

                // 更新侧边栏徽章
                const badgeElement = getElement('overdueFeedbackBadge');
                if (badgeElement) {
                    badgeElement.textContent = count;
                    badgeElement.style.display = count > 0 ? 'inline-block' : 'none';
                }

                return count;
            }
        }
        return 0;
    } catch (error) {
        console.error('更新超期反馈数量失败:', error);
        return 0;
    }
}

// 更新最近救助任务表格
function updateRecentRescueTable(tasks) {
    const tableBody = getElement('recentRescueTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    if (!tasks || tasks.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 20px; color: #666;">
                    暂无最新救助任务
                </td>
            </tr>
        `;
        return;
    }

    tasks.forEach(task => {
        const urgencyText = {
            'high': '<span class="badge badge-danger">紧急</span>',
            'medium': '<span class="badge badge-warning">普通</span>',
            'low': '<span class="badge badge-secondary">较低</span>'
        }[task.urgency_level] || '未知';

        const statusText = {
            'pending': '待处理',
            'processing': '处理中',
            'assigned': '已分配',
            'completed': '已完成',
            'rejected': '已拒绝'
        }[task.status] || task.status || '未知';

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${task.id}</td>
            <td>${task.user_name || '匿名用户'}</td>
            <td>${task.cat_description?.substring(0, 30) || task.situation?.substring(0, 30) || '未描述'}...</td>
            <td>${task.location || '未知'}</td>
            <td>${urgencyText}</td>
            <td>
                <span class="status-badge ${task.status === 'pending' ? 'status-pending' :
                task.status === 'completed' ? 'status-active' :
                    'status-processing'}">
                    ${statusText}
                </span>
            </td>
            <td>
                <button class="btn btn-secondary btn-sm" onclick="viewRescueDetail(${task.id})">查看</button>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

// 更新最近领养申请表格
function updateRecentAdoptionTable(adoptions) {
    const tableBody = getElement('recentAdoptionTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    if (!adoptions || adoptions.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 20px; color: #666;">
                    暂无最新领养申请
                </td>
            </tr>
        `;
        return;
    }

    adoptions.forEach(adoption => {
        const statusText = {
            'pending': '待审核',
            'reviewing': '审核中',
            'approved': '已通过',
            'rejected': '已拒绝'
        }[adoption.status] || adoption.status || '未知';

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${adoption.id}</td>
            <td>${adoption.applicant_name || '未知用户'}</td>
            <td>${adoption.cat_name || '未知猫咪'}</td>
            <td>${new Date(adoption.created_at).toLocaleDateString()}</td>
            <td>
                <span class="status-badge ${adoption.status === 'pending' ? 'status-pending' :
                adoption.status === 'approved' ? 'status-active' :
                    'status-error'}">
                    ${statusText}
                </span>
            </td>
            <td>
                <button class="btn btn-secondary btn-sm" onclick="viewAdoptionDetail(${adoption.id})">查看</button>
            </td>
        `;
        tableBody.appendChild(row);
    });
}



// ============== 用户管理 ==============

// 创建 AdminApp 对象用于用户管理
window.AdminApp = {
    // 编辑用户
    editMember: function (userId) {
        console.log('编辑用户:', userId);
        // 这里先简单实现，后面会完善
        alert(`编辑用户 ID: ${userId}`);

        // 调用编辑用户的函数
        editUser(userId);
    },

    // 删除用户
    deleteMember: function (userId) {
        console.log('删除用户:', userId);
        // 这里先简单实现，后面会完善
        if (confirm('确定要删除这个用户吗？')) {
            deleteUser(userId);
        }
    }
};
async function loadAllUsers() {
    try {
        const response = await fetch('/api/users', {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        if (!response.ok) throw new Error('加载失败');

        const data = await response.json();
        const tableBody = document.getElementById('allUsersTableBody');
        if (!tableBody) return;

        tableBody.innerHTML = '';

        if (!data.data?.list?.length) {
            tableBody.innerHTML = `
                <tr><td colspan="10" class="text-center">暂无用户数据</td></tr>
            `;
            return;
        }

        // 获取当前登录用户信息
        const currentUserId = getCurrentUserId(); // 你需要实现这个函数获取当前用户ID
        const currentUserRole = getCurrentUserRole(); // 你需要实现这个函数获取当前用户角色

        data.data.list.forEach(user => {
            const statusText = {
                'active': '活跃',
                'inactive': '未激活',
                'banned': '已封禁'
            }[user.status] || '未知';

            const roleText = {
                'student': '学生',
                'team_member': '队员',
                'team_leader': '队长',
                'admin': '管理员'
            }[user.role] || '用户';

            // 检查是否可以操作
            const canEdit = currentUserRole === 'admin' || user.id === currentUserId;
            const canDelete = currentUserRole === 'admin' && user.id !== currentUserId;

            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${user.id}</td>
                <td>${user.username}</td>
                <td>${user.real_name || '未设置'}</td>
                <td>${user.phone || '未设置'}</td>
                <td>${user.email || '未设置'}</td>
                <td>${user.department || '未设置'}</td>
                <td>${roleText}</td>
                <td>
                    <span class="status-badge ${user.status === 'active' ? 'status-active' : 'status-pending'}">
                        ${statusText}
                    </span>
                </td>
                <td>${new Date(user.created_at).toLocaleDateString()}</td>
                <td>
                    ${canEdit ? `
                        <button class="btn btn-secondary btn-sm" onclick="AdminApp.editMember(${user.id})">编辑</button>
                    ` : ''}
                    ${canDelete ? `
                        <button class="btn btn-danger btn-sm" onclick="AdminApp.deleteMember(${user.id})">删除</button>
                    ` : ''}
                </td>
            `;
            tableBody.appendChild(row);
        });

    } catch (error) {
        console.error('加载用户数据失败:', error);
        alert('加载用户数据失败: ' + error.message);
    }
}

// 辅助函数：获取当前用户ID
function getCurrentUserId() {
    // 从localStorage或token中获取当前用户ID
    const userInfo = localStorage.getItem('userInfo');
    if (userInfo) {
        try {
            const user = JSON.parse(userInfo);
            return user.id;
        } catch (e) {
            console.error('解析用户信息失败:', e);
        }
    }
    return null;
}

// 辅助函数：获取当前用户角色
function getCurrentUserRole() {
    // 从localStorage或token中获取当前用户角色
    const userInfo = localStorage.getItem('userInfo');
    if (userInfo) {
        try {
            const user = JSON.parse(userInfo);
            return user.role;
        } catch (e) {
            console.error('解析用户信息失败:', e);
        }
    }
    return null;
}

// 编辑用户
async function editUser(userId) {
    try {
        console.log('获取用户信息:', userId);

        // 获取用户信息
        const response = await fetch(`/api/users/${userId}`, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        if (!response.ok) {
            throw new Error('获取用户信息失败');
        }

        const data = await response.json();
        const user = data.code === 200 ? data.data : data;

        if (!user) {
            alert('未找到用户信息');
            return;
        }

        // 创建编辑模态框
        showEditUserModal(user);

    } catch (error) {
        console.error('获取用户信息失败:', error);
        alert('获取用户信息失败: ' + error.message);
    }
}

// 显示编辑用户模态框
function showEditUserModal(user) {
    // 创建模态框HTML
    const modalHTML = `
        <div class="modal" id="editUserModal">
            <div class="modal-content" style="max-width: 500px;">
                <div class="modal-header">
                    <h3 class="modal-title">编辑用户 - ${user.username}</h3>
                    <button class="modal-close" onclick="closeModal('editUserModal')">×</button>
                </div>
                <div class="modal-body">
                    <form id="editUserForm" onsubmit="updateUser(event)">
                        <input type="hidden" id="editUserId" value="${user.id}">
                        
                        <div class="form-group">
                            <label for="editUsername">用户名</label>
                            <input type="text" id="editUsername" class="form-control" 
                                   value="${user.username}" readonly>
                        </div>
                        
                        <div class="form-group">
                            <label for="editRealName">真实姓名 *</label>
                            <input type="text" id="editRealName" class="form-control" 
                                   value="${user.real_name || ''}" required>
                        </div>
                        
                        <div class="form-group">
                            <label for="editRole">角色 *</label>
                            <select id="editRole" class="form-control" required>
                                <option value="student" ${user.role === 'student' ? 'selected' : ''}>学生</option>
                                <option value="team_member" ${user.role === 'team_member' ? 'selected' : ''}>队员</option>
                                <option value="team_leader" ${user.role === 'team_leader' ? 'selected' : ''}>队长</option>
                                <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>管理员</option>
                            </select>
                        </div>
                        
                        <div class="form-group">
                            <label for="editStatus">状态 *</label>
                            <select id="editStatus" class="form-control" required>
                                <option value="active" ${user.status === 'active' ? 'selected' : ''}>活跃</option>
                                <option value="inactive" ${user.status === 'inactive' ? 'selected' : ''}>未激活</option>
                                <option value="banned" ${user.status === 'banned' ? 'selected' : ''}>已封禁</option>
                            </select>
                        </div>
                        
                        <div class="row">
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label for="editPhone">电话</label>
                                    <input type="tel" id="editPhone" class="form-control" 
                                           value="${user.phone || ''}">
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label for="editEmail">邮箱</label>
                                    <input type="email" id="editEmail" class="form-control" 
                                           value="${user.email || ''}">
                                </div>
                            </div>
                        </div>
                        
                        <div class="row">
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label for="editDepartment">部门</label>
                                    <input type="text" id="editDepartment" class="form-control" 
                                           value="${user.department || ''}">
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label for="editStudentId">学号</label>
                                    <input type="text" id="editStudentId" class="form-control" 
                                           value="${user.student_id || ''}">
                                </div>
                            </div>
                        </div>
                        
                        <div class="form-group">
                            <label for="editPassword">重置密码（留空不修改）</label>
                            <input type="password" id="editPassword" class="form-control" 
                                   placeholder="输入新密码">
                            <small class="form-text text-muted">密码至少6位字符</small>
                        </div>
                        
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" 
                                    onclick="closeModal('editUserModal')">取消</button>
                            <button type="submit" class="btn btn-primary">保存更改</button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    `;

    // 移除现有的编辑模态框
    const existingModal = document.getElementById('editUserModal');
    if (existingModal) {
        existingModal.remove();
    }

    // 添加模态框到页面
    document.body.insertAdjacentHTML('beforeend', modalHTML);

    // 显示模态框
    openModal('editUserModal');
}

// 更新用户信息
async function updateUser(event) {
    event.preventDefault();

    try {
        const userId = document.getElementById('editUserId').value;
        const editData = {
            real_name: document.getElementById('editRealName').value,
            role: document.getElementById('editRole').value,
            status: document.getElementById('editStatus').value,
            phone: document.getElementById('editPhone').value || null,
            email: document.getElementById('editEmail').value || null,
            department: document.getElementById('editDepartment').value || null,
            student_id: document.getElementById('editStudentId').value || null
        };

        const newPassword = document.getElementById('editPassword').value;
        if (newPassword && newPassword.trim() !== '') {
            if (newPassword.length < 6) {
                alert('密码至少6位字符');
                return;
            }
            editData.password = newPassword;
        }

        // 验证必填字段
        if (!editData.real_name) {
            alert('真实姓名为必填项');
            return;
        }

        console.log('更新用户数据:', editData);

        const response = await fetch(`/api/users/${userId}`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(editData)
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || '更新失败');
        }

        const data = await response.json();

        if (data.code === 200) {
            alert('用户信息更新成功！');
            closeModal('editUserModal');

            // 重新加载用户列表
            loadAllUsers();
        } else {
            throw new Error(data.message || '更新失败');
        }

    } catch (error) {
        console.error('更新用户信息失败:', error);
        alert('更新失败: ' + error.message);
    }
}

// 删除用户
async function deleteUser(userId) {
    try {
        console.log('删除用户:', userId);

        // 再次确认
        if (!confirm('确定要删除这个用户吗？此操作不可撤销！')) {
            return;
        }

        const response = await fetch(`/api/users/${userId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || '删除失败');
        }

        const data = await response.json();

        if (data.code === 200) {
            alert('用户删除成功！');

            // 重新加载用户列表
            loadAllUsers();
        } else {
            throw new Error(data.message || '删除失败');
        }

    } catch (error) {
        console.error('删除用户失败:', error);
        alert('删除失败: ' + error.message);
    }
}

// 辅助函数：打开模态框
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'block';
        document.body.style.overflow = 'hidden';
    }
}

// 辅助函数：关闭模态框
function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}
// ==================== 搜索功能 ====================

// 搜索用户
function searchUsers() {
    const searchInput = document.getElementById('userSearchInput');
    const searchTerm = searchInput.value.trim().toLowerCase();

    if (searchTerm === '') {
        // 如果搜索框为空，显示所有用户
        loadAllUsers();
        return;
    }

    // 从当前已加载的用户数据中筛选
    filterUsersFromCurrentData(searchTerm);
}

// 从当前数据中筛选用户
function filterUsersFromCurrentData(searchTerm) {
    const tableBody = document.getElementById('allUsersTableBody');
    if (!tableBody) return;

    // 获取所有用户行
    const rows = tableBody.querySelectorAll('tr');
    let visibleCount = 0;

    rows.forEach(row => {
        // 获取行中的文本内容
        const rowText = row.textContent.toLowerCase();

        // 检查是否匹配搜索词
        if (rowText.includes(searchTerm)) {
            row.style.display = '';
            visibleCount++;
        } else {
            row.style.display = 'none';
        }
    });

    // 如果没有匹配的结果
    if (visibleCount === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="10" class="text-center py-4">
                    <div class="empty-state">
                        <i class="fas fa-search fa-3x text-muted mb-3"></i>
                        <h5>没有找到匹配的用户</h5>
                        <p class="text-muted">请尝试其他搜索词</p>
                    </div>
                </td>
            </tr>
        `;
    }
}

// 或者从API重新加载搜索（推荐）
async function searchUsersFromAPI() {
    const searchInput = document.getElementById('userSearchInput');
    const searchTerm = searchInput.value.trim();

    try {
        let url = '/api/users';
        if (searchTerm) {
            url += `?search=${encodeURIComponent(searchTerm)}`;
        }

        const response = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        if (!response.ok) throw new Error('搜索失败');

        const data = await response.json();
        const tableBody = document.getElementById('allUsersTableBody');
        if (!tableBody) return;

        tableBody.innerHTML = '';

        if (!data.data?.list?.length) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="10" class="text-center py-4">
                        <div class="empty-state">
                            <i class="fas fa-search fa-3x text-muted mb-3"></i>
                            <h5>没有找到匹配的用户</h5>
                            <p class="text-muted">请尝试其他搜索词</p>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        // 使用你现有的渲染函数来渲染搜索结果
        renderUsersTable(data.data.list);

    } catch (error) {
        console.error('搜索用户失败:', error);
        alert('搜索失败: ' + error.message);
    }
}

// 修改渲染函数以接受数据参数
function renderUsersTable(users) {
    const tableBody = document.getElementById('allUsersTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    if (!users || users.length === 0) {
        tableBody.innerHTML = `
            <tr><td colspan="10" class="text-center">暂无用户数据</td></tr>
        `;
        return;
    }

    // 获取当前登录用户信息（用于权限控制）
    const userInfo = localStorage.getItem('userInfo');
    let currentUserId = null;
    let currentUserRole = null;

    if (userInfo) {
        try {
            const user = JSON.parse(userInfo);
            currentUserId = user.id;
            currentUserRole = user.role;
        } catch (e) {
            console.error('解析用户信息失败:', e);
        }
    }

    users.forEach(user => {
        const statusText = {
            'active': '活跃',
            'inactive': '未激活',
            'banned': '已封禁'
        }[user.status] || '未知';

        const roleText = {
            'student': '学生',
            'team_member': '队员',
            'team_leader': '队长',
            'admin': '管理员'
        }[user.role] || '用户';

        // 权限检查
        const canEdit = currentUserRole === 'admin' || user.id === currentUserId;
        const canDelete = currentUserRole === 'admin' && user.id !== currentUserId;

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${user.id}</td>
            <td>${user.username}</td>
            <td>${user.real_name || '未设置'}</td>
            <td>${user.phone || '未设置'}</td>
            <td>${user.email || '未设置'}</td>
            <td>${user.department || '未设置'}</td>
            <td>${roleText}</td>
            <td>
                <span class="status-badge ${user.status === 'active' ? 'status-active' : 'status-pending'}">
                    ${statusText}
                </span>
            </td>
            <td>${new Date(user.created_at).toLocaleDateString()}</td>
            <td>
                ${canEdit ? `
                    <button class="btn btn-secondary btn-sm" onclick="AdminApp.editMember(${user.id})">编辑</button>
                ` : ''}
                ${canDelete ? `
                    <button class="btn btn-danger btn-sm" onclick="AdminApp.deleteMember(${user.id})">删除</button>
                ` : ''}
            </td>
        `;
        tableBody.appendChild(row);
    });
}

// 修改 loadAllUsers 函数使用 renderUsersTable
async function loadAllUsers() {
    try {
        const response = await fetch('/api/users', {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        if (!response.ok) throw new Error('加载失败');

        const data = await response.json();

        // 使用新的渲染函数
        renderUsersTable(data.data?.list || []);

    } catch (error) {
        console.error('加载用户数据失败:', error);
        alert('加载用户数据失败: ' + error.message);
    }
}

// ==================== 添加用户功能 ====================

// 显示添加用户模态框
function showAddUserModal() {
    // 清空表单
    document.getElementById('addUserForm').reset();
    document.getElementById('addRole').value = 'student';
    document.getElementById('addStatus').value = 'active';

    // 显示模态框
    openModal('addUserModal');
}

// 添加新用户
async function addNewUser(event) {
    event.preventDefault();

    try {
        // 获取表单数据
        const userData = {
            username: document.getElementById('addUsername').value.trim(),
            password: document.getElementById('addPassword').value,
            real_name: document.getElementById('addRealName').value.trim(),
            role: document.getElementById('addRole').value,
            phone: document.getElementById('addPhone').value.trim() || null,
            email: document.getElementById('addEmail').value.trim() || null,
            department: document.getElementById('addDepartment').value.trim() || null,
            student_id: document.getElementById('addStudentId').value.trim() || null,
            status: document.getElementById('addStatus').value
        };

        // 验证必填字段
        if (!userData.username || !userData.password || !userData.real_name) {
            alert('用户名、密码和真实姓名为必填项');
            return;
        }

        // 验证用户名格式
        if (userData.username.length < 3) {
            alert('用户名至少3个字符');
            return;
        }

        // 验证密码强度
        if (userData.password.length < 6) {
            alert('密码至少6位');
            return;
        }

        // 验证邮箱格式（如果提供了邮箱）
        if (userData.email && !isValidEmail(userData.email)) {
            alert('请输入有效的邮箱地址');
            return;
        }

        console.log('提交用户数据:', userData);

        const response = await fetch('/api/users', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(userData)
        });

        const responseData = await response.json();

        if (response.ok && responseData.code === 200) {
            alert('用户添加成功！');

            // 关闭模态框
            closeModal('addUserModal');

            // 清空搜索框
            document.getElementById('userSearchInput').value = '';

            // 重新加载用户列表
            loadAllUsers();

        } else {
            throw new Error(responseData.message || '添加失败');
        }

    } catch (error) {
        console.error('添加用户失败:', error);

        // 更友好的错误提示
        let errorMessage = error.message;
        if (error.message.includes('用户名已存在')) {
            errorMessage = '用户名已存在，请使用其他用户名';
        } else if (error.message.includes('Network Error')) {
            errorMessage = '网络连接失败，请检查网络';
        }

        alert('添加失败: ' + errorMessage);
    }
}

// 邮箱验证函数
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

// 模态框辅助函数
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'block';
        document.body.style.overflow = 'hidden';
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

// 1. 队员管理功能
async function loadMembers() {
    console.log('开始加载队员列表');

    try {
        const response = await authFetch('/api/users?role=team_member,team_leader');

        if (!response.ok) {
            throw new Error('加载失败');
        }

        const data = await response.json();
        currentMembers = data.code === 200 ? (data.data?.list || data.data || []) : [];

        const tableBody = getElement('membersTableBody');
        if (!tableBody) return;

        renderMembersTable(currentMembers);

    } catch (error) {
        console.error('加载队员列表失败:', error);
        showError('加载队员列表失败: ' + error.message);
    }
}

// 渲染队员表格
// 修改队员表格渲染函数
// 修改后的 renderMembersTable 函数，添加禁用按钮的权限控制
function renderMembersTable(members) {
    const tableBody = getElement('membersTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    if (!members || members.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="9" style="text-align: center; padding: 40px 20px; color: #666;">
                    <div style="font-size: 48px; margin-bottom: 20px; opacity: 0.3;">👥</div>
                    <h4 style="margin-bottom: 10px;">暂无队员</h4>
                    <p>当前没有队员信息</p>
                </td>
            </tr>
        `;
        return;
    }

    const currentUserId = currentUser ? currentUser.id : null;
    const currentUserRole = currentUser ? currentUser.role : null;

    members.forEach(member => {
        const roleText = getRoleName(member.role);
        const statusText = {
            'active': '活跃',
            'inactive': '未激活',
            'banned': '已禁用'
        }[member.status] || member.status || '未知';

        const isCurrentUser = member.id == currentUserId;
        // 🔥 新增：检查是否是队长自己
        const isTeamLeaderAndSelf = (currentUserRole === 'team_leader' && isCurrentUser);
        // 🔥 新增：检查是否是管理员（管理员可以禁用自己）
        const isAdmin = currentUserRole === 'admin';
        // 🔥 新增：是否可以禁用/激活该用户
        const canToggleStatus = !isTeamLeaderAndSelf || isAdmin;

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${member.id}</td>
            <td><strong>${member.username}</strong></td>
            <td>${member.real_name || '-'}</td>
            <td>
                <span class="status-badge ${member.role === 'team_leader' ? 'status-active' : 'status-processing'}">
                    ${roleText}
                </span>
            </td>
            <td>${member.phone || '-'}</td>
            <td>${member.email || '-'}</td>
            <td>${member.department || '-'}</td>
            <td>
                <span class="status-badge ${member.status === 'active' ? 'status-active' :
                member.status === 'banned' ? 'status-error' : 'status-pending'}">
                    ${statusText}
                </span>
            </td>
            <td>${new Date(member.created_at).toLocaleDateString()}</td>
            <td>
                <div class="table-actions">
                    <button class="btn btn-secondary btn-sm" onclick="viewMemberDetail(${member.id})">查看</button>
                    <button class="btn btn-primary btn-sm" onclick="editMember(${member.id})">编辑</button>
                    ${member.status === 'active' ? `
                        ${canToggleStatus ?
                    `<button class="btn btn-warning btn-sm" onclick="toggleMemberStatus(${member.id}, 'ban', '${member.real_name || member.username}')">禁用</button>` :
                    `<button class="btn btn-warning btn-sm" disabled title="不能禁用自己">禁用</button>`}
                    ` : `
                        ${canToggleStatus ?
                `<button class="btn btn-success btn-sm" onclick="toggleMemberStatus(${member.id}, 'activate', '${member.real_name || member.username}')">激活</button>` :
                `<button class="btn btn-success btn-sm" disabled title="不能激活自己">激活</button>`}
                    `}
                    ${!isCurrentUser ? `
                        <button class="btn btn-danger btn-sm" onclick="deleteMember(${member.id}, '${member.real_name || member.username}')">删除</button>
                    ` : ''}
                </div>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

// 🔥 修改后的 toggleMemberStatus 函数，使用队长专用接口
async function toggleMemberStatus(memberId, action, memberName) {
    console.log(`切换队员状态: ${memberId}, 操作: ${action}, 队员: ${memberName}`);

    const currentUserId = currentUser ? currentUser.id : null;
    const currentUserRole = currentUser ? currentUser.role : null;

    // 🔥 检查：队长不能禁用/激活自己
    if (memberId == currentUserId && currentUserRole === 'team_leader' && currentUserRole !== 'admin') {
        alert('队长不能对自己执行此操作！');
        return;
    }

    // 检查当前用户权限
    const isLeaderOrAdmin = currentUserRole === 'team_leader' || currentUserRole === 'admin';
    if (!isLeaderOrAdmin) {
        alert('只有队长和管理员可以执行此操作');
        return;
    }

    // 查找队员信息
    const member = currentMembers ? currentMembers.find(m => m.id == memberId) : null;
    if (!member && membersData) {
        // 如果在 currentMembers 中找不到，尝试在 membersData 中找
        member = membersData.find(m => m.id == memberId);
    }

    if (!member) {
        alert('未找到队员信息');
        return;
    }

    const actionText = action === 'ban' ? '禁用' : '激活';
    const confirmText = action === 'ban' ?
        `确定要禁用队员 "${memberName}" 吗？禁用后该队员将无法登录系统。` :
        `确定要激活队员 "${memberName}" 吗？`;

    if (!confirm(confirmText)) {
        return;
    }

    // 🔥 新增：检查是否是队长禁用队长
    if (member.role === 'team_leader' && action === 'ban' && currentUserRole === 'team_leader') {
        if (!confirm('警告：您正在尝试禁用另一个队长！\n\n只有管理员可以禁用队长。\n\n确定要继续吗？')) {
            return;
        }
    }

    try {
        const statusData = {
            status: action === 'ban' ? 'banned' : 'active'
        };

        // 🔥 新增：如果是管理员禁用队长，需要确认
        if (member.role === 'team_leader' && action === 'ban' && currentUserRole === 'admin') {
            if (!confirm('警告：您正在禁用一名队长！\n\n此操作将导致该队长失去所有管理权限。\n\n确定要继续吗？')) {
                return;
            }
        }

        // ✅ 修改这里：使用队长专用接口
        const response = await authFetch(`/api/leader/members/${memberId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(statusData)
        });

        console.log('状态更新响应状态:', response.status);

        if (response.ok) {
            const data = await response.json();
            console.log('状态更新响应数据:', data);

            if (data.code === 200) {
                // 🔥 新增：如果是禁用/激活自己，需要特殊处理
                if (memberId == currentUserId) {
                    if (action === 'ban') {
                        alert('您已禁用自己的账号，即将退出登录...');
                        // 清除登录状态并跳转到登录页
                        setTimeout(() => {
                            logout();
                        }, 2000);
                    } else {
                        alert('账号状态已更新！');
                    }
                } else {
                    alert(`${actionText}成功！`);
                }

                // 重新加载数据
                await loadMembers();
                if (typeof loadDashboardStats === 'function') {
                    await loadDashboardStats();
                }

            } else {
                alert(`${actionText}失败: ` + (data.message || '未知错误'));
            }
        } else {
            const errorText = await response.text();
            let errorMessage = `更新失败 (${response.status})`;

            try {
                const errorData = JSON.parse(errorText);
                errorMessage = errorData.message || errorMessage;

                // 🔥 新增：处理特定错误
                if (errorMessage.includes('不能禁用自己')) {
                    errorMessage = '您不能禁用自己的账号！';
                } else if (errorMessage.includes('无权操作')) {
                    errorMessage = '您没有权限执行此操作！';
                } else if (errorMessage.includes('队长只能更新队员状态')) {
                    errorMessage = '权限不足：队长只能更新队员状态';
                } else if (errorMessage.includes('不能禁用自己的账号')) {
                    errorMessage = '不能禁用自己的账号';
                } else if (errorMessage.includes('管理员不能修改其他管理员状态')) {
                    errorMessage = '权限不足：不能修改其他管理员状态';
                }
            } catch (e) {
                console.error('解析错误响应失败:', e);
            }

            alert(`${actionText}失败: ` + errorMessage);
        }

    } catch (error) {
        console.error(`${actionText}队员失败:`, error);
        console.error('错误详情:', error.message);

        // 🔥 新增：友好的错误提示
        let errorMessage = error.message;
        if (error.message.includes('Network Error')) {
            errorMessage = '网络连接失败，请检查网络后重试';
        } else if (error.message.includes('timeout')) {
            errorMessage = '请求超时，请稍后重试';
        } else if (error.message.includes('Failed to fetch')) {
            errorMessage = '网络请求失败，请检查网络连接';
        } else if (error.message.includes('Unexpected token')) {
            errorMessage = '服务器返回数据格式错误';
        }

        alert(`${actionText}队员失败: ` + errorMessage);
    }
}
// 🔥 新增：辅助函数，在编辑表单中也添加保护
function populateMemberForm(member) {
    console.log('填充队员表单:', member);

    safeSetValue('editMemberId', member.id || '');
    safeSetValue('editMemberUsername', member.username || '');
    safeSetValue('editMemberRealName', member.real_name || '');
    safeSetValue('editMemberRole', member.role || 'team_member');
    safeSetValue('editMemberPhone', member.phone || '');
    safeSetValue('editMemberEmail', member.email || '');
    safeSetValue('editMemberDepartment', member.department || '');
    safeSetValue('editMemberStudentId', member.student_id || '');
    safeSetValue('editMemberStatus', member.status || 'active');

    // 清空密码字段
    document.getElementById('editMemberPassword').value = '';

    // 根据当前用户的角色设置表单权限
    const currentUserRole = currentUser ? currentUser.role : 'team_member';
    const isAdmin = currentUserRole === 'admin';
    const isTeamLeader = currentUserRole === 'team_leader';

    const currentUserId = currentUser ? currentUser.id : null;
    const isEditingSelf = member.id == currentUserId;

    // 🔥 新增：检查是否可以编辑状态
    const canEditStatus = !(isTeamLeader && isEditingSelf) || isAdmin;

    // 获取表单元素
    const roleSelect = document.getElementById('editMemberRole');
    const statusSelect = document.getElementById('editMemberStatus');

    // 管理员可以修改所有字段
    if (isAdmin) {
        roleSelect.disabled = false;
        statusSelect.disabled = false;
        roleSelect.title = '';
        statusSelect.title = '';
    }
    // 队长可以修改状态，但不能修改角色
    else if (isTeamLeader) {
        roleSelect.disabled = true;
        roleSelect.title = '队长无权修改角色';

        // 🔥 修改：队长不能修改自己的状态
        if (isEditingSelf) {
            statusSelect.disabled = true;
            statusSelect.title = '不能修改自己的状态';
            // 添加提示
            const statusField = statusSelect.parentElement;
            if (statusField) {
                const existingTip = statusField.querySelector('.form-text.text-warning');
                if (existingTip) existingTip.remove();

                const tip = document.createElement('div');
                tip.className = 'form-text text-warning';
                tip.textContent = '不能修改自己的状态';
                tip.style.fontSize = '12px';
                tip.style.marginTop = '5px';
                statusField.appendChild(tip);
            }
        } else {
            statusSelect.disabled = false;
            statusSelect.title = '';
        }

        // 添加角色字段提示
        const roleField = roleSelect.parentElement;
        if (roleField) {
            const existingTip = roleField.querySelector('.form-text.text-warning');
            if (existingTip) existingTip.remove();

            const tip = document.createElement('div');
            tip.className = 'form-text text-warning';
            tip.textContent = '队长无权修改角色';
            tip.style.fontSize = '12px';
            tip.style.marginTop = '5px';
            roleField.appendChild(tip);
        }
    }
    // 普通用户只能查看
    else {
        roleSelect.disabled = true;
        statusSelect.disabled = true;
        document.getElementById('editMemberUsername').readOnly = true;
        document.getElementById('editMemberRealName').readOnly = true;
        document.getElementById('editMemberPassword').disabled = true;
    }
}

// 🔥 新增：在更新队员信息时也添加保护
async function updateMember() {
    console.log('开始更新队员');

    const memberId = document.getElementById('editMemberId').value;
    if (!memberId) {
        alert('无效的队员ID');
        return;
    }

    // 检查当前用户权限
    const currentUserRole = currentUser ? currentUser.role : 'team_member';
    const currentUserId = currentUser ? currentUser.id : null;
    const isAdmin = currentUserRole === 'admin';
    const isTeamLeader = currentUserRole === 'team_leader';
    const isEditingSelf = memberId == currentUserId;

    // 🔥 新增：检查队长是否在修改自己的状态
    if (isTeamLeader && isEditingSelf) {
        const newStatus = document.getElementById('editMemberStatus').value;
        const oldMember = currentMembers.find(m => m.id == memberId);

        if (oldMember && newStatus !== oldMember.status) {
            alert('队长不能修改自己的状态！');
            return;
        }
    }

    // 构建更新数据
    const memberData = {
        real_name: document.getElementById('editMemberRealName').value,
        phone: document.getElementById('editMemberPhone').value || null,
        email: document.getElementById('editMemberEmail').value || null,
        department: document.getElementById('editMemberDepartment').value || null,
        student_id: document.getElementById('editMemberStudentId').value || null,
        status: document.getElementById('editMemberStatus').value
    };

    // 只有管理员可以修改角色
    if (isAdmin) {
        memberData.role = document.getElementById('editMemberRole').value;
    }

    const newPassword = document.getElementById('editMemberPassword').value;
    if (newPassword && newPassword.trim() !== '') {
        memberData.password = newPassword;
    }

    if (!memberData.real_name) {
        alert('请填写真实姓名');
        return;
    }

    try {
        console.log('更新队员数据:', memberData);

        const response = await authFetch(`/api/users/${memberId}`, {
            method: 'PUT',
            body: JSON.stringify(memberData)
        });

        console.log('API响应:', response);

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || '更新失败');
        }

        const data = await response.json();
        console.log('更新结果:', data);

        if (data.code === 200) {
            alert('更新成功！');
            closeModal('editMemberModal');

            // 重新加载数据
            await loadMembers();
            await loadDashboardStats();

        } else {
            alert('更新失败: ' + (data.message || '未知错误'));
        }

    } catch (error) {
        console.error('更新队员失败:', error);

        // 更友好的错误提示
        if (error.message.includes('不能修改自己')) {
            alert('更新失败：您不能修改自己的状态！');
        } else if (error.message.includes('无权修改角色')) {
            alert('更新失败：队长无权修改用户角色。\n\n如果您需要修改用户角色，请联系管理员。');
        } else if (error.message.includes('无权操作')) {
            alert('更新失败：您没有权限执行此操作！');
        } else {
            alert('更新队员失败: ' + error.message);
        }
    }
}
// 搜索队员
function searchMembers() {
    const searchTerm = document.getElementById('memberSearch').value.toLowerCase();
    const filteredMembers = currentMembers.filter(member =>
        (member.username && member.username.toLowerCase().includes(searchTerm)) ||
        (member.real_name && member.real_name.toLowerCase().includes(searchTerm)) ||
        (member.email && member.email.toLowerCase().includes(searchTerm)) ||
        (member.department && member.department.toLowerCase().includes(searchTerm))
    );
    renderMembersTable(filteredMembers);
}

// 查看队员详情
async function viewMemberDetail(memberId) {
    const member = currentMembers.find(m => m.id == memberId);
    if (!member) {
        alert('未找到队员信息');
        return;
    }

    let detail = `队员ID：${member.id}\n`;
    detail += `用户名：${member.username}\n`;
    detail += `真实姓名：${member.real_name || '未设置'}\n`;
    detail += `角色：${getRoleName(member.role)}\n`;
    detail += `电话：${member.phone || '未设置'}\n`;
    detail += `邮箱：${member.email || '未设置'}\n`;
    detail += `部门/院系：${member.department || '未设置'}\n`;
    detail += `学号：${member.student_id || '未设置'}\n`;
    detail += `状态：${member.status === 'active' ? '活跃' : member.status === 'inactive' ? '未激活' : '已禁用'}\n`;
    detail += `注册时间：${new Date(member.created_at).toLocaleString()}\n`;
    if (member.updated_at) {
        detail += `最后更新：${new Date(member.updated_at).toLocaleString()}\n`;
    }

    alert(detail);
}

// 打开添加队员模态框
function openAddMemberModal() {
    // 清空表单
    const form = getElement('addMemberForm');
    if (form) {
        form.reset();
    }
    openModal('addMemberModal');
}

// 添加新队员
// 添加新队员
async function addNewMember() {
    const memberData = {
        username: document.getElementById('memberUsername').value,
        password: document.getElementById('memberPassword').value,
        real_name: document.getElementById('memberRealName').value,
        phone: document.getElementById('memberPhone').value || null,
        email: document.getElementById('memberEmail').value || null,
        department: document.getElementById('memberDepartment').value || null,
        student_id: document.getElementById('memberStudentId').value || null
    };

    console.log('添加队员数据:', memberData);

    // 验证必填项
    if (!memberData.username || !memberData.password || !memberData.real_name) {
        alert('请填写必填项：用户名、密码和真实姓名');
        return;
    }

    // 验证用户名格式
    if (memberData.username.length < 3) {
        alert('用户名至少3个字符');
        return;
    }

    // 验证密码强度
    if (memberData.password.length < 6) {
        alert('密码至少6位');
        return;
    }

    try {
        console.log('调用队长添加队员API...');

        const response = await authFetch('/api/leader/members', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(memberData)
        });

        console.log('添加响应状态:', response.status);
        console.log('添加响应状态文本:', response.statusText);

        const responseText = await response.text();
        console.log('添加响应文本:', responseText);

        let data;
        try {
            data = JSON.parse(responseText);
            console.log('添加响应数据(解析后):', data);
        } catch (e) {
            console.error('响应JSON解析失败:', e);
            console.log('原始响应文本:', responseText);
            alert('服务器返回的数据格式不正确');
            return;
        }

        if (response.ok) {
            if (data.code === 200) {
                console.log('✅ 添加队员成功！');

                // ✅ 显示成功消息（使用新的showNotification函数）
                if (typeof showNotification === 'function') {
                    showNotification('success', '队员添加成功！');
                } else {
                    alert('添加队员成功！');
                }

                // ✅ 修复：使用原生方式关闭模态框
                const modalElement = document.getElementById('addMemberModal');
                if (modalElement) {
                    // 方法1：使用原生的方式隐藏模态框
                    modalElement.style.display = 'none';
                    modalElement.classList.remove('show');

                    // 移除modal-open类
                    document.body.classList.remove('modal-open');

                    // 移除模态框背景
                    const backdrop = document.querySelector('.modal-backdrop');
                    if (backdrop) {
                        backdrop.remove();
                    }

                    // 重置滚动条
                    document.body.style.overflow = '';
                    document.body.style.paddingRight = '';
                }

                // 重置表单
                const formIds = [
                    'memberUsername',
                    'memberPassword',
                    'memberRealName',
                    'memberPhone',
                    'memberEmail',
                    'memberDepartment',
                    'memberStudentId'
                ];

                formIds.forEach(id => {
                    const element = document.getElementById(id);
                    if (element) {
                        element.value = '';
                    }
                });

                // 重新加载数据
                console.log('重新加载数据...');

                // 添加延迟确保数据已保存
                setTimeout(() => {
                    loadMembers();
                    loadDashboardStats();
                    console.log('✅ 数据重新加载完成');
                }, 500);

                console.log('✅ 队员添加完成');

            } else {
                console.log('❌ 添加失败，返回码不是200:', data.code);
                alert('添加失败: ' + (data.message || '未知错误'));
            }
        } else {
            console.log('❌ HTTP状态码错误:', response.status);
            let errorMessage = data.message || `添加失败 (${response.status})`;

            // 友好的错误提示
            if (response.status === 400) {
                if (errorMessage.includes('用户名')) {
                    errorMessage = '用户名已存在';
                } else if (errorMessage.includes('学号')) {
                    errorMessage = '学号已注册';
                }
            } else if (response.status === 403) {
                errorMessage = '权限不足：需要队长权限';
            }

            alert('添加失败: ' + errorMessage);
        }

    } catch (error) {
        console.error('❌ 添加队员失败:', error);
        console.error('错误名称:', error.name);
        console.error('错误信息:', error.message);
        console.error('错误堆栈:', error.stack);

        // 更友好的错误提示
        let errorMessage = error.message;
        if (error.message.includes('Network Error')) {
            errorMessage = '网络连接失败，请检查网络后重试';
        } else if (error.message.includes('timeout')) {
            errorMessage = '请求超时，请稍后重试';
        }

        alert('添加队员失败: ' + errorMessage);
    }
}
// 修改后的编辑队员函数
async function editMember(memberId) {
    console.log('编辑队员:', memberId);

    try {
        // 确保当前成员数据已加载
        if (!currentMembers || currentMembers.length === 0) {
            await loadMembers();
        }

        // 查找队员
        const member = currentMembers.find(m => m.id == memberId);
        if (!member) {
            console.log('未在缓存中找到队员，尝试从API获取');
            const response = await authFetch(`/api/users/${memberId}`);
            if (response.ok) {
                const data = await response.json();
                const memberData = data.code === 200 ? data.data : data;
                if (memberData) {
                    populateMemberForm(memberData);
                    openModal('editMemberModal');
                    return;
                }
            }
            alert('未找到队员信息');
            return;
        }

        // 填充表单
        populateMemberForm(member);
        openModal('editMemberModal');

    } catch (error) {
        console.error('编辑队员失败:', error);
        alert('编辑队员失败: ' + error.message);
    }
}

// 更新队员信息
// 修改后的更新队员函数
async function updateMember() {
    console.log('开始更新队员');

    const memberId = document.getElementById('editMemberId').value;
    if (!memberId) {
        alert('无效的队员ID');
        return;
    }

    // 检查当前用户权限
    const currentUserRole = currentUser ? currentUser.role : 'team_member';
    const isAdmin = currentUserRole === 'admin';
    const isTeamLeader = currentUserRole === 'team_leader';

    // 构建更新数据
    const memberData = {
        real_name: document.getElementById('editMemberRealName').value,
        phone: document.getElementById('editMemberPhone').value || null,
        email: document.getElementById('editMemberEmail').value || null,
        department: document.getElementById('editMemberDepartment').value || null,
        student_id: document.getElementById('editMemberStudentId').value || null,
        status: document.getElementById('editMemberStatus').value
    };

    // 只有管理员可以修改角色
    if (isAdmin) {
        memberData.role = document.getElementById('editMemberRole').value;
    }
    // 如果是队长，从表单中移除角色字段
    else if (isTeamLeader) {
        // 队长不能修改角色，从更新数据中移除
        // 不需要添加role字段
    }

    const newPassword = document.getElementById('editMemberPassword').value;
    if (newPassword && newPassword.trim() !== '') {
        memberData.password = newPassword;
    }

    if (!memberData.real_name) {
        alert('请填写真实姓名');
        return;
    }

    try {
        console.log('更新队员数据:', memberData);

        const response = await authFetch(`/api/users/${memberId}`, {
            method: 'PUT',
            body: JSON.stringify(memberData)
        });

        console.log('API响应:', response);

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || '更新失败');
        }

        const data = await response.json();
        console.log('更新结果:', data);

        if (data.code === 200) {
            alert('更新成功！');
            closeModal('editMemberModal');

            // 重新加载数据
            await loadMembers();
            await loadDashboardStats();

        } else {
            alert('更新失败: ' + (data.message || '未知错误'));
        }

    } catch (error) {
        console.error('更新队员失败:', error);

        // 更友好的错误提示
        if (error.message.includes('无权修改角色')) {
            alert('更新失败：队长无权修改用户角色。\n\n如果您需要修改用户角色，请联系管理员。');
        } else {
            alert('更新队员失败: ' + error.message);
        }
    }
}



// 修改后的删除队员函数
// 修改删除队员函数
async function deleteMember(memberId, memberName) {
    console.log('========== 删除队员 ==========');
    console.log('队员ID:', memberId, '队员名称:', memberName);

    // 检查权限
    const currentUserRole = currentUser ? currentUser.role : 'team_member';
    const isLeaderOrAdmin = currentUserRole === 'team_leader' || currentUserRole === 'admin';

    if (!isLeaderOrAdmin) {
        alert('只有队长或管理员可以删除队员');
        return;
    }

    // 检查是否是删除自己
    if (memberId == currentUser?.id) {
        alert('不能删除自己的账号');
        return;
    }

    // 确认对话框
    const confirmMessage = `确定要删除队员 "${memberName}" 吗？\n\n此操作不可恢复！\n队员账号将被永久删除。`;

    if (!confirm(confirmMessage)) {
        console.log('用户取消删除');
        return;
    }

    try {
        console.log('调用队长删除API...');

        // 使用队长专用API
        const response = await authFetch(`/api/leader/members/${memberId}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        console.log('删除响应状态:', response.status);
        console.log('删除响应状态文本:', response.statusText);

        const responseText = await response.text();
        console.log('删除响应文本:', responseText);

        let data;
        try {
            data = JSON.parse(responseText);
            console.log('删除响应数据(解析后):', data);
        } catch (e) {
            console.error('响应JSON解析失败:', e);
            console.log('原始响应文本:', responseText);
            throw new Error('服务器返回的数据格式不正确');
        }

        if (response.ok) {
            if (data.code === 200) {
                console.log('✅ 删除成功！');
                alert('删除成功！');

                // 重新加载数据
                console.log('重新加载数据...');
                await loadMembers();
                await loadDashboardStats();

                console.log('✅ 队员删除完成');

            } else {
                console.log('❌ 删除失败，返回码不是200:', data.code);
                alert('删除失败: ' + (data.message || '未知错误'));
            }
        } else {
            console.log('❌ HTTP状态码错误:', response.status);
            let errorMessage = data.message || `删除失败 (${response.status})`;

            // 友好的错误提示
            if (response.status === 403) {
                if (errorMessage.includes('管理员')) {
                    errorMessage = '权限不足：队长不能删除管理员';
                } else if (errorMessage.includes('队长')) {
                    errorMessage = '权限不足：队长不能删除其他队长';
                } else if (errorMessage.includes('只能删除队员')) {
                    errorMessage = '权限不足：只能删除队员';
                }
            }

            alert('删除失败: ' + errorMessage);
        }

    } catch (error) {
        console.error('❌ 删除队员失败:', error);
        console.error('错误名称:', error.name);
        console.error('错误信息:', error.message);
        console.error('错误堆栈:', error.stack);

        // 更友好的错误提示
        let errorMessage = error.message;
        if (error.message.includes('Network Error')) {
            errorMessage = '网络连接失败，请检查网络后重试';
        } else if (error.message.includes('timeout')) {
            errorMessage = '请求超时，请稍后重试';
        }

        alert('删除队员失败: ' + errorMessage);
    }
}

// 通用模态框显示函数
function showCustomModal(title, content) {
    const modalId = 'customModal';
    let modal = document.getElementById(modalId);

    if (!modal) {
        modal = document.createElement('div');
        modal.id = modalId;
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px; max-height: 80vh; overflow-y: auto;">
                <div class="modal-header">
                    <h3 class="modal-title">${title}</h3>
                    <button class="modal-close" onclick="closeModal('${modalId}')">×</button>
                </div>
                <div class="modal-body">
                    ${content}
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" onclick="closeModal('${modalId}')">关闭</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    } else {
        modal.querySelector('.modal-title').textContent = title;
        modal.querySelector('.modal-body').innerHTML = content;
    }

    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
}

// 3. 猫咪管理功能
async function loadCatsData() {
    console.log('开始加载猫咪信息');

    try {
        const response = await authFetch('/api/cats');

        if (!response.ok) {
            throw new Error('加载失败');
        }

        const data = await response.json();
        currentCats = data.code === 200 ? (data.data?.list || data.data || []) : [];

        const tableBody = getElement('catsTableBody');
        if (!tableBody) return;

        renderCatsTable(currentCats);

    } catch (error) {
        console.error('加载猫咪信息失败:', error);
        showError('加载猫咪信息失败: ' + error.message);
    }
}

// 渲染猫咪表格
// 渲染猫咪表格 - 更新操作按钮
function renderCatsTable(cats) {
    const tableBody = getElement('catsTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    if (!cats || cats.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="9" style="text-align: center; padding: 40px 20px; color: #666;">
                    <div style="font-size: 48px; margin-bottom: 20px; opacity: 0.3;">🐱</div>
                    <h4 style="margin-bottom: 10px;">暂无猫咪信息</h4>
                    <p>当前没有猫咪信息记录</p>
                </td>
            </tr>
        `;
        return;
    }

    // 获取当前用户的角色
    const currentRole = currentUser?.role || 'team_member';
    const canManageCats = ['admin', 'team_leader'].includes(currentRole);

    cats.forEach(cat => {
        const healthText = {
            'healthy': '健康',
            'ill': '生病',
            'recovering': '康复中',
            'unknown': '未知'
        }[cat.health_status] || cat.health_status || '未知';

        const statusText = {
            'in_campus': '在校',
            'rescued': '已救助',
            'adopted': '已领养',
            'missing': '失踪',
            'passed_away': '已故'
        }[cat.current_status] || cat.current_status || '未知';

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${cat.id}</td>
            <td><strong>${cat.name || '未命名'}</strong></td>
            <td>${cat.color || '未知'}</td>
            <td>${cat.age || '未知'}</td>
            <td>${cat.gender === 'male' ? '公猫' : cat.gender === 'female' ? '母猫' : '未知'}</td>
            <td>
                <span class="status-badge ${cat.health_status === 'healthy' ? 'status-active' :
                cat.health_status === 'ill' ? 'status-error' :
                    'status-pending'}">
                    ${healthText}
                </span>
            </td>
            <td>${cat.location || '未知'}</td>
            <td>
                <span class="status-badge ${cat.current_status === 'in_campus' ? 'status-active' :
                cat.current_status === 'adopted' ? 'status-success' :
                    'status-pending'}">
                    ${statusText}
                </span>
            </td>
            <td>
                <div class="table-actions">
                    <button class="btn btn-info btn-sm" onclick="viewCatDetail(${cat.id})" title="查看详情">
                        <i class="fas fa-eye"></i> 详情
                    </button>
                    ${canManageCats ? `
                        <button class="btn btn-primary btn-sm" onclick="editCat(${cat.id})" title="编辑信息">
                            <i class="fas fa-edit"></i> 编辑
                        </button>
                        <button class="btn btn-danger btn-sm" onclick="deleteCatPrompt(${cat.id}, '${cat.name || '未命名'}')" title="删除猫咪">
                            <i class="fas fa-trash"></i> 删除
                        </button>
                    ` : ''}
                </div>
            </td>
        `;
        tableBody.appendChild(row);
    });
}
let catToDeleteId = null;
let catToDeleteName = '';

// 删除猫咪提示
function deleteCatPrompt(catId, catName) {
    catToDeleteId = catId;
    catToDeleteName = catName;

    getElement('catToDeleteName').textContent = `猫咪: ${catName} (ID: ${catId})`;
    openModal('deleteCatModal');
}

// 确认删除猫咪
async function confirmDeleteCat() {
    if (!catToDeleteId) return;

    try {
        console.log(`🗑️ 开始删除猫咪: ${catToDeleteId}`);

        const response = await authFetch(`/api/cats/${catToDeleteId}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || '删除失败');
        }

        const data = await response.json();
        console.log('✅ 删除成功:', data);

        // 显示成功消息
        showSuccess('猫咪删除成功！');

        // 关闭模态框
        closeModal('deleteCatModal');

        // 重新加载猫咪列表
        await loadCatsData();

        // 如果正在查看详情的是被删除的猫咪，关闭详情模态框
        if (currentViewingCatId === catToDeleteId) {
            closeModal('catDetailModal');
        }

        // 重置变量
        catToDeleteId = null;
        catToDeleteName = '';

    } catch (error) {
        console.error('❌ 删除失败:', error);
        showError('删除猫咪失败: ' + error.message);
    }
}
// 打开新增猫咪模态框
// 打开新增猫咪模态框 - 修复版
function openAddCatModal() {
    console.log('🐱 打开新增猫咪模态框');

    // 获取模态框元素
    const modal = document.getElementById('addCatModal');
    if (!modal) {
        console.error('❌ 找不到 addCatModal 元素');
        return;
    }

    // 重置表单
    const form = document.getElementById('addCatForm');
    if (form) {
        form.reset();
        console.log('✅ 表单已重置');
    }

    // 重置照片预览 - 使用安全的元素获取
    const previewContainer = document.getElementById('newCatPhotoPreviews');
    const container = document.getElementById('newCatPhotoPreviewContainer');

    if (previewContainer) {
        previewContainer.innerHTML = '';
        console.log('✅ 预览容器已清空');
    } else {
        console.warn('⚠️ 找不到 newCatPhotoPreviews 元素');
    }

    if (container) {
        container.style.display = 'none';
        console.log('✅ 预览容器已隐藏');
    } else {
        console.warn('⚠️ 找不到 newCatPhotoPreviewContainer 元素');
    }

    // 设置默认值 - 使用安全的元素获取
    const setDefaultValue = (id, value) => {
        const element = document.getElementById(id);
        if (element) {
            element.value = value;
        } else {
            console.warn(`⚠️ 找不到元素: ${id}`);
        }
    };

    // 设置表单默认值
    setDefaultValue('health_status', 'healthy');
    setDefaultValue('current_status', 'in_campus');
    setDefaultValue('gender', 'unknown');
    setDefaultValue('sterilization_status', 'unknown');
    setDefaultValue('vaccination_status', 'unknown');
    setDefaultValue('adoption_status', 'not_available');
    setDefaultValue('rescue_status', '');

    // 打开模态框
    openModal('addCatModal');
    console.log('✅ 模态框已打开');
}

// 预览新增猫咪的照片
// 预览新增猫咪的照片 - 修复版
function previewNewCatPhotos() {
    console.log('🖼️ 预览新增猫咪照片');

    const input = document.getElementById('newCatPhotos');
    const previewContainer = document.getElementById('newCatPhotoPreviews');
    const container = document.getElementById('newCatPhotoPreviewContainer');

    if (!input) {
        console.error('❌ 找不到 newCatPhotos 元素');
        return;
    }

    if (!input.files || input.files.length === 0) {
        console.log('没有选择文件');
        if (container) {
            container.style.display = 'none';
        }
        return;
    }

    if (container) {
        container.style.display = 'block';
    }

    if (previewContainer) {
        previewContainer.innerHTML = '';
    } else {
        console.error('❌ 找不到 newCatPhotoPreviews 元素');
        return;
    }

    const files = Array.from(input.files);
    console.log(`选择了 ${files.length} 个文件`);

    files.forEach((file, index) => {
        const reader = new FileReader();

        reader.onload = function (e) {
            if (previewContainer) {
                const preview = document.createElement('div');
                preview.className = 'photo-preview-item';
                preview.style.cssText = 'width: 100px; height: 100px; margin: 5px; position: relative; border: 1px solid #ddd; border-radius: 5px; overflow: hidden;';

                preview.innerHTML = `
                    <img src="${e.target.result}" alt="预览 ${index + 1}" style="width: 100%; height: 100%; object-fit: cover;">
                    <div class="preview-overlay" style="position: absolute; top: 5px; right: 5px;">
                        <button type="button" class="remove-preview-btn" onclick="removePreview(${index})" style="background: rgba(0,0,0,0.7); color: white; border: none; border-radius: 50%; width: 20px; height: 20px; cursor: pointer;">
                            <i class="fas fa-times" style="font-size: 12px;"></i>
                        </button>
                    </div>
                `;
                previewContainer.appendChild(preview);
            }
        };

        reader.readAsDataURL(file);
    });

    // 更新计数
    const countElement = document.getElementById('newPhotoCount');
    if (countElement) {
        countElement.textContent = files.length;
    }
}

// 移除预览图片
// 移除预览图片 - 修复版
function removePreview(index) {
    console.log(`🗑️ 移除预览图片索引: ${index}`);

    const input = document.getElementById('newCatPhotos');
    if (!input || !input.files) {
        console.error('❌ 找不到文件输入或文件列表');
        return;
    }

    const files = Array.from(input.files);
    if (index < 0 || index >= files.length) {
        console.error(`❌ 无效的索引: ${index}, 文件总数: ${files.length}`);
        return;
    }

    files.splice(index, 1);

    // 创建新的DataTransfer对象
    const dataTransfer = new DataTransfer();
    files.forEach(file => dataTransfer.items.add(file));

    // 更新文件输入
    input.files = dataTransfer.files;
    console.log(`文件列表更新，剩余文件: ${files.length}`);

    // 重新预览
    previewNewCatPhotos();
}

// 提交新增猫咪表单
// 提交新增猫咪表单 - 修复版
async function submitAddCat() {
    try {
        console.log('🐱 开始提交新增猫咪表单');

        // 收集表单数据
        const catData = {
            name: document.getElementById('name')?.value || '',
            color: document.getElementById('color')?.value || '',
            age: document.getElementById('age')?.value || '',
            gender: document.getElementById('gender')?.value || 'unknown',
            health_status: document.getElementById('health_status')?.value || 'healthy',
            current_status: document.getElementById('current_status')?.value || 'in_campus',
            location: document.getElementById('location')?.value || '',
            sterilization_status: document.getElementById('sterilization_status')?.value || 'unknown',
            vaccination_status: document.getElementById('vaccination_status')?.value || 'unknown',
            adoption_status: document.getElementById('adoption_status')?.value || 'not_available',
            rescue_status: document.getElementById('rescue_status')?.value || '',
            personality: document.getElementById('personality')?.value || '',
            description: document.getElementById('description')?.value || ''
        };

        console.log('📝 猫咪数据:', catData);

        // 验证必填字段
        if (!catData.name || !catData.name.trim()) {
            showWarning('请填写猫咪名称');
            return;
        }

        if (!catData.location || !catData.location.trim()) {
            showWarning('请填写猫咪位置');
            return;
        }

        // 处理照片上传
        const photoInput = document.getElementById('newCatPhotos');

        if (photoInput && photoInput.files && photoInput.files.length > 0) {
            console.log(`📤 上传猫咪数据，包含 ${photoInput.files.length} 张照片`);

            const formData = new FormData();

            // 添加猫咪数据
            Object.keys(catData).forEach(key => {
                if (catData[key] !== null && catData[key] !== undefined) {
                    formData.append(key, catData[key]);
                }
            });

            // 添加当前用户ID
            if (currentUser && currentUser.id) {
                formData.append('created_by', currentUser.id);
            }

            // 添加照片文件
            Array.from(photoInput.files).forEach(file => {
                formData.append('photos', file);
            });

            // 获取token
            const token = localStorage.getItem('token');
            if (!token) {
                showError('请先登录');
                return;
            }

            // 使用FormData上传
            const response = await fetch('/api/cats/upload-photo', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                body: formData
            });

            const responseText = await response.text();
            let result;
            try {
                result = JSON.parse(responseText);
            } catch (e) {
                console.error('JSON解析失败:', e);
                throw new Error('服务器响应格式错误');
            }

            if (response.ok && result.code === 200) {
                console.log('✅ 创建成功:', result);
                showSuccess('猫咪创建成功！');
                closeModal('addCatModal');
                await loadCatsData();
            } else {
                throw new Error(result.message || '创建失败');
            }

        } else {
            // 没有照片，只上传JSON数据
            console.log('📤 上传猫咪数据（无照片）');

            // 添加当前用户ID
            if (currentUser && currentUser.id) {
                catData.created_by = currentUser.id;
            }

            const response = await authFetch('/api/cats', {
                method: 'POST',
                body: JSON.stringify(catData)
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || '创建失败');
            }

            const result = await response.json();
            console.log('✅ 创建成功:', result);
            showSuccess('猫咪创建成功！');
            closeModal('addCatModal');
            await loadCatsData();
        }

    } catch (error) {
        console.error('❌ 创建猫咪失败:', error);
        showError('创建猫咪失败: ' + error.message);
    }
}


// 搜索猫咪
function searchCats() {
    const searchTerm = document.getElementById('catSearch').value.toLowerCase();
    const filteredCats = currentCats.filter(cat =>
        (cat.name && cat.name.toLowerCase().includes(searchTerm)) ||
        (cat.location && cat.location.toLowerCase().includes(searchTerm)) ||
        (cat.color && cat.color.toLowerCase().includes(searchTerm))
    );
    renderCatsTable(filteredCats);
}

// 筛选猫咪
function filterCats() {
    const statusFilter = getElement('catStatusFilter')?.value;
    const healthFilter = getElement('catHealthFilter')?.value;

    const filteredCats = currentCats.filter(cat => {
        let match = true;

        if (statusFilter) {
            match = match && cat.current_status === statusFilter;
        }

        if (healthFilter) {
            match = match && cat.health_status === healthFilter;
        }

        return match;
    });

    renderCatsTable(filteredCats);
}

// 移除预览图片
function removeUploadPreview(index) {
    console.log(`🗑️ 移除预览图片索引: ${index}`);

    const input = document.getElementById('uploadPhotos');
    if (!input || !input.files) return;

    // 创建新的FileList
    const files = Array.from(input.files);
    files.splice(index, 1);

    // 创建新的DataTransfer对象
    const dataTransfer = new DataTransfer();
    files.forEach(file => dataTransfer.items.add(file));

    // 更新文件输入
    input.files = dataTransfer.files;
    console.log(`文件列表更新，剩余文件: ${files.length}`);

    // 重新预览
    previewUploadPhotos();
}

async function submitUploadPhotos() {
    try {
        if (!currentUploadCatId) {
            showWarning('请选择要上传照片的猫咪');
            return;
        }

        const photoInput = getElement('uploadPhotos');
        const description = getElementValue('photoDescription') || '';

        if (!photoInput || !photoInput.files || photoInput.files.length === 0) {
            showWarning('请选择要上传的照片');
            return;
        }

        // 创建FormData
        const formData = new FormData();
        formData.append('cat_id', currentUploadCatId);
        formData.append('description', description);

        // 添加照片文件
        Array.from(photoInput.files).forEach((file, index) => {
            formData.append('photos', file);
        });

        console.log(`📤 开始上传照片，猫咪ID: ${currentUploadCatId}，照片数量: ${photoInput.files.length}`);

        // 显示加载状态
        const submitBtn = document.querySelector('#uploadPhotoModal .modal-footer .btn-success');
        if (submitBtn) {
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 上传中...';
            submitBtn.disabled = true;
        }

        // 上传照片
        const response = await authFetch('/api/cats/upload-photo', {
            method: 'POST',
            body: formData
            // 注意：不要设置 Content-Type 头，让浏览器自动设置 multipart/form-data
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || '上传失败');
        }

        const result = await response.json();
        console.log('✅ 照片上传成功:', result);

        // 显示成功消息
        showSuccess('照片上传成功！');

        // 关闭模态框
        closeModal('uploadPhotoModal');

        // 重新加载猫咪详情
        if (currentViewingCatId) {
            await loadCatDetailData(currentViewingCatId);
        }

    } catch (error) {
        console.error('❌ 照片上传失败:', error);
        showError('照片上传失败: ' + error.message);

        // 重置按钮状态
        const submitBtn = document.querySelector('#uploadPhotoModal .modal-footer .btn-success');
        if (submitBtn) {
            submitBtn.innerHTML = '<i class="fas fa-upload"></i> 上传';
            submitBtn.disabled = false;
        }
    }
}

// 查看猫咪详情（打开模态框）
async function viewCatDetail(catId) {
    try {
        console.log(`查看猫咪详情: ${catId}`);

        // 检查catId是否有效
        if (!catId || isNaN(catId)) {
            throw new Error('无效的猫咪ID');
        }

        // 确保currentViewingCatId已声明
        if (typeof currentViewingCatId === 'undefined') {
            console.warn('currentViewingCatId未定义，重新声明');
            currentViewingCatId = null;
        }

        currentViewingCatId = catId;
        console.log(`设置当前查看猫咪ID: ${currentViewingCatId}`);

        // 打开模态框
        openModal('catDetailModal');

        // 显示加载状态
        const detailContent = getElement('catDetailContent');
        if (detailContent) {
            detailContent.innerHTML = `
                <div class="loading-spinner" style="text-align: center; padding: 40px;">
                    <div class="spinner"></div>
                    <p>加载猫咪信息中...</p>
                </div>
            `;
        }

        // 加载猫咪详情
        await loadCatDetailData(catId);

    } catch (error) {
        console.error('查看猫咪详情失败:', error);
        console.error('错误堆栈:', error.stack);
        showError('加载猫咪详情失败: ' + error.message);

        // 关闭模态框
        closeModal('catDetailModal');
    }
}
// 加载猫咪详情数据
// 加载猫咪详情数据
async function loadCatDetailData(catId) {
    try {
        console.log(`📥 加载猫咪 ${catId} 的详情数据`);

        const response = await authFetch(`/api/cats/${catId}`);
        if (!response.ok) throw new Error('加载失败');

        const data = await response.json();
        const cat = data.data || data;

        console.log('猫咪数据:', {
            id: cat.id,
            name: cat.name,
            photos: cat.photos,
            photos_type: typeof cat.photos,
            photos_length: Array.isArray(cat.photos) ? cat.photos.length : '非数组'
        });

        // 如果photos是字符串，尝试解析
        if (typeof cat.photos === 'string') {
            try {
                const parsed = JSON.parse(cat.photos);
                console.log('解析后的照片:', parsed);
                cat.photos = parsed; // 替换为解析后的数组
            } catch (e) {
                console.log('照片不是JSON格式:', cat.photos);
            }
        }

        // 渲染详情内容
        renderCatDetail(cat);

    } catch (error) {
        console.error('加载猫咪详情数据失败:', error);
        showError('加载猫咪详情失败: ' + error.message);
    }
}

async function editCat(catId) {
    try {
        console.log(`编辑猫咪: ${catId}`);

        // 检查编辑表单是否存在
        const editCatIdInput = document.getElementById('editCatId');
        if (!editCatIdInput) {
            console.error('编辑表单元素不存在');
            alert('编辑功能初始化失败，请刷新页面重试');
            return;
        }

        // 获取猫咪信息
        const response = await authFetch(`/api/cats/${catId}`);
        if (!response.ok) {
            throw new Error('加载失败');
        }

        const data = await response.json();
        const cat = data.data || data;

        console.log('猫咪信息:', cat);

        // 填充编辑表单
        document.getElementById('editCatId').value = cat.id;
        document.getElementById('editCatName').value = cat.name || '';
        document.getElementById('editCatColor').value = cat.color || '';
        document.getElementById('editCatAge').value = cat.age || '';
        document.getElementById('editCatGender').value = cat.gender || 'unknown';
        document.getElementById('editCatHealthStatus').value = cat.health_status || 'unknown';
        document.getElementById('editCatLocation').value = cat.location || '';
        document.getElementById('editCatSterilization').value = cat.sterilization_status || 'unknown';
        document.getElementById('editCatVaccination').value = cat.vaccination_status || 'unknown';
        document.getElementById('editCatCurrentStatus').value = cat.current_status || 'in_campus';
        document.getElementById('editCatAdoptionStatus').value = cat.adoption_status || 'not_available';
        document.getElementById('editCatPersonality').value = cat.personality || '';
        document.getElementById('editCatDescription').value = cat.description || '';

        // 打开编辑模态框
        openModal('editCatModal');

    } catch (error) {
        console.error('编辑猫咪失败:', error);
        alert('加载猫咪信息失败: ' + error.message);
    }
}

// 为编辑表单绑定提交事件
function bindEditCatForm() {
    const editCatForm = document.getElementById('editCatForm');
    if (editCatForm) {
        editCatForm.addEventListener('submit', function (e) {
            e.preventDefault();
            updateCatInfo();
        });
    }
}

// 在页面加载时绑定表单事件
document.addEventListener('DOMContentLoaded', function () {
    bindEditCatForm();
});

// 更新猫咪信息
async function updateCatInfo() {
    try {
        const catId = document.getElementById('editCatId').value;
        if (!catId) {
            showError('猫咪ID无效');
            return;
        }

        const catData = {
            name: document.getElementById('editCatName').value,
            color: document.getElementById('editCatColor').value,
            age: document.getElementById('editCatAge').value,
            gender: document.getElementById('editCatGender').value,
            health_status: document.getElementById('editCatHealthStatus').value,
            location: document.getElementById('editCatLocation').value,
            sterilization_status: document.getElementById('editCatSterilization').value,
            vaccination_status: document.getElementById('editCatVaccination').value,
            current_status: document.getElementById('editCatCurrentStatus').value,
            adoption_status: document.getElementById('editCatAdoptionStatus').value,
            personality: document.getElementById('editCatPersonality').value,
            description: document.getElementById('editCatDescription').value
        };

        console.log('更新猫咪数据:', catData);

        // 验证必填字段
        if (!catData.name || !catData.name.trim()) {
            showWarning('请填写猫咪名称');
            return;
        }

        if (!catData.location || !catData.location.trim()) {
            showWarning('请填写猫咪位置');
            return;
        }

        // 发送更新请求
        const response = await authFetch(`/api/cats/${catId}`, {
            method: 'PUT',
            body: JSON.stringify(catData)
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || '更新失败');
        }

        const result = await response.json();
        console.log('更新成功:', result);

        showSuccess('猫咪信息更新成功！');
        closeModal('editCatModal');

        // 重新加载数据
        await loadCatsData();

        // 如果正在查看该猫咪的详情，重新加载
        if (currentViewingCatId == catId) {
            await loadCatDetailData(catId);
        }

    } catch (error) {
        console.error('更新猫咪信息失败:', error);
        showError('更新失败: ' + error.message);
    }
}


// 渲染猫咪详情
function renderCatDetail(cat) {
    const detailContent = getElement('catDetailContent');
    if (!detailContent) return;

    // 获取当前用户角色
    const currentRole = currentUser?.role || 'team_member';
    const canManageCats = ['admin', 'team_leader'].includes(currentRole);

    // 在详情页的合适位置添加编辑按钮（例如在顶部）
    let actionButtons = '';
    if (canManageCats) {
        actionButtons = `
            <div style="position: absolute; top: 20px; right: 20px;">
                <button class="btn btn-primary" onclick="editSelectedCat()" title="编辑猫咪信息">
                    <i class="fas fa-edit"></i> 编辑
                </button>
                <button class="btn btn-danger" onclick="deleteCatPrompt(${cat.id}, '${cat.name || '未命名'}')" title="删除猫咪">
                    <i class="fas fa-trash"></i> 删除
                </button>
            </div>
        `;
    }

    // 映射显示文本
    const statusMap = {
        'in_campus': '在校',
        'rescued': '已救助',
        'adopted': '已领养',
        'missing': '失踪',
        'passed_away': '已故'
    };

    const healthMap = {
        'healthy': '健康',
        'ill': '生病',
        'recovering': '康复中',
        'unknown': '未知'
    };

    const genderMap = {
        'male': '公猫',
        'female': '母猫',
        'unknown': '未知'
    };

    const sterilizationMap = {
        'yes': '已绝育',
        'no': '未绝育',
        'unknown': '未知'
    };

    const vaccinationMap = {
        'vaccinated': '已接种',
        'not_vaccinated': '未接种',
        'unknown': '未知'
    };

    const adoptionMap = {
        'available': '可领养',
        'not_available': '不可领养',
        'pending': '待定'
    };

    const rescueMap = {
        'need_rescue': '需要救助',
        'rescuing': '救助中',
        'rescued': '已救助'
    };

    // 处理照片数据 - 修复无效URL
    // 在 renderCatDetail 函数中，找到照片处理部分，修改为：

    // 处理照片数据
    let photos = [];
    if (cat.photos) {
        console.log('原始照片数据:', cat.photos);

        try {
            // 尝试解析JSON
            if (typeof cat.photos === 'string') {
                photos = JSON.parse(cat.photos);
            } else if (Array.isArray(cat.photos)) {
                photos = cat.photos;
            }

            console.log('解析后的照片数组:', photos);

            // 确保是数组
            if (!Array.isArray(photos)) {
                console.warn('照片数据不是数组，尝试转换');
                photos = [photos].filter(Boolean);
            }

            // 过滤无效URL
            photos = photos.filter(photo => {
                return photo &&
                    typeof photo === 'string' &&
                    photo.trim() !== '' &&
                    !photo.includes('placeholder.com') &&
                    !photo.includes('example.com');
            });

            console.log('过滤后的照片数组:', photos);

        } catch (e) {
            console.error('照片数据解析失败:', e);
            console.log('原始照片字符串:', cat.photos);

            // 尝试其他解析方式
            if (typeof cat.photos === 'string') {
                // 可能是逗号分隔的字符串
                if (cat.photos.includes(',')) {
                    photos = cat.photos.split(',').map(p => p.trim()).filter(p => p);
                } else if (cat.photos.trim()) {
                    photos = [cat.photos.trim()];
                }
            }

            console.log('备用解析结果:', photos);
        }
    } else {
        console.log('猫咪没有照片数据');
    }

    console.log('最终照片数组:', photos);

    // 照片展示HTML
    let photosHtml = '';
    if (photos.length > 0) {
        // 在 renderCatDetail 函数中，找到照片处理部分：
        // 在 renderCatDetail 函数中修改图片部分
        const photosHtml = `
    <div class="info-section cat-photos-section">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
            <h4 style="margin: 0;">照片展示 (${photos.length})</h4>
            <button class="btn btn-outline-success btn-sm" onclick="openUploadPhotoModal()">
                <i class="fas fa-plus"></i> 添加照片
            </button>
        </div>
        <div class="photos-grid" id="catPhotosGrid" style="
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
            gap: 15px;
            margin-top: 10px;
        ">
            ${photos.map((photo, index) => {
            const photoUrl = photo.trim();
            const photoId = `cat-photo-${cat.id}-${index}`;

            return `
                    <div class="photo-item" style="
                        position: relative;
                        border-radius: 8px;
                        overflow: hidden;
                        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
                        transition: transform 0.2s;
                        cursor: pointer;
                        background: #f8f9fa;
                        height: 150px;
                    ">
                        <img id="${photoId}"
                             alt="${cat.name}的照片-${index + 1}" 
                             style="
                                width: 100%;
                                height: 100%;
                                object-fit: cover;
                                display: block;
                             "
                             onclick="viewPhoto('${photoUrl}', '${cat.name}')">
                        <div class="photo-actions" style="
                            position: absolute;
                            top: 5px;
                            right: 5px;
                            opacity: 0;
                            transition: opacity 0.2s;
                        ">
                            <button class="delete-photo" 
                                    onclick="deleteCatPhoto('${photoUrl}', ${cat.id}, ${index})" 
                                    title="删除照片"
                                    style="
                                        background: rgba(255,0,0,0.8);
                                        color: white;
                                        border: none;
                                        border-radius: 50%;
                                        width: 25px;
                                        height: 25px;
                                        cursor: pointer;
                                        display: flex;
                                        align-items: center;
                                        justify-content: center;
                                    ">
                                <i class="fas fa-trash" style="font-size: 12px;"></i>
                            </button>
                        </div>
                    </div>
                `;
        }).join('')}
        </div>
    </div>
    
    <script>
        // 延迟加载图片，确保DOM已渲染
        setTimeout(() => {
            ${photos.map((photo, index) => {
            const photoId = `cat-photo-${cat.id}-${index}`;
            return `
                    const img${index} = document.getElementById('${photoId}');
                    if (img${index}) {
                        window.safeImageLoader.loadImage(img${index}, '${photo.trim()}', '${cat.name}的照片');
                    }
                `;
        }).join('')}
        }, 100);
    </script>
`;
    } else {
        photosHtml = `
    <div class="info-section cat-photos-section">
        <div style="text-align: center; padding: 40px 20px; background: #f8f9fa; border-radius: 8px;">
            <div style="font-size: 48px; color: #ccc; margin-bottom: 10px;">
                <i class="fas fa-images"></i>
            </div>
            <h5 style="color: #666; margin-bottom: 10px;">暂无照片</h5>
            <p style="color: #999; margin-bottom: 20px;">还没有上传这只猫咪的照片</p>
            <button class="btn btn-success" onclick="openUploadPhotoModal()">
                <i class="fas fa-camera"></i> 上传第一张照片
            </button>
        </div>
    </div>
    `;
    }

    // 安全的图片加载器
    class SafeImageLoader {
        constructor() {
            this.failedUrls = new Set();
            this.maxRetries = 1;
            // 使用data URL作为占位符，避免网络请求
            this.defaultPlaceholder = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgdmlld0JveD0iMCAwIDEwMCAxMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjEwMCIgaGVpZ2h0PSIxMDAiIGZpbGw9IiNGOEY5RkEiLz48cGF0aCBkPSJNNTAgNjBDNDMuOTUzIDYwIDM5IDU1LjA0NyAzOSA0OEMzOSA0MC45NTMgNDMuOTUzIDM2IDUwIDM2QzU2LjA0NyAzNiA2MSA0MC45NTMgNjEgNDhDNjEgNTUuMDQ3IDU2LjA0NyA2MCA1MCA2MFoiIGZpbGw9IiNDQ0MiLz48cGF0aCBkPSJNNzUgODJDMjUgODIgMzIgNzUgMzIgNzVMMzUgNzBMMzcuNSA3Mkw0MyA3N0w1MiA3M0w2NSA4Mkw2NyA4MEw3MiA4MlY4MloiIGZpbGw9IiNDQ0MiLz48L3N2Zz4=';
        }

        loadImage(imgElement, url, altText = '') {
            if (!url || !url.trim()) {
                this.setPlaceholder(imgElement, '空URL');
                return;
            }

            // 如果这个URL已经失败过，直接显示占位符
            if (this.failedUrls.has(url)) {
                this.setPlaceholder(imgElement, '已失败的图片');
                return;
            }

            // 设置标志防止重复处理
            if (imgElement._loading) {
                return;
            }
            imgElement._loading = true;

            const cleanUrl = this.processUrl(url);
            imgElement.alt = altText || '图片';

            // 设置超时，防止长时间加载
            const timeoutId = setTimeout(() => {
                if (imgElement.src !== this.defaultPlaceholder) {
                    console.warn('图片加载超时:', cleanUrl);
                    this.failedUrls.add(url);
                    this.setPlaceholder(imgElement, '加载超时');
                }
            }, 5000); // 5秒超时

            imgElement.onload = () => {
                clearTimeout(timeoutId);
                console.log('图片加载成功:', cleanUrl);
                imgElement._loading = false;
            };

            imgElement.onerror = (e) => {
                clearTimeout(timeoutId);
                console.warn('图片加载失败:', cleanUrl);

                // 记录失败
                this.failedUrls.add(url);
                imgElement._loading = false;

                // 防止再次触发
                e.target.onerror = null;

                // 显示占位符
                this.setPlaceholder(imgElement, '加载失败');
            };

            // 开始加载
            imgElement.src = cleanUrl;
        }

        processUrl(url) {
            let cleanUrl = url.trim();

            // 如果是不带斜杠的相对路径
            if (!cleanUrl.startsWith('/') && !cleanUrl.startsWith('http')) {
                cleanUrl = '/uploads/cats/' + cleanUrl;
            }
            // 如果是相对路径但缺少uploads
            else if (cleanUrl.startsWith('/') && !cleanUrl.startsWith('/uploads/')) {
                cleanUrl = '/uploads' + cleanUrl;
            }

            return cleanUrl;
        }

        setPlaceholder(imgElement, reason = '') {
            // 防止重复设置
            if (imgElement._placeholderSet) return;
            imgElement._placeholderSet = true;

            console.log('设置占位符，原因:', reason, '原URL:', imgElement.src);

            // 使用base64 SVG占位符，确保不会网络请求
            imgElement.src = this.defaultPlaceholder;
            imgElement.onerror = null;
            imgElement.onload = null;
            imgElement.style.objectFit = 'contain';
            imgElement.style.backgroundColor = '#f8f9fa';
        }
    }

    // 创建全局图片加载器实例
    const safeImageLoader = new SafeImageLoader();
    // 猫咪照片错误处理
    // 修复版：处理猫咪照片错误
    // 替换现有的 handleCatPhotoError 函数
    function handleCatPhotoError(imgElement, catId, photoIndex, photoUrl) {
        console.warn(`🐱 猫咪照片加载失败:`, {
            catId,
            photoIndex,
            photoUrl: photoUrl || imgElement.src
        });

        // 检查是否已经处理过这个错误
        if (imgElement._errorHandled) {
            return;
        }
        imgElement._errorHandled = true;

        // 移除错误监听器，防止循环
        imgElement.onerror = null;

        // 设置备用图片
        imgElement.src = '/assets/images/cat-placeholder.png'; // 确保这个路径存在

        // 如果备用图片也加载失败，使用data URL占位符
        imgElement.onerror = function () {
            this.onerror = null; // 再次移除监听器
            this.style.display = 'none';

            const parent = this.parentElement;
            if (parent && parent.classList.contains('photo-item')) {
                // 使用简单的SVG占位符，避免网络请求
                parent.innerHTML = `
                <div style="width: 100%; height: 100%; background: #f8f9fa; 
                          display: flex; align-items: center; justify-content: center;
                          border-radius: 8px;">
                    <i class="fas fa-image" style="font-size: 24px; color: #ccc;"></i>
                </div>
            `;
            }
        };
    }

    // 替换现有的 handleSimplePhotoError 函数
    function handleSimplePhotoError(imgElement) {
        console.log('图片加载失败:', imgElement.src);

        // 防止循环处理
        if (imgElement._errorHandled) {
            return;
        }
        imgElement._errorHandled = true;

        // 移除错误监听器
        imgElement.onerror = null;

        // 使用data URL的占位符，避免网络请求
        imgElement.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgdmlld0JveD0iMCAwIDEwMCAxMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjEwMCIgaGVpZ2h0PSIxMDAiIGZpbGw9IiNGOEY5RkEiLz48cGF0aCBkPSJNNTAgNjBDNDMuOTUzIDYwIDM5IDU1LjA0NyAzOSA0OEMzOSA0MC45NTMgNDMuOTUzIDM2IDUwIDM2QzU2LjA0NyAzNiA2MSA0MC45NTMgNjEgNDhDNjEgNTUuMDQ3IDU2LjA0NyA2MCA1MCA2MFoiIGZpbGw9IiNDQ0MiLz48cGF0aCBkPSJNNzUgODJDMjUgODIgMzIgNzUgMzIgNzVMMzUgNzBMMzcuNSA3Mkw0MyA3N0w1MiA3M0w2NSA4Mkw2NyA4MEw3MiA4MlY4MloiIGZpbGw9IiNDQ0MiLz48L3N2Zz4=';

        // 如果这个也失败，直接隐藏图片
        imgElement.onerror = function () {
            this.onerror = null;
            this.style.display = 'none';
        };
    }
    // 测试猫咪详情照片显示
    function testCatPhotoDisplay(catId = 5) {
        console.log('🧪 测试猫咪详情照片显示');

        // 🚨 删除这行，不要重新打开详情页
        // viewCatDetail(catId); // 注释掉或删除

        // 只保留日志检查功能
        console.log('✅ 猫咪详情已加载');

        // 检查照片网格
        const photosGrid = document.getElementById('catPhotosGrid');
        console.log('照片网格元素:', photosGrid);

        if (photosGrid) {
            const photos = photosGrid.querySelectorAll('img');
            console.log(`找到 ${photos.length} 张照片`);

            photos.forEach((img, i) => {
                console.log(`照片 ${i}: src="${img.src}"`);
            });
        }
    }

    // 然后在HTML字符串中插入 photosHtml 变量
    // 构建HTML内容
    let html = `
        <div class="cat-detail-info">
         ${actionButtons}
            <!-- 基本信息区域 -->
            <div class="cat-basic-info">
                <div class="cat-avatar-section">
                    <div class="cat-avatar" id="catAvatar">
                        ${cat.avatar_url && !cat.avatar_url.includes('placeholder.com') ?
            `<img src="${cat.avatar_url}" alt="${cat.name}" onerror="handlePhotoError(this)">` :
            '<div style="width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; font-size: 48px;">🐱</div>'
        }

                    </div>
                    ${photos.length > 0 ? `
                        <div style="margin-top: 10px; text-align: center;">
                            <small class="text-muted">有 ${photos.length} 张照片</small>
                        </div>
                    ` : ''}
                </div>
                
                <div class="cat-details">
                    <div class="info-section">
                        <h4>基本信息</h4>
                        <div class="info-grid">
                            <div class="info-row">
                                <span class="info-label">猫咪ID：</span>
                                <span class="info-value">${cat.id}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">名称：</span>
                                <span class="info-value"><strong>${cat.name || '未命名'}</strong></span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">性别：</span>
                                <span class="info-value">${genderMap[cat.gender] || cat.gender}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">年龄：</span>
                                <span class="info-value">${cat.age || '未知'}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">毛色：</span>
                                <span class="info-value">${cat.color || '未知'}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">当前位置：</span>
                                <span class="info-value">${cat.location || '未知'}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- 健康与状态 -->
            <div class="info-section">
                <h4>健康状况与状态</h4>
                <div class="info-grid">
                    <div class="info-row">
                        <span class="info-label">健康状况：</span>
                        <span class="info-value">
                            <span class="badge-status badge-${cat.health_status || 'unknown'}">
                                ${healthMap[cat.health_status] || cat.health_status}
                            </span>
                        </span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">当前状态：</span>
                        <span class="info-value">
                            <span class="badge-status badge-${cat.current_status || 'in_campus'}">
                                ${statusMap[cat.current_status] || cat.current_status}
                            </span>
                        </span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">绝育情况：</span>
                        <span class="info-value">
                            <span class="badge-status badge-${cat.sterilization_status || 'unknown'}">
                                ${sterilizationMap[cat.sterilization_status] || cat.sterilization_status}
                            </span>
                        </span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">疫苗接种：</span>
                        <span class="info-value">
                            <span class="badge-status badge-${cat.vaccination_status || 'unknown'}">
                                ${vaccinationMap[cat.vaccination_status] || cat.vaccination_status}
                            </span>
                        </span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">领养状态：</span>
                        <span class="info-value">
                            <span class="badge-status badge-${cat.adoption_status || 'not_available'}">
                                ${adoptionMap[cat.adoption_status] || cat.adoption_status}
                            </span>
                        </span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">救助状态：</span>
                        <span class="info-value">
                            <span class="badge-status">
                                ${rescueMap[cat.rescue_status] || cat.rescue_status}
                            </span>
                        </span>
                    </div>
                </div>
            </div>

            <!-- 🌟 在这里添加照片展示部分 🌟 -->
            ${photosHtml}
            
            <!-- 性格特点 -->
            ${cat.personality ? `
                <div class="info-section">
                    <h4>性格特点</h4>
                    <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; line-height: 1.6;">
                        ${cat.personality}
                    </div>
                </div>
            ` : ''}
            
            <!-- 详细描述 -->
            ${cat.description ? `
                <div class="info-section">
                    <h4>详细描述</h4>
                    <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; line-height: 1.6;">
                        ${cat.description}
                    </div>
                </div>
            ` : ''}
            
            <!-- 系统信息 -->
            <div class="info-section">
                <h4>系统信息</h4>
                <div class="info-grid">
                    <div class="info-row">
                        <span class="info-label">创建人：</span>
                        <span class="info-value">${cat.created_by_name || '未知'}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">创建时间：</span>
                        <span class="info-value">${cat.created_at ? new Date(cat.created_at).toLocaleString() : '未知'}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">最后更新人：</span>
                        <span class="info-value">${cat.updated_by_name || '未知'}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">最后更新时间：</span>
                        <span class="info-value">${cat.updated_at ? new Date(cat.updated_at).toLocaleString() : '未知'}</span>
                    </div>
                </div>
            </div>
        </div>
    `;

    detailContent.innerHTML = html;
}

// 在页面加载时，检查用户角色并隐藏/显示添加猫咪按钮
document.addEventListener('DOMContentLoaded', function () {
    // 获取当前用户的角色
    const currentRole = currentUser?.role || 'team_member';
    const canManageCats = ['admin', 'team_leader'].includes(currentRole);

    // 隐藏或显示添加猫咪按钮
    const addCatBtn = document.getElementById('addCatBtn');
    if (addCatBtn) {
        if (!canManageCats) {
            addCatBtn.style.display = 'none';
        }
    }
});

// 删除照片
async function deleteCatPhoto(catId, photoUrl, photoIndex = null) {
    try {
        console.log('🗑️ 删除照片:', { catId, photoUrl, photoIndex });

        const data = {};
        if (photoIndex !== null) {
            data.photo_index = photoIndex;
        } else {
            data.photo_url = photoUrl;
        }

        const response = await authFetch(`/api/cats/${catId}/delete-photo`, {
            method: 'POST',
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || '删除失败');
        }

        const result = await response.json();
        console.log('✅ 删除成功:', result);

        return result;

    } catch (error) {
        console.error('❌ 删除失败:', error);
        throw error;
    }
}

// 在获取猫咪详情时正确解析照片
async function getCatWithPhotos(catId) {
    try {
        const pool = require('./config/database');

        const [cats] = await pool.execute(
            `SELECT c.*, 
                u1.real_name as created_by_name,
                u2.real_name as updated_by_name
           FROM cats c
           LEFT JOIN users u1 ON c.created_by = u1.id
           LEFT JOIN users u2 ON c.updated_by = u2.id
           WHERE c.id = ? AND c.is_active = TRUE`,
            [catId]
        );

        if (cats.length === 0) {
            return null;
        }

        const cat = cats[0];

        // 转换日期格式
        cat.created_at = new Date(cat.created_at).toISOString();
        cat.updated_at = new Date(cat.updated_at).toISOString();

        return cat;

    } catch (error) {
        console.error('获取猫咪详情失败:', error);
        throw error;
    }
}
// 辅助函数：获取元素的值
function getElementValue(elementId) {
    const element = document.getElementById(elementId);
    if (!element) {
        console.warn(`元素 ${elementId} 未找到`);
        return '';
    }
    return element.value || element.textContent || '';
}

// 辅助函数：设置元素的值
function setElementValue(elementId, value) {
    const element = document.getElementById(elementId);
    if (element) {
        if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.tagName === 'SELECT') {
            element.value = value;
        } else {
            element.textContent = value;
        }
    }
}

// 辅助函数：获取DOM元素
function getElement(elementId) {
    return document.getElementById(elementId);
}

// 编辑当前查看的猫咪
function editSelectedCat() {
    if (currentViewingCatId) {
        closeModal('catDetailModal');
        editCat(currentViewingCatId);
    }
}



// 救助任务管理功能 - 重命名为 loadRescueTasksData 避免冲突
async function loadRescueTasksData() {
    console.log('🚨 开始加载救助任务列表');

    try {
        const response = await authFetch('/api/rescue-applications?limit=20');

        if (!response.ok) {
            throw new Error(`API响应失败: ${response.status} ${response.statusText}`);
        }

        // 获取原始文本响应用于调试
        const rawText = await response.text();
        console.log('📋 原始响应文本:', rawText);

        // 尝试解析JSON
        let data;
        try {
            data = JSON.parse(rawText);
        } catch (jsonError) {
            console.error('❌ JSON解析失败:', jsonError);
            throw new Error('服务器返回的数据格式不正确');
        }

        let tasks = [];
        if (data.code === 200) {
            if (data.data && Array.isArray(data.data)) {
                tasks = data.data;
            } else if (data.data && data.data.list && Array.isArray(data.data.list)) {
                tasks = data.data.list;
            } else if (Array.isArray(data.list)) {
                tasks = data.list;
            }
        }

        currentRescueTasks = tasks;
        renderRescueTasksTable(tasks);

    } catch (error) {
        console.error('❌ 加载救助任务失败:', error);
        const tableBody = getElement('rescueTasksTableBody');
        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align: center; padding: 40px 20px; color: #666;">
                        <div style="font-size: 48px; margin-bottom: 20px; opacity: 0.3;">😿</div>
                        <h4 style="margin-bottom: 10px;">加载失败</h4>
                        <p style="color: #dc3545; margin-bottom: 20px;">${error.message}</p>
                    </td>
                </tr>
            `;
        }
    }
}

// 渲染救助任务表格
function renderRescueTasksTable(tasks) {
    const tableBody = getElement('rescueTasksTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    if (!tasks || tasks.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="9" style="text-align: center; padding: 40px 20px; color: #666;">
                    <div style="font-size: 48px; margin-bottom: 20px; opacity: 0.3;">🚑</div>
                    <h4 style="margin-bottom: 10px;">暂无救助申请</h4>
                    <p>当前没有救助申请记录</p>
                </td>
            </tr>
        `;
        return;
    }

    tasks.forEach((task, index) => {
        const taskData = {
            id: task.id || `ID-${index + 1}`,
            user_name: task.user_name || task.user?.real_name || task.user?.username || '匿名用户',
            cat_name: task.cat_name || task.cat_description || '未命名猫咪',
            location: task.location || '未知位置',
            urgency_level: task.urgency_level || 'medium',
            created_at: task.created_at || new Date().toISOString(),
            status: task.status || 'pending',
            assigned_to_name: task.assigned_to_name || task.assignee_name || '未分配'
        };

        const statusConfig = {
            'pending': { text: '待处理', class: 'status-pending', badge: 'badge-warning' },
            'processing': { text: '处理中', class: 'status-processing', badge: 'badge-info' },
            'assigned': { text: '已分配', class: 'status-assigned', badge: 'badge-primary' },
            'completed': { text: '已完成', class: 'status-completed', badge: 'badge-success' },
            'rejected': { text: '已拒绝', class: 'status-rejected', badge: 'badge-danger' }
        };

        const statusInfo = statusConfig[taskData.status] ||
            { text: taskData.status || '未知', class: 'status-pending', badge: 'badge-secondary' };

        const urgencyConfig = {
            'high': { text: '紧急', class: 'badge-danger' },
            'medium': { text: '普通', class: 'badge-warning' },
            'low': { text: '较低', class: 'badge-secondary' }
        };

        const urgencyInfo = urgencyConfig[taskData.urgency_level] ||
            { text: '普通', class: 'badge-secondary' };

        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>#${taskData.id}</strong></td>
            <td>${taskData.user_name}</td>
            <td>${taskData.cat_name}</td>
            <td>${taskData.location}</td>
            <td><span class="badge ${urgencyInfo.class}">${urgencyInfo.text}</span></td>
            <td>${new Date(taskData.created_at).toLocaleDateString('zh-CN')}</td>
            <td><span class="badge ${statusInfo.badge}">${statusInfo.text}</span></td>
            <td>${taskData.assigned_to_name}</td>
            <td>
                <div class="btn-group btn-group-sm" role="group">
                    <button class="btn btn-info" onclick="viewRescueDetailModal(${taskData.id})" 
                            title="查看详情">
                        <i class="fas fa-eye"></i>查看
                    </button>
                    ${taskData.status === 'pending' ? `
                        <button class="btn btn-primary" onclick="openAssignRescueModal(${taskData.id})" 
                                title="分配任务">
                            <i class="fas fa-user-plus"></i>分配
                        </button>
                        <button class="btn btn-warning" onclick="openUpdateRescueStatusModal(${taskData.id})" 
                                title="更新状态">
                            <i class="fas fa-edit"></i>更新
                        </button>
                    ` : ''}
                    ${taskData.status === 'processing' || taskData.status === 'assigned' ? `
                        <button class="btn btn-success" onclick="openUpdateRescueStatusModal(${taskData.id})" 
                                title="完成处理">
                            <i class="fas fa-check"></i>完成
                        </button>
                    ` : ''}
                </div>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

// 查看救助详情模态框 - 优化版（学习其他模态框）
async function viewRescueDetailModal(rescueId) {
    try {
        console.log('查看救助详情，ID:', rescueId);

        const response = await authFetch(`/api/rescue-applications/${rescueId}`);

        if (!response.ok) {
            console.error('API响应失败:', response.status);
            throw new Error('加载失败: ' + response.status);
        }

        const data = await response.json();
        console.log('API返回数据:', data);

        let rescue;
        if (data.code === 200) {
            rescue = data.data || data;
        } else {
            console.error('API返回错误:', data.message);
            throw new Error(data.message || '获取数据失败');
        }

        if (!rescue) {
            throw new Error('未找到救助记录');
        }

        // 格式化时间函数
        const formatTime = (timeStr) => {
            if (!timeStr) return '未设置';
            try {
                return new Date(timeStr).toLocaleString('zh-CN');
            } catch (e) {
                return timeStr;
            }
        };

        // 解析照片数据
        let photosHtml = '';
        if (rescue.photos) {
            try {
                const photos = typeof rescue.photos === 'string' ? JSON.parse(rescue.photos) : rescue.photos;
                if (Array.isArray(photos) && photos.length > 0) {
                    photosHtml = `
                        <div class="form-group">
                            <label>照片（${photos.length}张）：</label>
                            <div class="photos-grid">
                                ${photos.map(photo => `
                                    <div class="photo-item">
                                        <img src="/uploads/${photo}" alt="救助照片" onclick="viewImage('/uploads/${photo}')">
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    `;
                }
            } catch (e) {
                console.warn('照片数据解析失败:', e);
                photosHtml = '<p class="text-muted">照片数据格式错误</p>';
            }
        }

        // 创建模态框内容（学习猫咪详情和队员详情的布局）
        const modalContent = `
            <div class="info-grid">
                <div class="info-item">
                    <label>申请ID：</label>
                    <span>${rescue.id || '未知'}</span>
                </div>
                <div class="info-item">
                    <label>申请人：</label>
                    <span>${rescue.user_name || rescue.user?.real_name || rescue.user?.username || '未知'}</span>
                </div>
                <div class="info-item">
                    <label>联系电话：</label>
                    <span>${rescue.user?.phone || rescue.reporter_phone || '未提供'}</span>
                </div>
                <div class="info-item">
                    <label>猫咪名称：</label>
                    <span>${rescue.cat_name || '未命名'}</span>
                </div>
                <div class="info-item">
                    <label>位置：</label>
                    <span>${rescue.location || '未提供'}</span>
                </div>
                <div class="info-item">
                    <label>紧急程度：</label>
                    <span class="badge ${rescue.urgency_level === 'high' ? 'badge-danger' : rescue.urgency_level === 'medium' ? 'badge-warning' : 'badge-secondary'}">
                        ${rescue.urgency_level === 'high' ? '紧急' : rescue.urgency_level === 'medium' ? '普通' : '较低'}
                    </span>
                </div>
                <div class="info-item">
                    <label>状态：</label>
                    <span class="badge ${rescue.status === 'completed' ? 'badge-success' :
                rescue.status === 'rejected' ? 'badge-danger' :
                    rescue.status === 'assigned' ? 'badge-primary' : 'badge-warning'}">
                        ${rescue.status === 'pending' ? '待处理' :
                rescue.status === 'processing' ? '处理中' :
                    rescue.status === 'assigned' ? '已分配' :
                        rescue.status === 'completed' ? '已完成' : rescue.status === 'rejected' ? '已拒绝' : rescue.status || '未知'}
                    </span>
                </div>
                <div class="info-item">
                    <label>申请时间：</label>
                    <span>${formatTime(rescue.created_at)}</span>
                </div>
            </div>
            
            <div class="info-grid" style="grid-template-columns: 1fr;">
                <div class="info-item">
                    <label>猫咪情况描述：</label>
                    <div class="info-box" style="margin-top: 5px; background: #f8f9fa; padding: 10px; border-radius: 4px;">
                        ${rescue.situation || '无描述'}
                    </div>
                </div>
            </div>
            
            <div class="info-grid" style="grid-template-columns: 1fr;">
                <div class="info-item">
                    <label>猫咪描述：</label>
                    <div class="info-box" style="margin-top: 5px; background: #f8f9fa; padding: 10px; border-radius: 4px;">
                        ${rescue.cat_description || '无描述'}
                    </div>
                </div>
            </div>
            
            ${photosHtml}
            
            ${rescue.assigned_to_name ? `
                <div class="info-grid">
                    <div class="info-item">
                        <label>分配队员：</label>
                        <span>${rescue.assigned_to_name}</span>
                    </div>
                    <div class="info-item">
                        <label>分配时间：</label>
                        <span>${formatTime(rescue.assigned_at)}</span>
                    </div>
                </div>
            ` : ''}
            
            ${rescue.feedback ? `
                <div class="info-grid" style="grid-template-columns: 1fr;">
                    <div class="info-item">
                        <label>处理反馈：</label>
                        <div class="info-box" style="margin-top: 5px; background: #f8f9fa; padding: 10px; border-radius: 4px;">
                            ${rescue.feedback}
                        </div>
                    </div>
                </div>
            ` : ''}
        `;

        // 使用通用模态框函数
        showCustomModal('救助申请详情', modalContent);

    } catch (error) {
        console.error('查看救助详情失败:', error);
        alert('查看救助详情失败: ' + error.message);
    }
}

// 添加搜索功能（学习队员管理的搜索）
function initRescueSearch() {
    const sectionActions = document.querySelector('#rescue-tasksSection .section-actions');
    if (sectionActions && !document.getElementById('rescueSearchInput')) {
        const searchDiv = document.createElement('div');
        searchDiv.className = 'search-box';
        searchDiv.innerHTML = `
            <div class="input-group" style="width: 250px;">
                <input type="text" id="rescueSearchInput" class="form-control form-control-sm" 
                    placeholder="搜索猫咪名称、位置、申请人..." 
                    onkeyup="searchRescueTasks()">
                <div class="input-group-append">
                    <button class="btn btn-outline-secondary btn-sm" type="button" onclick="searchRescueTasks()">
                        <i class="fas fa-search"></i>
                    </button>
                </div>
            </div>
        `;
        sectionActions.insertBefore(searchDiv, sectionActions.firstChild);
    }
}

// 搜索救助任务
function searchRescueTasks() {
    const searchInput = document.getElementById('rescueSearchInput');
    const keyword = searchInput?.value.trim().toLowerCase();

    if (!keyword) {
        renderRescueTasksTable(currentRescueTasks);
        return;
    }

    const filtered = currentRescueTasks.filter(task =>
        (task.cat_name && task.cat_name.toLowerCase().includes(keyword)) ||
        (task.location && task.location.toLowerCase().includes(keyword)) ||
        (task.user_name && task.user_name.toLowerCase().includes(keyword)) ||
        (task.id && task.id.toString().includes(keyword)) ||
        (task.assigned_to_name && task.assigned_to_name.toLowerCase().includes(keyword)) ||
        (task.situation && task.situation.toLowerCase().includes(keyword))
    );

    renderRescueTasksTable(filtered);
}

// 添加CSS样式
const rescueTasksStyles = `
/* 救助任务表格样式 */
.table-actions {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
}

.table-actions .btn-sm {
    padding: 4px 10px;
    font-size: 12px;
    min-width: 60px;
}

/* 状态徽章 */
.status-badge {
    display: inline-block;
    padding: 4px 8px;
    border-radius: 12px;
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.status-pending {
    background: linear-gradient(135deg, #fef3c7, #fde68a);
    color: #92400e;
}

.status-processing {
    background: linear-gradient(135deg, #dbeafe, #93c5fd);
    color: #1e40af;
}

.status-active {
    background: linear-gradient(135deg, #d1fae5, #a7f3d0);
    color: #065f46;
}

.status-success {
    background: linear-gradient(135deg, #10b981, #059669);
    color: white;
}

.status-error {
    background: linear-gradient(135deg, #fee2e2, #fecaca);
    color: #991b1b;
}

/* 信息网格布局 */
.info-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 15px;
    margin-bottom: 20px;
    padding: 15px;
    background: #f8f9fa;
    border-radius: 8px;
}

.info-item {
    display: flex;
    flex-direction: column;
}

.info-item label {
    font-weight: bold;
    color: #666;
    margin-bottom: 4px;
    font-size: 14px;
}

.info-item span {
    color: #333;
    font-size: 15px;
}

/* 照片网格 */
.photos-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 10px;
    margin-top: 10px;
}

.photo-item {
    border-radius: 8px;
    overflow: hidden;
    cursor: pointer;
    transition: transform 0.2s;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.photo-item:hover {
    transform: scale(1.05);
}

.photo-item img {
    width: 100%;
    height: 120px;
    object-fit: cover;
}

/* 筛选栏样式 */
.filter-bar {
    display: flex;
    gap: 12px;
    margin-bottom: 24px;
    padding: 20px;
    background: linear-gradient(135deg, #ffffff 0%, #f8fafc 100%);
    border-radius: 14px;
    border: 1px solid #e2e8f0;
    box-shadow: 0 4px 12px -4px rgba(0, 0, 0, 0.04);
}

/* 加载动画 */
.loading-spinner {
    border: 3px solid rgba(229, 231, 235, 0.3);
    border-top-color: #3b82f6;
    border-radius: 50%;
    animation: spin 1s linear infinite;
}

@keyframes spin {
    to { transform: rotate(360deg); }
}

/* 响应式调整 */
@media (max-width: 768px) {
    .table-actions {
        flex-direction: column;
    }
    
    .table-actions .btn-sm {
        min-width: 100%;
    }
    
    .info-grid {
        grid-template-columns: 1fr;
    }
    
    .photos-grid {
        grid-template-columns: repeat(2, 1fr);
    }
}
`;

// 在页面初始化时添加样式
document.addEventListener('DOMContentLoaded', function () {
    // 添加CSS样式
    const styleElement = document.createElement('style');
    styleElement.textContent = rescueTasksStyles;  // 确保 rescueTasksStyles 已定义
    document.head.appendChild(styleElement);  // 修复：使用 styleElement

    // 初始化搜索框
    if (document.getElementById('rescue-tasksSection')) {
        initRescueSearch();
    }
});

// 打开分配救助任务模态框
async function openAssignRescueModal(rescueId) {
    try {
        // 获取救助信息
        const token = localStorage.getItem('token');
        const rescueResponse = await fetch(`/api/rescue-applications/${rescueId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!rescueResponse.ok) {
            throw new Error('获取救助信息失败');
        }

        const rescueData = await rescueResponse.json();
        const rescue = rescueData.code === 200 ? rescueData.data : rescueData;

        // 获取可分配的队员列表
        const membersResponse = await fetch('/api/users?role=team_member,team_leader&status=active', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!membersResponse.ok) {
            throw new Error('获取队员列表失败');
        }

        const membersData = await membersResponse.json();
        const members = membersData.code === 200 ?
            (membersData.data?.list || membersData.data || []) : [];

        // 创建模态框
        const modalContent = `
            <form id="assignRescueForm">
                <input type="hidden" id="assignRescueId" value="${rescueId}">
                <div class="form-group">
                    <label>申请信息</label>
                    <div class="info-box">
                        <div><strong>猫咪名称：</strong>${escapeHtml(rescue.cat_name) || '未命名猫咪'}</div>
                        <div><strong>位置：</strong>${escapeHtml(rescue.location) || '未知位置'}</div>
                        <div><strong>紧急程度：</strong>${rescue.urgency_level === 'high' ? '紧急' :
                rescue.urgency_level === 'medium' ? '普通' : '较低'}</div>
                    </div>
                </div>
                <div class="form-group">
                    <label for="assignMember">分配给队员 *</label>
                    <select id="assignMember" class="form-control" required>
                        <option value="">请选择队员</option>
                        ${members.map(member => `
                            <option value="${member.id}">${escapeHtml(member.real_name || member.username)} (${getRoleName(member.role)})</option>
                        `).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label for="assignNotes">分配说明</label>
                    <textarea id="assignNotes" class="form-control" rows="3" placeholder="可填写任务要求或注意事项..."></textarea>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" onclick="closeModal('assignRescueModal')">取消</button>
                    <button type="submit" class="btn btn-primary">分配</button>
                </div>
            </form>
        `;

        showCustomModal('分配救助任务', modalContent);

        // 绑定表单提交事件
        setTimeout(() => {
            const form = document.getElementById('assignRescueForm');
            if (form) {
                form.onsubmit = async function (e) {
                    e.preventDefault();
                    await assignRescueTask();
                };
            }
        }, 100);

    } catch (error) {
        console.error('打开分配模态框失败:', error);
        alert('打开分配模态框失败: ' + error.message);
    }
}


// 修复 authFetch 函数
// authFetch 函数保持原始状态
async function authFetch(url, options = {}) {
    try {
        console.log('📡 authFetch: 调用', url);

        // 从 localStorage 获取 token
        const token = localStorage.getItem('token');

        if (!token) {
            console.error('❌ 没有找到 token');
            throw new Error('用户未登录');
        }

        // 设置默认 headers
        const defaultHeaders = {
            'Content-Type': 'application/json'
        };

        // 确保添加 Authorization 头
        const headers = {
            ...defaultHeaders,
            ...options.headers,
            'Authorization': `Bearer ${token}`  // 🔥 确保这里设置了token
        };

        console.log('📡 请求配置:', {
            url: url,
            method: options.method || 'GET',
            headers: headers
        });

        // 发送请求
        const response = await fetch(url, {
            ...options,
            headers: headers
        });

        console.log('📡 响应状态:', response.status);

        return response;

    } catch (error) {
        console.error('❌ authFetch 错误:', error);
        throw error;
    }
}
// 专门用于文件上传的函数（不影响现有的authFetch）
async function uploadFileWithAuth(url, formData) {
    try {
        console.log('📤 文件上传函数被调用:', url);

        // 获取token
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('请先登录');
        }

        // ⚠️ 关键：不要设置 Content-Type，让浏览器自动设置
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
                // 注意：不要设置 Content-Type！
            },
            body: formData
        });

        console.log('📥 上传响应状态:', response.status, response.statusText);
        console.log('响应Content-Type:', response.headers.get('content-type'));

        // 获取响应文本
        const responseText = await response.text();
        console.log('📄 响应文本:', responseText.substring(0, 200));

        if (!response.ok) {
            let errorMessage = `${response.status} ${response.statusText}`;
            try {
                const errorData = JSON.parse(responseText);
                errorMessage = errorData.message || errorData.error || errorMessage;
            } catch (e) {
                // 如果不是JSON，尝试获取其他信息
                if (responseText.includes('PayloadTooLargeError')) {
                    errorMessage = '文件太大，请缩小文件后重试';
                }
            }
            throw new Error(errorMessage);
        }

        // 解析JSON响应
        try {
            const data = JSON.parse(responseText);
            console.log('✅ 上传成功，解析的数据:', data);
            return data;
        } catch (e) {
            console.error('响应解析失败:', e);
            throw new Error('服务器返回了无效的响应格式');
        }

    } catch (error) {
        console.error('文件上传失败:', error);
        throw error;
    }
}

// 分配救助任务
// 修改 assignRescueTask 函数
async function assignRescueTask() {
    try {
        const rescueId = document.getElementById('assignRescueId').value;
        const assignMember = document.getElementById('assignMember').value;
        const assignNotes = document.getElementById('assignNotes').value;

        if (!assignMember) {
            alert('请选择要分配的队员');
            return;
        }

        const token = localStorage.getItem('token');

        // 1. 首先更新救助申请状态为assigned
        const updateRescueResponse = await fetch(`/api/rescue-applications/${rescueId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                status: 'assigned', // 救助申请表可能有assigned状态
                assigned_to: assignMember,
                feedback: assignNotes || '任务已分配'
            })
        });

        if (!updateRescueResponse.ok) {
            const errorData = await updateRescueResponse.json();
            throw new Error(errorData.message || '更新救助申请状态失败');
        }

        // 2. 创建对应的任务
        const rescueResponse = await fetch(`/api/rescue-applications/${rescueId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const rescueData = await rescueResponse.json();
        const rescue = rescueData.code === 200 ? rescueData.data : rescueData;

        // 创建任务数据 - 适配数据库
        const taskData = {
            title: `救助任务：${rescue.cat_name || '流浪猫'}`,
            description: `地点：${rescue.location}\n情况：${rescue.situation}\n备注：${assignNotes}`,
            assigned_to: assignMember,
            rescue_id: rescueId,
            task_type: 'rescue', // 数据库支持的类型
            priority: rescue.urgency_level || 'medium',
            status: 'pending' // 任务表中用pending表示已分配
        };

        const createTaskResponse = await fetch('/api/tasks', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(taskData)
        });

        if (!createTaskResponse.ok) {
            const errorData = await createTaskResponse.json();
            throw new Error(errorData.message || '创建任务失败');
        }

        closeModal('assignRescueModal');
        alert('任务分配成功！');

        // 刷新相关页面
        if (typeof loadRescueTasksData === 'function') {
            loadRescueTasksData();
        }
        if (typeof loadTasks === 'function') {
            loadTasks();
        }

    } catch (error) {
        console.error('分配任务失败:', error);
        alert('分配任务失败: ' + error.message);
    }
}
// 打开分配普通任务模态框
// 修改后的 openAssignTaskModal 函数
// 修改后的 openAssignTaskModal 函数
async function openAssignTaskModal(rescueId = null) {
    try {
        console.log('打开分配任务模态框');

        // 检查是否已存在模态框
        let modal = document.getElementById('assignTaskModal');
        if (modal) {
            modal.style.display = 'block';
            document.body.style.overflow = 'hidden';
            return;
        }

        console.log('开始获取队员...');
        const members = await getAvailableMembers();

        console.log(`获取到 ${members.length} 名队员`);

        if (members.length === 0) {
            alert('暂时没有可分配的队员，请先添加队员或检查队员状态');
            return;
        }

        // 生成队员选项
        let membersOptions = '<option value="">请选择队员</option>';
        members.forEach(member => {
            const displayName = member.real_name || member.username || `用户${member.id}`;
            const roleText = member.role === 'team_leader' ? '队长' : '队员';
            membersOptions += `<option value="${member.id}">${displayName} (${roleText})</option>`;
        });

        // 创建模态框
        modal = document.createElement('div');
        modal.id = 'assignTaskModal';
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h3 class="modal-title">分配任务</h3>
                    <button class="modal-close" onclick="closeAssignTaskModal()">×</button>
                </div>
                <div class="modal-body">
                    <form id="assignTaskForm">
                        <div class="form-group">
                            <label for="taskTitle">任务标题 *</label>
                            <input type="text" id="taskTitle" class="form-control" required>
                        </div>
                        <div class="form-group">
                            <label for="taskDescription">任务描述</label>
                            <textarea id="taskDescription" class="form-control" rows="3" placeholder="请详细描述任务内容..."></textarea>
                        </div>
                        <div class="form-row">
                            <div class="form-group col-md-6">
                                <label for="taskType">任务类型 *</label>
                                <select id="taskType" class="form-control" required>
                                    <option value="rescue">救助</option>
                                    <option value="feed">喂养</option>
                                    <option value="medical">医疗护理</option>
                                    <option value="other">其他</option>
                                </select>
                            </div>
                            <div class="form-group col-md-6">
                                <label for="taskPriority">优先级</label>
                                <select id="taskPriority" class="form-control">
                                    <option value="high">高</option>
                                    <option value="medium" selected>中</option>
                                    <option value="low">低</option>
                                </select>
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group col-md-6">
                                <label for="assignedTo">分配给 *</label>
                                <select id="assignedTo" class="form-control" required>
                                    ${membersOptions}
                                </select>
                            </div>
                            <div class="form-group col-md-6">
                                <label for="dueDate">截止时间</label>
                                <input type="date" id="dueDate" class="form-control">
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" onclick="closeAssignTaskModal()">取消</button>
                            <button type="submit" class="btn btn-primary">分配任务</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // 绑定表单提交事件
        modal.querySelector('#assignTaskForm').onsubmit = async function (e) {
            e.preventDefault();
            await createTask();
        };

        // 显示模态框
        modal.style.display = 'block';
        document.body.style.overflow = 'hidden';

    } catch (error) {
        console.error('打开任务模态框失败:', error);
        alert('打开任务模态框失败: ' + error.message);
    }
}



// 关闭分配任务模态框
function closeAssignTaskModal() {
    const modal = document.getElementById('assignTaskModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = 'auto';
    }
}
// 创建普通任务
// 修改后的 createTask 函数
// 修改后的 createTask 函数
// 确保 createTask 函数能正确创建任务

// 修改 createTask 函数，使用现有模态框的数据
async function createTask() {
    try {
        console.log('🔄 开始创建任务...');

        // 获取表单数据
        const taskTitle = document.getElementById('taskTitle').value.trim();
        const taskDescription = document.getElementById('taskDescription').value.trim();
        const assignedTo = document.getElementById('assignedTo').value;
        const taskType = document.getElementById('taskType').value;
        const taskPriority = document.getElementById('taskPriority').value;
        const dueDate = document.getElementById('dueDate').value;

        console.log('📝 表单数据:', {
            title: taskTitle,
            assigned_to: assignedTo,
            task_type: taskType,
            priority: taskPriority,
            due_date: dueDate
        });

        // 验证必填字段
        if (!taskTitle) {
            alert('请填写任务标题');
            return;
        }

        if (!assignedTo) {
            alert('请选择执行队员');
            return;
        }

        if (!taskType) {
            alert('请选择任务类型');
            return;
        }

        // 获取当前用户（队长）作为分配人
        if (!currentUser || !currentUser.id) {
            alert('无法获取当前用户信息');
            return;
        }

        // 构建任务数据
        const taskData = {
            title: taskTitle,
            description: taskDescription || '',
            assigned_by: currentUser.id,           // 队长ID
            assigned_to: parseInt(assignedTo),     // 执行队员ID
            task_type: mapTaskTypeToDB(taskType),  // 映射到数据库类型
            priority: taskPriority || 'medium',
            status: 'pending'                      // 初始状态
        };

        // 🔥 关键：如果提供了截止日期，确保格式正确
        if (dueDate) {
            // 如果是日期选择器的值，格式化为 YYYY-MM-DD
            taskData.due_date = dueDate;
        }

        console.log('📤 发送数据:', taskData);

        // 🔥 使用 authFetch
        const response = await authFetch('/api/tasks', {
            method: 'POST',
            body: JSON.stringify(taskData)
        });

        console.log('📥 响应状态:', response.status);

        // 读取响应
        const responseText = await response.text();
        console.log('📥 响应文本:', responseText);

        let result;
        try {
            result = JSON.parse(responseText);
        } catch (e) {
            console.error('❌ JSON解析失败:', e);
            alert('服务器响应格式错误');
            return;
        }

        console.log('📊 解析结果:', result);

        if (response.ok && result.code === 200) {
            alert('✅ 任务创建成功！');

            // 关闭模态框
            closeModal('assignTaskModal');

            // 重置表单
            document.getElementById('assignTaskForm').reset();

            // 刷新任务列表
            if (typeof loadMemberTasks === 'function') {
                setTimeout(() => {
                    loadMemberTasks();
                }, 500);
            }

        } else {
            alert('❌ 创建失败: ' + (result.message || '未知错误'));
        }

    } catch (error) {
        console.error('❌ 创建任务失败:', error);
        alert('创建任务失败: ' + error.message);
    }
}
// 刷新任务列表
async function refreshTaskList() {
    try {
        console.log('刷新任务列表...');

        // 重新加载任务列表
        if (typeof loadMemberTasks === 'function') {
            await loadMemberTasks();
        }

        // 同时更新救助任务列表（如果有救助相关的任务）
        if (typeof loadRescueTasksData === 'function') {
            loadRescueTasksData();
        }

        console.log('任务列表刷新完成');

    } catch (error) {
        console.error('刷新任务列表失败:', error);
    }
}


// 修改 openAssignTaskModal 函数，确保它正确调用 getAvailableMembers

async function openAssignTaskModal() {
    try {
        console.log('打开分配任务模态框...');

        // 首先打开模态框
        openModal('assignTaskModal');

        // 然后异步加载队员列表
        await loadMembersForTask();

        // 设置默认截止时间为3天后
        const defaultDueDate = new Date();
        defaultDueDate.setDate(defaultDueDate.getDate() + 3);
        document.getElementById('dueDate').value = defaultDueDate.toISOString().split('T')[0];

        console.log('模态框准备完成');

    } catch (error) {
        console.error('打开任务模态框失败:', error);
        alert('打开任务模态框失败: ' + error.message);
    }
}

// 加载队员列表到选择框
async function loadMembersForTask() {
    try {
        console.log('🔄 加载队员列表...');

        const selectElement = document.getElementById('assignedTo');
        if (!selectElement) return;

        // 显示加载状态
        selectElement.innerHTML = '<option value="">加载中...</option>';
        selectElement.disabled = true;

        // 🔥 使用 authFetch
        const response = await authFetch('/api/users?role=team_member&status=active');

        if (!response.ok) {
            console.error('❌ 获取队员失败');
            selectElement.innerHTML = '<option value="">加载失败</option>';
            return;
        }

        const data = await response.json();
        console.log('📊 队员数据:', data);

        // 解析队员数据
        let members = [];
        if (data.code === 200) {
            if (data.data && Array.isArray(data.data)) {
                members = data.data;
            } else if (data.data && data.data.list && Array.isArray(data.data.list)) {
                members = data.data.list;
            } else if (Array.isArray(data.list)) {
                members = data.list;
            }
        }

        console.log(`📊 获取到 ${members.length} 名队员`);

        // 更新选择框
        selectElement.innerHTML = '<option value="">请选择队员</option>';

        if (members.length === 0) {
            selectElement.innerHTML = '<option value="">暂无可用队员</option>';
            return;
        }

        // 添加队员选项
        members.forEach(member => {
            const displayName = member.real_name || member.username || `队员${member.id}`;
            const option = document.createElement('option');
            option.value = member.id;
            option.textContent = `${displayName} (${getRoleName(member.role)})`;
            selectElement.appendChild(option);
        });

        selectElement.disabled = false;

    } catch (error) {
        console.error('❌ 加载队员列表失败:', error);
        const selectElement = document.getElementById('assignedTo');
        if (selectElement) {
            selectElement.innerHTML = '<option value="">加载失败</option>';
        }
    }
}

// 任务类型映射函数（前端 -> 数据库）
function mapTaskTypeToDB(frontendType) {
    const typeMap = {
        'rescue': 'rescue',      // 救助
        'feed': 'feed',          // 喂养
        'care': 'medical',       // 护理 -> 医疗
        'vaccine': 'medical',    // 疫苗接种 -> 医疗
        'medical': 'medical'     // 医疗
    };
    return typeMap[frontendType] || 'other';
}

// 逆映射（数据库 -> 前端显示）
function mapTaskTypeFromDB(dbType) {
    const typeMap = {
        'rescue': '救助',
        'feed': '喂养',
        'medical': '医疗护理',  // 包括care和vaccine
        'other': '其他'
    };
    return typeMap[dbType] || dbType;
}

// 可选：如果需要在分配任务时关联猫咪

async function loadCatsForTask() {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch('/api/cats?limit=50', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) return;

        const data = await response.json();
        let cats = [];

        if (data.code === 200) {
            cats = data.data?.list || data.data || [];
        }

        const catSelect = document.getElementById('catId');
        if (catSelect) {
            cats.forEach(cat => {
                const option = document.createElement('option');
                option.value = cat.id;
                option.textContent = `${cat.name || '未命名猫咪'} (#${cat.id})`;
                catSelect.appendChild(option);
            });
        }

    } catch (error) {
        console.warn('加载猫咪列表失败:', error);
    }
}

// 加载任务列表
// 修改后的 loadTasks 函数
// 修复后的 loadTasks 函数
async function loadTasks() {
    try {
        console.log('加载任务列表...');

        const token = localStorage.getItem('token');
        if (!token) {
            console.error('未登录');
            showError('未登录，请重新登录');
            return;
        }

        const taskTypeFilter = document.getElementById('taskTypeFilter')?.value || '';
        const taskStatusFilter = document.getElementById('taskStatusFilter')?.value || '';

        let url = '/api/tasks?';
        const params = [];

        if (taskTypeFilter) {
            params.push(`task_type=${taskTypeFilter}`);
        }

        if (taskStatusFilter) {
            let dbStatus = taskStatusFilter;
            if (taskStatusFilter === 'assigned') {
                dbStatus = 'pending';
            }
            params.push(`status=${dbStatus}`);
        }

        if (params.length > 0) {
            url += params.join('&');
        }

        console.log('请求URL:', url);

        const response = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${token}`,  // 确保这里有token
                'Content-Type': 'application/json'
            }
        });

        console.log('任务列表响应状态:', response.status);

        if (!response.ok) {
            throw new Error(`获取任务列表失败: ${response.status}`);
        }

        const data = await response.json();
        console.log('任务列表数据:', data);

        const tasks = data.code === 200 ? (data.data?.list || []) : [];

        renderTasksTable(tasks);

    } catch (error) {
        console.error('加载任务失败:', error);
        const tbody = document.getElementById('tasksTableBody');
        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center">加载失败: ${error.message}</td>
                </tr>
            `;
        }
    }
}

// 从救助创建任务
async function createTaskFromRescue(rescueId, assignedTo, notes) {
    try {
        // 先获取救助信息
        const rescueResponse = await authFetch(`/api/rescue-applications/${rescueId}`);

        if (!rescueResponse.ok) return;

        const rescueData = await rescueResponse.json();
        const rescue = rescueData.data || rescueData;

        // 创建任务
        const taskResponse = await authFetch('/api/tasks', {
            method: 'POST',
            body: JSON.stringify({
                title: `救助任务: ${rescue.cat_name || '猫咪'}`,
                description: `位置: ${rescue.location}\n情况: ${rescue.situation || '无描述'}\n分配说明: ${notes || '无'}`,
                task_type: 'rescue',
                priority: rescue.urgency_level,
                assigned_to: assignedTo,
                rescue_id: rescueId,
                due_date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] // 3天后
            })
        });

        if (!taskResponse.ok) {
            console.warn('创建任务记录失败');
        }
    } catch (error) {
        console.error('创建任务失败:', error);
    }
}

// 打开更新状态模态框
async function openUpdateRescueStatusModal(rescueId) {
    const modalId = 'updateRescueStatusModal';
    let modal = document.getElementById(modalId);

    if (!modal) {
        modal = document.createElement('div');
        modal.id = modalId;
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3 class="modal-title">更新救助状态</h3>
                    <button class="modal-close" onclick="closeModal('${modalId}')">×</button>
                </div>
                <div class="modal-body">
                    <form id="updateRescueStatusForm">
                        <input type="hidden" id="updateRescueId">
                        <div class="form-group">
                            <label for="newRescueStatus">新状态 *</label>
                            <select id="newRescueStatus" class="form-control" required>
                                <option value="">请选择</option>
                                <option value="processing">处理中</option>
                                <option value="assigned">已分配</option>
                                <option value="completed">已完成</option>
                                <option value="rejected">已拒绝</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="statusFeedback">处理反馈 *</label>
                            <textarea id="statusFeedback" class="form-control" rows="4" required placeholder="请填写处理情况说明..."></textarea>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" onclick="closeModal('${modalId}')">取消</button>
                            <button type="submit" class="btn btn-primary">更新状态</button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        // 绑定表单提交事件
        document.getElementById('updateRescueStatusForm').addEventListener('submit', async function (e) {
            e.preventDefault();
            await updateRescueStatus();
        });
    }

    // 设置救助ID
    document.getElementById('updateRescueId').value = rescueId;

    // 显示模态框
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
}

// 更新救助状态
async function updateRescueStatus() {
    const rescueId = document.getElementById('updateRescueId').value;
    const newStatus = document.getElementById('newRescueStatus').value;
    const feedback = document.getElementById('statusFeedback').value;

    if (!newStatus || !feedback) {
        alert('请选择状态并填写处理反馈');
        return;
    }

    try {
        const response = await authFetch(`/api/rescue-applications/${rescueId}/status`, {
            method: 'PUT',
            body: JSON.stringify({
                status: newStatus,
                feedback: feedback
            })
        });

        if (response.ok) {
            const data = await response.json();
            if (data.code === 200) {
                alert('状态更新成功！');
                closeModal('updateRescueStatusModal');

                // 重新加载数据
                loadRescueTasks();
            } else {
                alert('更新状态失败: ' + (data.message || '未知错误'));
            }
        } else {
            const data = await response.json();
            alert('更新状态失败: ' + (data.message || '未知错误'));
        }
    } catch (error) {
        console.error('更新状态失败:', error);
        alert('更新状态失败: ' + error.message);
    }
}

// 筛选救助任务
function filterRescueTasks() {
    const statusFilter = document.getElementById('rescueStatusFilter')?.value;
    const urgencyFilter = document.getElementById('rescueUrgencyFilter')?.value;

    let filtered = currentRescueTasks;

    if (statusFilter) {
        filtered = filtered.filter(rescue => rescue.status === statusFilter);
    }

    if (urgencyFilter) {
        filtered = filtered.filter(rescue => rescue.urgency_level === urgencyFilter);
    }

    renderRescueTasksTable(filtered);
}

// 更新救助统计（用于工作台）
function updateRescueStats() {
    const pendingCount = currentRescueTasks.filter(task => task.status === 'pending').length;

    // 更新仪表板统计
    document.getElementById('pendingRescueCount').textContent = pendingCount;
    document.getElementById('pendingRescueBadge').textContent = pendingCount;

    // 更新工作台最近救助列表
    const recentTasks = currentRescueTasks.slice(0, 5); // 只取最近5条
    updateRecentRescueTable(recentTasks);
}

// 更新最近救助表格
function updateRecentRescueTable(tasks) {
    const tableBody = document.getElementById('recentRescueTableBody');
    if (!tableBody || !tasks) return;

    tableBody.innerHTML = '';

    tasks.forEach(task => {
        const urgencyText = {
            'high': '<span class="badge badge-danger">紧急</span>',
            'medium': '<span class="badge badge-warning">普通</span>',
            'low': '<span class="badge badge-secondary">较低</span>'
        }[task.urgency_level] || '未知';

        const statusText = {
            'pending': '待处理',
            'processing': '处理中',
            'assigned': '已分配',
            'completed': '已完成',
            'rejected': '已拒绝'
        }[task.status] || task.status || '未知';

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${task.id}</td>
            <td>${task.user_name || task.user?.real_name || task.user?.username || '匿名用户'}</td>
            <td>${task.cat_name || (task.cat_description?.substring(0, 30) || task.situation?.substring(0, 30) || '未描述')}...</td>
            <td>${task.location || '未知'}</td>
            <td>${urgencyText}</td>
            <td>
                <span class="status-badge ${task.status === 'pending' ? 'status-pending' :
                task.status === 'completed' ? 'status-active' :
                    'status-processing'}">
                    ${statusText}
                </span>
            </td>
            <td>
                <button class="btn btn-secondary btn-sm" onclick="viewRescueDetailModal(${task.id})">查看</button>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

// 辅助函数：查看大图
function viewImage(src) {
    const overlay = document.createElement('div');
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.8);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 9999;
        cursor: pointer;
    `;

    const img = document.createElement('img');
    img.src = src;
    img.style.cssText = `
        max-width: 90%;
        max-height: 90%;
        object-fit: contain;
    `;

    overlay.appendChild(img);
    overlay.onclick = () => document.body.removeChild(overlay);
    document.body.appendChild(overlay);
}


// 6. 领养审核功能


// 在服务器端添加这个中间件
function requireTeamLeader(req, res, next) {
    const user = req.user;

    if (!user) {
        return res.status(401).json({ code: 401, message: '未授权' });
    }

    // 允许队长和管理员
    if (user.role === 'team_leader' || user.role === 'admin') {
        next();
    } else {
        return res.status(403).json({
            code: 403,
            message: '权限不足：需要队长或管理员权限'
        });
    }
}

async function loadAdoptionReviews() {
    console.log('开始加载领养申请数据...');

    try {
        const response = await authFetch('/api/adoption-applications?limit=50');

        if (!response.ok) {
            const errorData = await response.json();
            console.error('加载领养申请失败:', errorData);
            currentAdoptions = [];
            renderAdoptionsTable(currentAdoptions);
            return;
        }

        const data = await response.json();

        if (data.code === 200) {
            currentAdoptions = data.data?.list || [];
            console.log('获取到领养申请数据:', currentAdoptions.length, '条');

            // 🔥 新增：为每个申请获取用户手机号
            await loadUserPhonesForAdoptions(currentAdoptions);

            // 更新统计
            const pendingCount = currentAdoptions.filter(app => app.status === 'pending').length;
            updateBadge('pendingAdoptionBadge', pendingCount);

            // 如果需要在统计卡片显示，也更新那里
            const pendingCountElement = document.getElementById('pendingAdoptionCount');
            if (pendingCountElement) {
                pendingCountElement.textContent = pendingCount;
            }

            renderAdoptionsTable(currentAdoptions);
        } else {
            console.error('API返回错误:', data.message);
            currentAdoptions = [];
            renderAdoptionsTable(currentAdoptions);
        }

    } catch (error) {
        console.error('加载领养申请失败:', error);
        currentAdoptions = [];
        renderAdoptionsTable(currentAdoptions);
    }
}

// 为领养申请获取用户手机号
async function loadUserPhonesForAdoptions(adoptions) {
    try {
        console.log('开始获取用户手机号...');

        // 收集所有不重复的用户ID
        const userIds = [];
        const userIdMap = new Map(); // user_id -> adoption_index[]

        adoptions.forEach((adoption, index) => {
            const userId = adoption.user_id || (adoption.user && adoption.user.id);
            if (userId && !userIds.includes(userId)) {
                userIds.push(userId);
            }
            if (userId) {
                if (!userIdMap.has(userId)) {
                    userIdMap.set(userId, [index]);
                } else {
                    userIdMap.get(userId).push(index);
                }
            }
        });

        console.log('需要获取手机号的用户ID:', userIds);

        if (userIds.length === 0) {
            console.log('没有找到用户ID，跳过获取手机号');
            return;
        }

        // 批量获取用户信息
        const userPromises = userIds.map(async (userId) => {
            try {
                const userResponse = await authFetch(`/api/users/${userId}`);
                if (userResponse.ok) {
                    const userData = await userResponse.json();
                    if (userData.code === 200 && userData.data) {
                        return {
                            userId,
                            phone: userData.data.phone || '未提供'
                        };
                    }
                }
            } catch (error) {
                console.error(`获取用户 ${userId} 信息失败:`, error);
            }
            return {
                userId,
                phone: '获取失败'
            };
        });

        // 等待所有用户信息获取完成
        const userResults = await Promise.all(userPromises);

        // 将手机号设置到对应的领养申请中
        userResults.forEach(result => {
            if (userIdMap.has(result.userId)) {
                const adoptionIndices = userIdMap.get(result.userId);
                adoptionIndices.forEach(index => {
                    // 在领养申请对象中添加手机号字段
                    adoptions[index].user_phone = result.phone;
                });
            }
        });

        console.log('用户手机号获取完成');

    } catch (error) {
        console.error('获取用户手机号失败:', error);
    }
}
// 渲染领养申请表格
// 渲染领养申请表格 - 带调试信息的版本
// 渲染领养申请表格 - 修复版
function renderAdoptionsTable(applications) {
    const tableBody = document.getElementById('adoptionReviewTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    if (!applications || applications.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="11" style="text-align: center; padding: 40px 20px; color: #666;">
                    <div style="font-size: 48px; margin-bottom: 20px; opacity: 0.3;">📋</div>
                    <h4 style="margin-bottom: 10px;">暂无领养申请</h4>
                    <p>当前没有待处理的领养申请</p>
                </td>
            </tr>
        `;
        return;
    }

    applications.forEach((application, index) => {
        // 🔥 调试：打印第一个申请的所有字段
        if (index === 0) {
            console.log('第一个申请的所有字段:', Object.keys(application));
            console.log('第一个申请的完整数据:', JSON.stringify(application, null, 2));
        }

        // 获取猫咪名称
        let catName = '';
        if (application.cat_name) {
            catName = application.cat_name;
        } else if (application.cat && application.cat.name) {
            catName = application.cat.name;
        } else if (application.catName) {
            catName = application.catName;
        } else {
            catName = '未知猫咪';
        }

        // 获取申请人姓名
        let applicantName = '';
        if (application.applicant_name) {
            applicantName = application.applicant_name;
        } else if (application.user_name) {
            applicantName = application.user_name;
        } else if (application.real_name) {
            applicantName = application.real_name;
        } else if (application.user && application.user.real_name) {
            applicantName = application.user.real_name;
        } else if (application.applicantName) {
            applicantName = application.applicantName;
        } else {
            applicantName = `用户${application.user_id || '未知'}`;
        }

        // 🔥 修复：获取手机号（使用你原来的逻辑）
        let applicantPhone = '';
        if (application.user_phone) {  // 先检查我们添加的字段
            applicantPhone = application.user_phone;
        } else if (application.applicant_phone) {
            applicantPhone = application.applicant_phone;
        } else if (application.phone) {
            applicantPhone = application.phone;
        } else if (application.user && application.user.phone) {
            applicantPhone = application.user.phone;
        } else if (application.applicantPhone) {
            applicantPhone = application.applicantPhone;
        } else {
            applicantPhone = '未提供';
        }

        // 获取审核人姓名
        let reviewerName = '';
        if (application.reviewer_name) {
            reviewerName = application.reviewer_name;
        } else if (application.reviewed_by_name) {
            reviewerName = application.reviewed_by_name;
        } else if (application.reviewerName) {
            reviewerName = application.reviewerName;
        } else {
            reviewerName = '未审核';
        }

        // 确保所有值都是字符串
        catName = String(catName || '');
        applicantName = String(applicantName || '');
        applicantPhone = String(applicantPhone || '');
        reviewerName = String(reviewerName || '');

        // 格式化时间
        let applyTime = '未知时间';
        if (application.created_at) {
            try {
                applyTime = new Date(application.created_at).toLocaleString('zh-CN');
            } catch (e) {
                applyTime = application.created_at;
            }
        } else if (application.createdAt) {
            try {
                applyTime = new Date(application.createdAt).toLocaleString('zh-CN');
            } catch (e) {
                applyTime = application.createdAt;
            }
        }

        // 状态徽章
        const status = application.status || 'pending';
        const statusClass = `status-${status}`;
        const statusText = getAdoptionStatusText(status);

        // 处理文本长度
        const applicationText = application.application_text || application.applicationText || '';
        const livingConditions = application.living_conditions || application.livingConditions || '';
        const experience = application.experience || '';

        const livingText = livingConditions ?
            (livingConditions.length > 50 ?
                livingConditions.substring(0, 50) + '...' :
                livingConditions) : '未提供';

        const experienceText = experience ?
            (experience.length > 50 ?
                experience.substring(0, 50) + '...' :
                experience) : '未提供';

        const reasonText = applicationText ?
            (applicationText.length > 50 ?
                applicationText.substring(0, 50) + '...' :
                applicationText) : '未提供';

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${application.id || index + 1}</td>
            <td>${applicantName}</td>
            <td>
                <div style="display: flex; align-items: center; gap: 5px;">
                    <span class="phone-number" style="font-family: monospace; font-size: 14px;">
                        ${applicantPhone}
                    </span>
                    ${applicantPhone !== '未提供' && applicantPhone !== '获取失败' ?
                `<button class="btn-copy-phone" onclick="copyPhoneNumber('${applicantPhone}')" 
                                title="复制手机号"
                                style="background: #f0f0f0; 
                                       border: 1px solid #ddd; 
                                       border-radius: 3px; 
                                       padding: 2px 6px; 
                                       cursor: pointer; 
                                       font-size: 12px;
                                       margin-left: 5px;">
                            复制
                        </button>` :
                ''
            }
                </div>
            </td>
            <td>${catName}</td>
            <td>${applyTime}</td>
            <td class="text-truncate" title="${applicationText}">${reasonText}</td>
            <td class="text-truncate" title="${livingConditions}">${livingText}</td>
            <td class="text-truncate" title="${experience}">${experienceText}</td>
            <td>
                <span class="status-badge ${statusClass}">
                    ${statusText}
                </span>
            </td>
            <td>${reviewerName}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-secondary btn-sm" onclick="viewAdoptionDetail(${application.id})">
                        查看详情
                    </button>
                    ${status === 'pending' ? `
                        <button class="btn btn-primary btn-sm" onclick="startReviewAdoption(${application.id})">
                            开始审核
                        </button>
                    ` : ''}
                    ${status === 'reviewing' ? `
                        <button class="btn btn-success btn-sm" onclick="openReviewModal(${application.id})">
                            审核决定
                        </button>
                    ` : ''}
                </div>
            </td>
        `;
        tableBody.appendChild(row);
    });
}
// 复制手机号到剪贴板
function copyPhoneNumber(phone) {
    if (!phone || phone === '未提供' || phone === '获取失败') {
        return;
    }

    // 创建临时textarea
    const textArea = document.createElement('textarea');
    textArea.value = phone;
    textArea.style.position = 'fixed';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();

    try {
        const successful = document.execCommand('copy');
        if (successful) {
            // 显示复制成功提示
            showNotification('手机号已复制到剪贴板', 'success');
        } else {
            showNotification('复制失败，请手动复制', 'error');
        }
    } catch (err) {
        showNotification('复制失败，请手动复制', 'error');
    }

    document.body.removeChild(textArea);
}

// 显示通知（如果没有这个函数，可以用alert代替）
function showNotification(message, type = 'info') {
    if (typeof alert === 'function') {
        alert(message);
    }
    // 或者如果你有自己的通知组件，用那个
}
// 统一的审核函数
async function handleAdoptionReview(applicationId) {
    try {
        // 1. 获取申请详情
        const response = await authFetch(`/api/adoption-applications/${applicationId}`);

        if (!response.ok) {
            throw new Error('获取申请详情失败');
        }

        const data = await response.json();
        if (data.code !== 200) {
            throw new Error(data.message || '获取详情失败');
        }

        const application = data.data;

        // 2. 填充模态框
        await populateReviewModal(application);

        // 3. 显示模态框
        openModal('reviewAdoptionModal');

    } catch (error) {
        console.error('处理审核失败:', error);
        showError('处理审核失败: ' + error.message);
    }
}

// 填充模态框的函数
async function populateReviewModal(application) {
    console.log('填充审核模态框，申请数据:', application);

    // 1. 设置基础信息
    safeSetValue('reviewAdoptionId', application.id);
    safeSetText('adoptionIdDisplay', application.id || '-');

    // 申请人信息
    safeSetText('adoptionApplicantDisplay',
        application.applicant_name ||
        application.user_name ||
        application.user?.real_name ||
        `用户${application.user_id}`);

    safeSetText('adoptionPhoneDisplay',
        application.applicant_phone ||
        application.user_phone ||
        '未提供');

    safeSetText('adoptionEmailDisplay',
        application.applicant_email ||
        application.user_email ||
        '未提供');

    safeSetText('adoptionTimeDisplay',
        application.created_at ?
            new Date(application.created_at).toLocaleString('zh-CN') :
            '未知时间');

    // 申请状态
    const statusText = getAdoptionStatusText(application.status);
    safeSetText('adoptionStatusDisplay', statusText);

    // 2. 猫咪信息
    safeSetText('adoptionCatDisplay',
        application.cat_name ||
        application.cat?.name ||
        `猫咪${application.cat_id}`);

    safeSetText('catColorDisplay',
        application.cat_color ||
        application.cat?.color ||
        '未知');

    safeSetText('catAgeDisplay',
        application.cat_age ||
        application.cat?.age ||
        '未知');

    safeSetText('catHealthDisplay',
        application.health_status ||
        application.cat?.health_status ||
        '未知');

    safeSetText('catGenderDisplay',
        getGenderText(application.cat_gender || application.cat?.gender) ||
        '未知');

    // 猫咪描述（来自cats表）
    safeSetText('catDescriptionDisplay',
        application.cat_description ||
        application.cat?.description ||
        '暂无描述');

    // 3. 申请详情（来自adoption_applications表）
    // 申请理由
    safeSetText('applicationTextDisplay',
        application.application_text ||
        '未填写申请理由');

    // 居住条件
    safeSetText('livingConditionsDisplay',
        application.living_conditions ||
        '未提供居住条件信息');

    // 养宠经验
    safeSetText('experienceDisplay',
        application.experience ||
        '未提供养宠经验');

    // 4. 证明材料处理
    const proofContainer = document.getElementById('proofPhotosContainer');
    if (proofContainer) {
        proofContainer.innerHTML = ''; // 清空

        if (application.proof_photos) {
            try {
                const proofPhotos = typeof application.proof_photos === 'string' ?
                    JSON.parse(application.proof_photos) : application.proof_photos;

                if (Array.isArray(proofPhotos) && proofPhotos.length > 0) {
                    let photosHTML = `<div class="proof-photos-section">`;
                    photosHTML += `<h5>证明材料 (${proofPhotos.length}张)</h5>`;
                    photosHTML += `<div class="proof-photos-grid">`;

                    proofPhotos.forEach((photo, index) => {
                        if (photo && typeof photo === 'string' && photo.trim() !== '') {
                            photosHTML += `
                                <div class="proof-photo-item" onclick="previewProofPhoto('${photo}', ${index})">
                                    <img src="${photo}" alt="证明材料 ${index + 1}">
                                    <div class="photo-number">${index + 1}</div>
                                </div>
                            `;
                        }
                    });

                    photosHTML += `</div></div>`;
                    proofContainer.innerHTML = photosHTML;
                } else {
                    proofContainer.innerHTML = '<div class="no-proof">无证明材料</div>';
                }
            } catch (e) {
                console.error('解析证明材料失败:', e);
                proofContainer.innerHTML = '<div class="proof-error">证明材料格式错误</div>';
            }
        } else {
            proofContainer.innerHTML = '<div class="no-proof">无证明材料</div>';
        }
    }

    // 5. 审核信息（如果已审核）
    const reviewInfoDiv = document.getElementById('reviewInfoDisplay');
    if (reviewInfoDiv) {
        if (application.status === 'approved' || application.status === 'rejected') {
            let reviewInfoHTML = `<div class="review-info-card" style="margin-top: 20px; padding: 15px; background: #f8f9fa; border-radius: 8px;">`;
            reviewInfoHTML += `<h5 style="margin-bottom: 15px; color: #333;">审核信息</h5>`;
            reviewInfoHTML += `<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px;">`;

            // 审核结果
            reviewInfoHTML += `<div style="display: flex; align-items: center;">
                <span style="font-weight: 600; margin-right: 8px; color: #666;">审核结果：</span>
                <span style="color: ${application.status === 'approved' ? '#28a745' : '#dc3545'}; font-weight: 600;">
                    ${statusText}
                </span>
            </div>`;

            // 审核人
            if (application.reviewer_name) {
                reviewInfoHTML += `<div style="display: flex; align-items: center;">
                    <span style="font-weight: 600; margin-right: 8px; color: #666;">审核人：</span>
                    <span>${application.reviewer_name}</span>
                </div>`;
            }

            // 审核时间
            if (application.review_date) {
                reviewInfoHTML += `<div style="display: flex; align-items: center;">
                    <span style="font-weight: 600; margin-right: 8px; color: #666;">审核时间：</span>
                    <span>${new Date(application.review_date).toLocaleString('zh-CN')}</span>
                </div>`;
            }

            // 审核意见
            if (application.review_feedback) {
                reviewInfoHTML += `</div>`;
                reviewInfoHTML += `<div style="margin-top: 15px;">
                    <div style="font-weight: 600; margin-bottom: 8px; color: #666;">审核意见：</div>
                    <div style="padding: 12px; background: white; border-radius: 4px; border-left: 4px solid #007bff;">
                        ${application.review_feedback}
                    </div>
                </div>`;
            } else {
                reviewInfoHTML += `</div>`;
            }

            reviewInfoHTML += `</div>`;
            reviewInfoDiv.innerHTML = reviewInfoHTML;
        } else {
            // 清空审核信息显示
            reviewInfoDiv.innerHTML = '';
        }
    }

    // 6. 根据状态控制审核表单显示
    const reviewFormSection = document.getElementById('reviewFormSection');
    if (reviewFormSection) {
        if (application.status === 'pending' || application.status === 'reviewing') {
            reviewFormSection.style.display = 'block';

            // 设置审核人显示
            const reviewerDisplay = document.getElementById('reviewerDisplay');
            if (reviewerDisplay) {
                // 这里可以获取当前登录用户信息
                const currentUser = getCurrentUser();
                if (currentUser && currentUser.real_name) {
                    reviewerDisplay.value = currentUser.real_name;
                } else {
                    reviewerDisplay.value = '当前登录队长';
                }
            }

            // 重置表单
            const reviewDecision = document.getElementById('reviewDecision');
            const reviewFeedback = document.getElementById('reviewFeedback');
            if (reviewDecision) reviewDecision.value = '';
            if (reviewFeedback) reviewFeedback.value = '';
        } else {
            reviewFormSection.style.display = 'none';
        }
    }

    // 7. 添加CSS样式
    addProofPhotosStyles();
}

// 辅助函数：获取性别文本
function getGenderText(gender) {
    const genderMap = {
        'male': '公猫',
        'female': '母猫',
        'unknown': '未知'
    };
    return genderMap[gender] || gender;
}

// 辅助函数：添加证明材料样式
function addProofPhotosStyles() {
    // 如果样式还没添加，动态添加
    if (!document.getElementById('proof-photos-styles')) {
        const style = document.createElement('style');
        style.id = 'proof-photos-styles';
        style.textContent = `
            .proof-photos-section {
                margin: 15px 0;
            }
            .proof-photos-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
                gap: 10px;
                margin-top: 10px;
            }
            .proof-photo-item {
                position: relative;
                cursor: pointer;
                border-radius: 4px;
                overflow: hidden;
                transition: transform 0.3s ease;
                border: 2px solid #eee;
            }
            .proof-photo-item:hover {
                transform: scale(1.05);
                border-color: #007bff;
            }
            .proof-photo-item img {
                width: 100%;
                height: 100px;
                object-fit: cover;
            }
            .photo-number {
                position: absolute;
                top: 5px;
                right: 5px;
                background: rgba(0, 0, 0, 0.7);
                color: white;
                width: 20px;
                height: 20px;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 12px;
            }
            .no-proof {
                color: #999;
                padding: 10px;
                text-align: center;
            }
            .proof-error {
                color: #dc3545;
                padding: 10px;
                text-align: center;
            }
            .review-info-card {
                margin-top: 20px;
                padding: 15px;
                background: #f8f9fa;
                border-radius: 8px;
            }
        `;
        document.head.appendChild(style);
    }
}

// 预览证明材料照片
function previewProofPhoto(photoUrl, index) {
    const overlay = document.createElement('div');
    overlay.className = 'image-preview-overlay';
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0,0,0,0.9);
        z-index: 9999;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-direction: column;
    `;

    overlay.innerHTML = `
        <div style="position: absolute; top: 20px; right: 20px;">
            <button onclick="closeProofPreview()" 
                style="background: #f44336; color: white; border: none; 
                       padding: 10px 20px; border-radius: 4px; cursor: pointer;">
                关闭
            </button>
        </div>
        <img src="${photoUrl}" alt="证明材料" 
            style="max-width: 90%; max-height: 80%; object-fit: contain;">
        <div style="color: white; margin-top: 20px;">证明材料 ${index + 1}</div>
    `;

    document.body.appendChild(overlay);
}

// 关闭预览
function closeProofPreview() {
    const overlay = document.querySelector('.image-preview-overlay');
    if (overlay) {
        overlay.remove();
    }
}

// 辅助函数：获取当前用户信息
function getCurrentUser() {
    try {
        const userJson = localStorage.getItem('user');
        return userJson ? JSON.parse(userJson) : null;
    } catch (e) {
        console.error('获取用户信息失败:', e);
        return null;
    }
}
// 查看领养申请详情
async function viewAdoptionDetail(applicationId) {
    console.log('查看领养申请详情，ID:', applicationId);

    try {
        const response = await authFetch(`/api/adoption-applications/${applicationId}`);

        if (!response.ok) {
            throw new Error('获取详情失败');
        }

        const data = await response.json();

        if (data.code === 200) {
            const application = data.data;
            console.log('申请详情数据:', application);

            // 填充模态框
            showAdoptionDetailModal(application);
        } else {
            throw new Error(data.message || '获取详情失败');
        }

    } catch (error) {
        console.error('查看详情失败:', error);
        alert('查看详情失败: ' + error.message);
    }
}

// 显示申请详情模态框
function showAdoptionDetailModal(application) {
    console.log('显示申请详情:', application);

    // 修正字段映射
    // 后端返回的是 applicant_name，但前端期望的是 user_name
    const applicantName = application.applicant_name || application.user_name || application.nickname || '未知用户';
    const applicantPhone = application.applicant_phone || application.user_phone || '未提供';
    const applicantEmail = application.applicant_email || application.user_email || '未提供';
    const catName = application.cat_name || '未知猫咪';
    const catColor = application.cat_color || application.color || '未知';
    const catAge = application.cat_age || application.age || '未知';
    const catHealth = application.health_status || application.cat_health || '未知';

    // 1. 填充基本信息
    safeSetText('adoptionIdDisplay', application.id || '-');
    safeSetText('adoptionApplicantDisplay', applicantName);
    safeSetText('adoptionPhoneDisplay', applicantPhone);
    safeSetText('adoptionEmailDisplay', applicantEmail);
    safeSetText('adoptionTimeDisplay', application.created_at ?
        new Date(application.created_at).toLocaleString('zh-CN') : '未知');

    const statusText = getAdoptionStatusText(application.status);
    safeSetText('adoptionStatusDisplay', statusText);

    // 2. 填充猫咪信息
    safeSetText('adoptionCatDisplay', catName);
    safeSetText('catColorDisplay', catColor);
    safeSetText('catAgeDisplay', catAge);
    safeSetText('catHealthDisplay', catHealth);
    safeSetText('catStatusDisplay', getCatStatusText(application.cat_status || 'in_campus'));
    safeSetText('catDescriptionDisplay', application.cat_description || '无描述');

    // 3. 填充申请详情
    safeSetText('applicationTextDisplay', application.application_text || '未提供申请理由');
    safeSetText('livingConditionsDisplay', application.living_conditions || '未提供居住条件');
    safeSetText('experienceDisplay', application.experience || '未提供养宠经验');

    // 4. 处理证明材料
    const proofContainer = document.getElementById('proofPhotosContainer');
    if (application.proof_photos) {
        try {
            const proofPhotos = typeof application.proof_photos === 'string' ?
                JSON.parse(application.proof_photos) : application.proof_photos;

            if (Array.isArray(proofPhotos) && proofPhotos.length > 0) {
                let photosHTML = `<p>证明材料照片 (${proofPhotos.length}张)：</p>
                                 <div class="photo-preview-container">`;

                proofPhotos.forEach((photo, index) => {
                    photosHTML += `
                        <div class="photo-preview" onclick="previewPhoto('${photo}', ${index})">
                            <img src="${photo}" alt="证明材料 ${index + 1}">
                        </div>
                    `;
                });

                photosHTML += '</div>';
                proofContainer.innerHTML = photosHTML;
            } else {
                proofContainer.innerHTML = '<p style="color: #999;">无证明材料</p>';
            }
        } catch (e) {
            proofContainer.innerHTML = '<p style="color: #999;">证明材料格式错误</p>';
        }
    } else {
        proofContainer.innerHTML = '<p style="color: #999;">无证明材料</p>';
    }

    // 5. 根据状态控制审核表单的显示
    const reviewFormSection = document.getElementById('reviewFormSection');
    const submitReviewBtn = document.getElementById('submitReviewBtn');
    const reviewInfoDiv = document.getElementById('reviewInfoDisplay');

    // 显示审核信息（如果已审核）
    if (reviewInfoDiv) {
        if (application.status === 'approved' || application.status === 'rejected') {
            let reviewInfo = `<div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin-top: 15px;">`;
            reviewInfo += `<h5>审核信息</h5>`;
            reviewInfo += `<p><strong>审核结果：</strong><span class="${application.status === 'approved' ? 'text-success' : 'text-danger'}">${statusText}</span></p>`;

            if (application.reviewer_name) {
                reviewInfo += `<p><strong>审核人：</strong>${application.reviewer_name}</p>`;
            }
            if (application.review_date) {
                reviewInfo += `<p><strong>审核时间：</strong>${new Date(application.review_date).toLocaleString('zh-CN')}</p>`;
            }
            if (application.review_feedback) {
                reviewInfo += `<p><strong>审核意见：</strong>${application.review_feedback}</p>`;
            }
            reviewInfo += `</div>`;
            reviewInfoDiv.innerHTML = reviewInfo;
        } else {
            reviewInfoDiv.innerHTML = '';
        }
    }

    // 控制审核表单显示
    if (reviewFormSection && submitReviewBtn) {
        if (application.status === 'pending' || application.status === 'reviewing') {
            // 显示审核表单
            reviewFormSection.style.display = 'block';
            submitReviewBtn.style.display = 'inline-block';

            // 设置申请ID
            const reviewAdoptionId = document.getElementById('reviewAdoptionId');
            if (reviewAdoptionId) {
                reviewAdoptionId.value = application.id;
            }

            // 清空表单
            document.getElementById('reviewDecision').value = '';
            document.getElementById('reviewFeedback').value = '';
        } else {
            // 隐藏审核表单
            reviewFormSection.style.display = 'none';
            submitReviewBtn.style.display = 'none';
        }
    }

    // 6. 显示模态框
    openModal('reviewAdoptionModal');
}


// 开始审核申请
// 开始审核领养申请
async function startReviewAdoption(applicationId) {
    try {
        if (!confirm('确认开始审核这个领养申请吗？')) return;

        console.log('开始审核申请:', applicationId);

        const response = await authFetch(`/api/adoption-applications/${applicationId}/start-review`, {
            method: 'POST'
        });

        if (response.ok) {
            const data = await response.json();

            if (data.code === 200) {
                showSuccess('开始审核成功！');
                // 重新加载数据
                await loadAdoptionReviews();
            } else {
                throw new Error(data.message || '开始审核失败');
            }
        } else {
            const errorData = await response.json();
            throw new Error(errorData.message || '开始审核失败');
        }
    } catch (error) {
        console.error('开始审核失败:', error);
        showError('开始审核失败: ' + error.message);
    }
}
// 获取申请状态文本
// 获取申请状态文本
function getAdoptionStatusText(status) {
    const statusMap = {
        'pending': '待审核',
        'reviewing': '审核中',
        'approved': '已通过',
        'rejected': '已拒绝',
        'completed': '已完成',
        'canceled': '已取消'
    };
    return statusMap[status] || status || '未知';
}
// 获取猫咪状态文本
function getCatStatusText(status) {
    const statusMap = {
        'in_campus': '在校',
        'rescued': '已救助',
        'adopted': '已领养',
        'missing': '失踪',
        'passed_away': '已故'
    };
    return statusMap[status] || status;
}

// 预览照片
function previewPhoto(photoUrl, index) {
    // 收集所有照片URL
    const proofContainer = document.getElementById('proofPhotosContainer');
    const photoPreviews = proofContainer.querySelectorAll('.photo-preview img');
    const urls = Array.from(photoPreviews).map(img => img.src);

    if (urls.length > 0) {
        // 创建一个简单的图片预览
        const previewHTML = `
            <div class="image-preview-overlay" onclick="closeImagePreview()" 
                 style="position: fixed; top: 0; left: 0; right: 0; bottom: 0; 
                        background: rgba(0,0,0,0.9); z-index: 9999; 
                        display: flex; align-items: center; justify-content: center;">
                <img src="${photoUrl}" alt="预览图片" 
                     style="max-width: 90%; max-height: 90%; object-fit: contain;">
                <div style="position: absolute; top: 20px; right: 20px;">
                    <button onclick="closeImagePreview()" 
                            style="background: #f44336; color: white; border: none; 
                                   padding: 10px 20px; border-radius: 4px; cursor: pointer;">
                        关闭
                    </button>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', previewHTML);
    }
}

// 关闭图片预览
function closeImagePreview() {
    const overlay = document.querySelector('.image-preview-overlay');
    if (overlay) {
        overlay.remove();
    }
}

// 筛选领养申请
function filterAdoptions() {
    const statusFilter = document.getElementById('adoptionStatusFilter')?.value;

    const filtered = currentAdoptions.filter(app => {
        if (!statusFilter) return true;
        return app.status === statusFilter;
    });

    renderAdoptionsTable(filtered);
}

// 搜索领养申请
function searchAdoptions() {
    const searchTerm = document.getElementById('adoptionSearch')?.value.toLowerCase() || '';

    if (!searchTerm) {
        renderAdoptionsTable(currentAdoptions);
        return;
    }

    const filtered = currentAdoptions.filter(app => {
        const catName = (app.cat_name || '').toLowerCase();
        const userName = (app.user_name || '').toLowerCase();
        const userPhone = (app.user_phone || '').toLowerCase();
        const living = (app.living_conditions || '').toLowerCase();
        const experience = (app.experience || '').toLowerCase();

        return catName.includes(searchTerm) ||
            userName.includes(searchTerm) ||
            userPhone.includes(searchTerm) ||
            living.includes(searchTerm) ||
            experience.includes(searchTerm);
    });

    renderAdoptionsTable(filtered);
}



// 审核领养申请
async function reviewAdoption(adoptionId) {
    try {
        const response = await authFetch(`/api/adoption-applications/${adoptionId}`);
        if (!response.ok) throw new Error('加载失败');

        const data = await response.json();
        const adoption = data.data || adoption;

        // 填充模态框信息
        safeSetValue('reviewAdoptionId', adoption.id);
        safeSetText('adoptionIdDisplay', adoption.id);
        safeSetText('adoptionApplicantDisplay', adoption.user_name || adoption.user?.real_name || adoption.user?.username || '未知用户');
        safeSetText('adoptionCatDisplay', adoption.cat_name || adoption.cat?.name || '未知猫咪');
        safeSetText('adoptionTimeDisplay', new Date(adoption.created_at).toLocaleString());
        safeSetText('livingConditionsDisplay', adoption.living_conditions || '未提供');
        safeSetText('experienceDisplay', adoption.experience || '未提供');

        // 显示证明材料
        const proofPhotosElement = getElement('proofPhotosDisplay');
        if (adoption.proof_photos) {
            try {
                const photos = JSON.parse(adoption.proof_photos);
                if (Array.isArray(photos) && photos.length > 0) {
                    proofPhotosElement.innerHTML = `<div style="color: #666;">共有 ${photos.length} 张证明材料照片</div>`;
                } else {
                    proofPhotosElement.innerHTML = '<div style="color: #999;">无证明材料</div>';
                }
            } catch (e) {
                proofPhotosElement.innerHTML = '<div style="color: #999;">证明材料格式错误</div>';
            }
        } else {
            proofPhotosElement.innerHTML = '<div style="color: #999;">无证明材料</div>';
        }

        openModal('reviewAdoptionModal');

    } catch (error) {
        console.error('打开审核模态框失败:', error);
        alert('加载申请信息失败: ' + error.message);
    }
}



// 提交领养审核
async function submitAdoptionReview() {
    try {
        const adoptionId = document.getElementById('reviewAdoptionId').value;
        const decision = document.getElementById('reviewDecision').value;
        const feedback = document.getElementById('reviewFeedback').value;

        // 验证
        if (!adoptionId) {
            showError('申请ID无效');
            return;
        }

        if (!decision) {
            showWarning('请选择审核决定');
            return;
        }

        if (!feedback || feedback.trim() === '') {
            showWarning('请填写审核意见');
            return;
        }

        // 确认提交
        if (!confirm(`确定要${decision === 'approved' ? '通过' : '拒绝'}这个领养申请吗？`)) {
            return;
        }

        // 提交审核
        const response = await authFetch(`/api/adoption-applications/${adoptionId}/review`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                status: decision,
                review_feedback: feedback
            })
        });

        const data = await response.json();

        if (response.ok && data.code === 200) {
            showSuccess('审核成功！');
            closeModal('reviewAdoptionModal');

            // 重新加载数据
            await loadAdoptionReviews();
            if (typeof loadDashboardStats === 'function') {
                await loadDashboardStats();
            }
        } else {
            showError(`审核失败: ${data.message || '未知错误'}`);
        }

    } catch (error) {
        console.error('提交审核失败:', error);
        showError('提交审核失败: ' + error.message);
    }
}
function openReviewModal(adoptionId) {
    // 直接调用reviewAdoption函数
    reviewAdoption(adoptionId);
}


// 7. 领养跟踪功能
// 7. 领养跟踪功能 - 修复版
let currentFeedbacks = [];

async function loadAdoptionFeedbacks() {
    console.log('开始加载领养反馈');

    try {
        const response = await authFetch('/api/adoption-feedbacks');

        if (!response.ok) {
            throw new Error(`获取反馈失败: ${response.status}`);
        }

        const data = await response.json();
        console.log('反馈API响应:', data);

        if (data.code === 200) {
            // 根据你的数据结构，数据在data.data中
            let feedbacks = [];

            if (data.data && Array.isArray(data.data)) {
                feedbacks = data.data;
            } else if (data.data && data.data.list && Array.isArray(data.data.list)) {
                feedbacks = data.data.list;
            }

            console.log('获取到反馈数据:', feedbacks.length, '条');

            currentFeedbacks = feedbacks;

            // 更新超期反馈数量
            const overdueCount = currentFeedbacks.filter(fb => fb.status === 'overdue').length;
            updateBadge('overdueFeedbackBadge', overdueCount);

            renderFeedbacksTable(currentFeedbacks);
        } else {
            throw new Error(data.message || '获取数据失败');
        }

    } catch (error) {
        console.error('加载领养反馈失败:', error);
        showError('加载领养反馈失败: ' + error.message);

        const tableBody = document.getElementById('feedbackTableBody');
        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="8" style="text-align: center; padding: 40px 20px; color: #666;">
                        <div style="font-size: 48px; margin-bottom: 20px; opacity: 0.3;">😿</div>
                        <h4 style="margin-bottom: 10px;">加载失败</h4>
                        <p>${error.message}</p>
                        <button class="btn btn-primary mt-3" onclick="loadAdoptionFeedbacks()">
                            重试
                        </button>
                    </td>
                </tr>
            `;
        }
    }
}

// 测试所有可能的API端点
async function testAllFeedbackEndpoints() {
    console.log('测试所有反馈相关API端点...');

    const endpoints = [
        // 获取反馈列表
        { name: '获取反馈列表', url: '/api/adoption-feedbacks', method: 'GET' },
        { name: '获取反馈列表(带参数)', url: '/api/adoption-feedbacks?limit=10', method: 'GET' },

        // 查看反馈详情
        { name: '查看反馈详情', url: '/api/adoption-feedbacks/2', method: 'GET' },

        // 审核反馈
        { name: '审核反馈', url: '/api/adoption-feedbacks/2/review', method: 'PUT' },
        { name: '审核反馈(旧)', url: '/member/adoption-feedbacks/2/review', method: 'PUT' },

        // 超期反馈
        { name: '超期反馈统计', url: '/api/adoption-feedbacks/overdue/count', method: 'GET' },
    ];

    for (const endpoint of endpoints) {
        try {
            console.log(`\n测试: ${endpoint.name}`);
            console.log(`URL: ${endpoint.url}`);

            if (endpoint.method === 'GET') {
                const response = await authFetch(endpoint.url);
                console.log(`状态: ${response.status}`);
                if (response.ok) {
                    const data = await response.json();
                    console.log(`响应:`, data.code || '无code', data.message || '无message');
                }
            } else if (endpoint.method === 'PUT') {
                // 对于PUT请求，只测试是否可以访问，不实际修改
                console.log(`PUT请求需要测试数据，跳过实际调用`);
            }
        } catch (error) {
            console.log(`❌ 失败: ${error.message}`);
        }
    }
}

// 页面加载后运行测试
setTimeout(() => {
    testAllFeedbackEndpoints();
}, 2000);
// 渲染领养反馈表格 - 修复版
function renderFeedbacksTable(feedbacks) {
    const tableBody = document.getElementById('feedbackTableBody');
    if (!tableBody) {
        console.error('找不到表格元素 #feedbackTableBody');
        return;
    }

    tableBody.innerHTML = '';

    console.log('渲染反馈数据，总条数:', feedbacks.length);

    if (!feedbacks || feedbacks.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="8" style="text-align: center; padding: 40px 20px; color: #666;">
                    <div style="font-size: 48px; margin-bottom: 20px; opacity: 0.3;">📝</div>
                    <h4 style="margin-bottom: 10px;">暂无领养反馈</h4>
                    <p>当前没有领养反馈记录</p>
                </td>
            </tr>
        `;
        return;
    }

    feedbacks.forEach((feedback, index) => {
        // 直接使用API返回的字段名
        const catName = feedback.cat_name || '未知猫咪';
        const catColor = ''; // 数据结构中没有color字段

        const adopterName = feedback.user_name || '未知用户';
        const adopterPhone = ''; // 数据结构中没有phone字段

        // 领养日期 - 使用submitted_at或从adoption_id关联
        let adoptionDate = '-';
        // 注：这里需要关联adoption表获取领养日期，暂时显示反馈提交时间
        if (feedback.submitted_at) {
            try {
                adoptionDate = new Date(feedback.submitted_at).toLocaleDateString('zh-CN');
            } catch (e) {
                adoptionDate = '日期格式错误';
            }
        }

        // 反馈周期
        let feedbackPeriod = '未提交';
        if (feedback.year && feedback.month) {
            feedbackPeriod = `${feedback.year}年${feedback.month}月`;
        }

        // 健康状况
        const catHealth = feedback.cat_health || '未报告';

        // 状态
        const status = feedback.status || 'unknown';
        let statusClass = 'status-unknown';
        let statusDisplay = '未知';

        if (status === 'submitted') {
            statusClass = 'status-pending';
            statusDisplay = '待审核';
        } else if (status === 'reviewed') {
            statusClass = 'status-approved';
            statusDisplay = '已审核';
        }

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${feedback.id || index + 1}</td>
            <td>
                <div style="font-weight: 500;">${catName}</div>
                <div style="font-size: 12px; color: #999; margin-top: 2px;">
                    猫咪ID: ${feedback.cat_id || '未知'}
                </div>
            </td>
            <td>
                <div>${adopterName}</div>
                <div style="font-size: 12px; color: #999; margin-top: 2px;">
                    用户ID: ${feedback.user_id || '未知'}
                </div>
            </td>
            <td>${adoptionDate}</td>
            <td>${feedbackPeriod}</td>
            <td>
                <span class="${catHealth.includes('健康') ? 'text-success' :
                catHealth.includes('生病') ? 'text-danger' :
                    'text-warning'}">
                    ${catHealth}
                </span>
            </td>
            <td>
                <span class="status-badge ${statusClass}">
                    ${statusDisplay}
                </span>
            </td>
            <td>
                <div class="action-buttons" style="display: flex; gap: 5px;">
                    <button class="btn btn-secondary btn-sm" onclick="viewFeedbackDetail(${feedback.id})">
                        查看
                    </button>
                    ${status === 'submitted' ? `
                        <button class="btn btn-primary btn-sm" onclick="reviewFeedback(${feedback.id})">
                            审核
                        </button>
                    ` : ''}
                </div>
            </td>
        `;

        tableBody.appendChild(row);
    });
}
// 测试函数，获取真实的数据结构
async function testFeedbackAPI() {
    try {
        console.log('测试反馈API...');

        // 尝试不同的API端点
        const endpoints = [
            '/api/adoption-feedbacks',
            '/api/adoption-feedbacks/leader',
            '/member/adoption-feedbacks',
            '/leader/adoption-feedbacks'
        ];

        for (const endpoint of endpoints) {
            try {
                const response = await authFetch(endpoint);
                if (response.ok) {
                    const data = await response.json();
                    console.log(`✅ ${endpoint} 响应:`, data);
                    console.log('数据结构:', data.data ?
                        (Array.isArray(data.data) ? '数组' : typeof data.data) : '无数据');
                    if (data.data && Array.isArray(data.data)) {
                        console.log('第一个元素:', data.data[0]);
                    }
                    break;
                }
            } catch (e) {
                console.log(`❌ ${endpoint} 失败:`, e.message);
            }
        }
    } catch (error) {
        console.error('测试失败:', error);
    }
}

// 在页面加载后调用测试
setTimeout(() => {
    testFeedbackAPI();
}, 1000);


// 查看超期领养详情
async function viewOverdueAdoption(adoptionId) {
    try {
        console.log('查看超期领养详情:', adoptionId);

        // 使用队长接口获取领养详情
        const response = await authFetch(`/leader/adoptions/${adoptionId}`);

        if (!response.ok) {
            throw new Error('获取领养详情失败');
        }

        const data = await response.json();
        if (data.code === 200) {
            showOverdueAdoptionModal(data.data);
        } else {
            throw new Error(data.message || '获取详情失败');
        }
    } catch (error) {
        console.error('查看超期领养失败:', error);
        alert('查看超期领养失败: ' + error.message);
    }
}
// 🔥 显示超期领养模态框
function showOverdueAdoptionModal(adoption) {
    const modalId = 'overdueAdoptionModal';

    // 如果模态框已存在，先移除
    const existingModal = document.getElementById(modalId);
    if (existingModal) {
        existingModal.remove();
    }

    const modalHTML = `
        <div class="modal" id="${modalId}">
            <div class="modal-content" style="max-width: 800px;">
                <div class="modal-header">
                    <h3 class="modal-title">超期未反馈 - 领养申请 #${adoption.id}</h3>
                    <button class="modal-close" onclick="closeModal('${modalId}')">×</button>
                </div>
                <div class="modal-body">
                    <div class="alert alert-warning">
                        <i class="fas fa-exclamation-triangle"></i>
                        <strong>注意：</strong>该领养已超过1个月未提交反馈
                    </div>
                    
                    <div class="info-section">
                        <h4>领养信息</h4>
                        <div class="info-grid">
                            <div class="info-item">
                                <span class="info-label">申请人：</span>
                                <span>${adoption.applicant_name || '未提供'}</span>
                            </div>
                            <div class="info-item">
                                <span class="info-label">联系电话：</span>
                                <span>${adoption.applicant_phone || '未提供'}</span>
                            </div>
                            <div class="info-item">
                                <span class="info-label">猫咪：</span>
                                <span>${adoption.cat_name || '未知猫咪'}</span>
                            </div>
                            <div class="info-item">
                                <span class="info-label">领养日期：</span>
                                <span>${adoption.created_at_formatted || new Date(adoption.created_at).toLocaleString('zh-CN')}</span>
                            </div>
                        </div>
                    </div>
                    
                    <div class="form-section">
                        <h4>发送提醒</h4>
                        <div class="form-group">
                            <label>提醒内容</label>
                            <textarea id="reminderMessage" class="form-control" rows="4" 
                                      placeholder="请输入提醒内容...">尊敬的领养人，您的领养反馈已超期，请尽快提交本月反馈。</textarea>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" onclick="closeModal('${modalId}')">
                        取消
                    </button>
                    <button type="button" class="btn btn-primary" onclick="sendReminder(${adoption.id}, ${adoption.user_id})">
                        发送提醒
                    </button>
                </div>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);
    openModal(modalId);
}



// 🔥 查看反馈详情 - 修复版
// 🔥 查看反馈详情 - 修复API端点
async function viewFeedbackDetail(feedbackId) {
    try {
        console.log('查看反馈详情:', feedbackId);

        // 使用正确的API端点
        const response = await authFetch(`/api/adoption-feedbacks/${feedbackId}`);
        if (!response.ok) {
            throw new Error('加载失败');
        }

        const data = await response.json();
        const feedback = data.data;

        console.log('反馈详情数据:', feedback);

        // 填充模态框
        document.getElementById('viewFeedbackId').value = feedback.id;
        document.getElementById('feedbackPeriodDisplay').textContent =
            feedback.year && feedback.month ? `${feedback.year}年${feedback.month}月` : '未指定';
        document.getElementById('feedbackCatDisplay').textContent =
            feedback.cat_name || '未知猫咪';
        document.getElementById('feedbackAdopterDisplay').textContent =
            feedback.user_name || '未知用户';
        document.getElementById('feedbackTimeDisplay').textContent =
            feedback.submitted_at ? new Date(feedback.submitted_at).toLocaleString('zh-CN') : '未知时间';
        document.getElementById('feedbackHealthDisplay').textContent =
            feedback.cat_health || '未报告';
        document.getElementById('feedbackDescriptionDisplay').textContent =
            feedback.description || '未描述';
        document.getElementById('feedbackReviewComment').value =
            feedback.review_comment || '';

        // 🔥 显示照片
        const mediaElement = document.getElementById('feedbackMediaDisplay');
        let mediaHTML = '';

        if (feedback.photos && feedback.photos.length > 0) {
            console.log('反馈照片:', feedback.photos);

            mediaHTML = `
                <div style="margin-bottom: 15px;">
                    <h5>反馈照片 (${feedback.photos.length}张)</h5>
                    <div class="photo-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; margin-top: 10px;">
            `;

            feedback.photos.forEach((photo, index) => {
                if (photo) {
                    mediaHTML += `
                        <div class="photo-item" style="position: relative; border-radius: 6px; overflow: hidden; cursor: pointer;" 
                             onclick="previewFeedbackPhoto('${photo}', ${index})">
                            <img src="${photo}" alt="反馈照片 ${index + 1}" 
                                 style="width: 100%; height: 150px; object-fit: cover;"
                                 onerror="this.src='/assets/images/placeholder.jpg'">
                            <div style="position: absolute; top: 5px; right: 5px; background: rgba(0,0,0,0.7); color: white; width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 12px;">
                                ${index + 1}
                            </div>
                        </div>
                    `;
                }
            });

            mediaHTML += `</div></div>`;
        } else {
            mediaHTML = '<p style="color: #999;">无图片或视频</p>';
        }

        mediaElement.innerHTML = mediaHTML;

        openModal('viewFeedbackModal');

    } catch (error) {
        console.error('查看反馈详情失败:', error);
        alert('查看反馈详情失败: ' + error.message);
    }
}
// 🔥 预览反馈照片
function previewFeedbackPhoto(photoUrl, index) {
    const overlay = document.createElement('div');
    overlay.className = 'image-preview-overlay';
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0,0,0,0.95);
        z-index: 99999;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-direction: column;
    `;

    overlay.innerHTML = `
        <div style="position: absolute; top: 20px; right: 20px; display: flex; gap: 10px;">
            <button onclick="downloadPhoto('${photoUrl}')" 
                style="background: #28a745; color: white; border: none; 
                       padding: 10px 20px; border-radius: 4px; cursor: pointer;">
                <i class="fas fa-download"></i> 下载
            </button>
            <button onclick="closePhotoPreview()" 
                style="background: #f44336; color: white; border: none; 
                       padding: 10px 20px; border-radius: 4px; cursor: pointer;">
                <i class="fas fa-times"></i> 关闭
            </button>
        </div>
        <img src="${photoUrl}" alt="反馈照片" 
            style="max-width: 90%; max-height: 80%; object-fit: contain;">
        <div style="color: white; margin-top: 20px; font-size: 16px;">
            反馈照片 ${index + 1}
        </div>
    `;

    document.body.appendChild(overlay);
}

// 关闭预览
function closePhotoPreview() {
    const overlay = document.querySelector('.image-preview-overlay');
    if (overlay) {
        overlay.remove();
    }
}

// 下载照片
function downloadPhoto(photoUrl) {
    const link = document.createElement('a');
    link.href = photoUrl;
    link.download = `反馈照片_${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// 审核反馈 - 修复版
// 审核反馈 - 修复API端点
async function reviewFeedback(feedbackId) {
    const reviewComment = prompt('请输入审核意见:', '');
    if (reviewComment === null) return;

    try {
        // 使用正确的API端点
        const response = await authFetch(`/api/adoption-feedbacks/${feedbackId}/review`, {
            method: 'PUT',
            body: JSON.stringify({
                status: 'reviewed',
                review_comment: reviewComment
            })
        });

        const data = await response.json();

        if (response.ok && data.code === 200) {
            alert('✅ 审核成功！');
            loadAdoptionFeedbacks(); // 重新加载数据
        } else {
            alert('❌ 审核失败: ' + (data.message || '未知错误'));
        }
    } catch (error) {
        console.error('审核反馈失败:', error);
        alert('审核反馈失败: ' + error.message);
    }
}
// 🔥 提交反馈审核意见 - 修复版
async function submitFeedbackReview() {
    const feedbackId = document.getElementById('viewFeedbackId')?.value;
    const reviewComment = document.getElementById('feedbackReviewComment')?.value;

    if (!feedbackId) {
        alert('没有找到反馈ID');
        return;
    }

    try {
        const response = await authFetch(`/member/adoption-feedbacks/${feedbackId}/review`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                status: 'reviewed',
                review_comment: reviewComment || ''
            })
        });

        const data = await response.json();

        if (response.ok && data.code === 200) {
            alert('审核意见已保存！');
            closeModal('viewFeedbackModal');
            loadAdoptionFeedbacks(); // 重新加载数据
        } else {
            alert('保存失败: ' + (data.message || '未知错误'));
        }
    } catch (error) {
        console.error('保存审核意见失败:', error);
        alert('保存审核意见失败: ' + error.message);
    }
}

// 🔥 筛选反馈
function filterFeedbacks() {
    const statusFilter = document.getElementById('feedbackStatusFilter')?.value;

    if (!currentFeedbacks || currentFeedbacks.length === 0) {
        renderFeedbacksTable([]);
        return;
    }

    const filteredFeedbacks = currentFeedbacks.filter(feedback => {
        if (!statusFilter) return true;
        return feedback.status === statusFilter;
    });

    renderFeedbacksTable(filteredFeedbacks);
}

// 🔥 搜索反馈
function searchFeedbacks() {
    const searchTerm = document.getElementById('feedbackSearch')?.value.toLowerCase() || '';

    if (!searchTerm) {
        renderFeedbacksTable(currentFeedbacks);
        return;
    }

    const filtered = currentFeedbacks.filter(feedback => {
        const catName = (feedback.cat_name || '').toLowerCase();
        const adopterName = (feedback.adopter_name || '').toLowerCase();

        return catName.includes(searchTerm) ||
            adopterName.includes(searchTerm);
    });

    renderFeedbacksTable(filtered);
}
// 8. 异常提醒功能
async function loadAbnormalAlerts() {
    console.log('开始加载异常提醒');

    try {
        const response = await authFetch('/api/notifications');

        if (!response.ok) {
            throw new Error('加载失败');
        }

        const data = await response.json();
        currentAlerts = data.code === 200 ? (data.data?.list || data.data || []) : [];

        const tableBody = getElement('alertsTableBody');
        if (!tableBody) return;

        renderAlertsTable(currentAlerts);
        updateAlertStatistics();

    } catch (error) {
        console.error('加载异常提醒失败:', error);
        showError('加载异常提醒失败: ' + error.message);
    }
}

// 渲染异常提醒表格
function renderAlertsTable(alerts) {
    const tableBody = getElement('alertsTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    if (!alerts || alerts.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="8" style="text-align: center; padding: 40px 20px; color: #666;">
                    <div style="font-size: 48px; margin-bottom: 20px; opacity: 0.3;">✅</div>
                    <h4 style="margin-bottom: 10px;">一切正常</h4>
                    <p>系统运行良好，未发现异常情况</p>
                </td>
            </tr>
        `;
        return;
    }

    alerts.forEach(alert => {
        const typeText = getNotificationTypeText(alert.type);
        const priorityText = alert.is_urgent ? '高危' : '中危';

        const row = document.createElement('tr');
        row.className = `abnormal-row-${alert.is_urgent ? 'high' : 'medium'}`;
        row.innerHTML = `
            <td>${alert.id}</td>
            <td>
                <span class="type-badge type-${alert.type}">
                    ${typeText}
                </span>
            </td>
            <td>
                <span class="abnormal-badge level-${alert.is_urgent ? 'high' : 'medium'}">
                    ${priorityText}
                </span>
            </td>
            <td>
                <div style="max-width: 150px; white-space: normal;">
                    ${alert.target_role || 'all'}
                </div>
            </td>
            <td>
                <div style="max-width: 250px;">
                    <strong style="display: block; margin-bottom: 4px;">${alert.title}</strong>
                    <div style="font-size: 12px; color: #666; line-height: 1.4;">
                        ${alert.content}
                    </div>
                </div>
            </td>
            <td>${alert.created_at ? new Date(alert.created_at).toLocaleString('zh-CN', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }) : '未知'}</td>
            <td>
                <span class="status-badge ${alert.is_active ? 'status-active' : 'status-pending'}">
                    ${alert.is_active ? '活跃' : '已关闭'}
                </span>
            </td>
            <td>
                <div class="table-actions">
                    <button class="btn btn-secondary btn-sm" onclick="viewNotificationDetail(${alert.id})">
                        详情
                    </button>
                    ${alert.is_active ? `
                        <button class="btn btn-primary btn-sm" onclick="editNotification(${alert.id})">
                            编辑
                        </button>
                    ` : ''}
                </div>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

// 更新异常统计
function updateAlertStatistics() {
    const stats = {
        high: 0,
        medium: 0,
        active: 0,
        inactive: 0
    };

    currentAlerts.forEach(alert => {
        // 按级别统计
        if (alert.is_urgent) stats.high++;
        else stats.medium++;

        // 按状态统计
        if (alert.is_active) stats.active++;
        else stats.inactive++;
    });

    // 更新显示
    safeSetText('highPriorityAlerts', stats.high);
    safeSetText('mediumPriorityAlerts', stats.medium);
    safeSetText('activeAlerts', stats.active);
    safeSetText('inactiveAlerts', stats.inactive);
}


// ============================================
// 猫咪动态管理
// ============================================

// 获取动态类型文本
function getPostTypeText(type) {
    const typeMap = {
        'new_cat': '新增猫咪',
        'cat_update': '信息更新',
        'cat_report': '猫咪目击',
        'cat_adoption': '领养申请'
    };
    return typeMap[type] || '猫咪动态';
}

// 获取状态文本
function getPostStatusText(status) {
    const statusMap = {
        'pending': '待审核',
        'approved': '已通过',
        'rejected': '已拒绝',
        'deleted': '已删除',
        'published': '已发布',
        'hidden': '已隐藏'
    };
    return statusMap[status] || status;
}

// 获取性别文本
function getGenderText(gender) {
    const genderMap = {
        'male': '公',
        'female': '母',
        'unknown': '未知'
    };
    return genderMap[gender] || gender;
}

// 获取健康状态文本
function getHealthStatusText(status) {
    const statusMap = {
        'healthy': '健康',
        'ill': '生病',
        'recovering': '康复中',
        'unknown': '未知'
    };
    return statusMap[status] || status;
}

// 获取绝育情况文本
function getSterilizationText(status) {
    const statusMap = {
        'yes': '已绝育',
        'no': '未绝育',
        'unknown': '未知'
    };
    return statusMap[status] || status;
}

// 获取疫苗接种文本
function getVaccinationText(status) {
    const statusMap = {
        'vaccinated': '已接种',
        'not_vaccinated': '未接种',
        'unknown': '未知'
    };
    return statusMap[status] || status;
}

// 获取猫咪状态文本
function getCatStatusText(status) {
    const statusMap = {
        'in_campus': '在校',
        'rescued': '已救助',
        'adopted': '已领养',
        'missing': '失踪',
        'passed_away': '已故'
    };
    return statusMap[status] || status;
}

// 格式化日期时间
function formatDateTime(dateTime) {
    if (!dateTime) return '-';
    try {
        const date = new Date(dateTime);
        return date.toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch (e) {
        return dateTime;
    }
}

// 显示通知（修改为只在控制台输出，不弹窗）
function showNotification(message, type = 'info') {
    // 只在控制台显示，不弹出任何窗口
    const timestamp = new Date().toLocaleTimeString();
    console.log(`[${timestamp}] ${type.toUpperCase()}: ${message}`);
}

// 打开模态框
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'block';
        document.body.style.overflow = 'hidden';
    }
}

// 关闭模态框
function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = 'auto';
    }
}

// 更新徽章
function updateBadge(badgeId, count) {
    const badge = document.getElementById(badgeId);
    if (badge) {
        if (count > 0) {
            badge.textContent = count;
            badge.style.display = 'inline-block';
        } else {
            badge.style.display = 'none';
        }
    }
}

// 全局变量
let currentCatPosts = [];
let catPostsCurrentPage = 1;
let catPostsPageSize = 10;
let selectedPostIds = new Set();

// 加载猫咪动态数据 - 调用真实API（无弹窗版）
async function loadCatPosts() {
    try {
        const page = catPostsCurrentPage;
        const pageSize = catPostsPageSize;

        // 使用现有的API端点
        const url = `/api/cat-posts?page=${page}&page_size=${pageSize}`;

        // 显示加载状态
        const tableBody = document.getElementById('catPostsTableBody');
        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="10" style="text-align: center; padding: 40px 20px; color: #666;">
                        <div style="font-size: 48px; margin-bottom: 20px;">⏳</div>
                        <h4>加载数据中...</h4>
                    </td>
                </tr>
            `;
        }

        // 发送请求
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        // 直接使用API返回的数据，不进行额外处理
        if (data.code === 200 && data.data && Array.isArray(data.data.list)) {
            currentCatPosts = data.data.list.filter(item => item != null);

            // 重要：应用本地审核记录（如果API状态未更新）
            applyLocalReviewStatus(currentCatPosts);

            // 直接设置统计信息
            updateElement('totalPostsCount', currentCatPosts.length);
            updateElement('pendingPostsCount', currentCatPosts.filter(p => (p.status || '') === 'pending').length);
            updateElement('approvedPostsCount', currentCatPosts.filter(p => (p.status || '') === 'approved').length);
            updateElement('rejectedPostsCount', currentCatPosts.filter(p => (p.status || '') === 'rejected').length);

            // 渲染表格
            renderCatPostsTable(currentCatPosts);

            // 更新分页信息
            const total = data.data.total || currentCatPosts.length;
            const totalPages = Math.ceil(total / pageSize);
            updatePagination('catPosts', page, totalPages);

        } else {
            // 如果API返回格式不对，加载示例数据
            loadExampleData();
        }

    } catch (error) {
        // 静默失败，加载示例数据
        loadExampleData();
    }
}

// 应用本地审核状态
function applyLocalReviewStatus(posts) {
    try {
        const reviewedPosts = JSON.parse(localStorage.getItem('reviewedCatPosts') || '[]');

        // 创建映射，便于快速查找
        const reviewMap = {};
        reviewedPosts.forEach(review => {
            reviewMap[review.id] = review;
        });

        // 更新帖子状态（只更新状态为pending的帖子）
        posts.forEach(post => {
            if (post.status === 'pending' && reviewMap[post.id]) {
                const review = reviewMap[post.id];
                post.status = review.action === 'approve' ? 'approved' : 'rejected';
                post.reviewer_name = '已审核';
                post.reviewed_at = review.reviewed_at;
            }
        });

    } catch (error) {
        console.warn('加载本地审核记录失败:', error);
    }
}
// 渲染表格
function renderCatPostsTable(posts) {
    const tableBody = document.getElementById('catPostsTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    if (!posts || posts.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="10" style="text-align: center; padding: 40px 20px; color: #666;">
                    <div style="font-size: 48px; margin-bottom: 20px;">🐱</div>
                    <h4>暂无猫咪动态</h4>
                </td>
            </tr>
        `;
        return;
    }

    posts.forEach((post) => {
        if (!post) return;

        // 安全地获取所有字段
        const id = post.id || '-';
        const catName = post.cat_name || '未命名猫咪';
        const color = post.color || '未知';
        const age = post.age || '未知';
        const gender = getGenderText(post.gender || 'unknown');
        const location = post.location || '未知地点';
        const health = getHealthStatusText(post.health_status || 'unknown');
        const personality = post.personality || '未知';
        const description = post.description || '暂无描述';

        const authorName = post.author_name || `用户${post.user_id || '未知'}`;
        const postType = getPostTypeText(post.type || 'cat_report');

        // 状态处理
        let displayStatus = post.status || 'pending';
        if (displayStatus === 'published') displayStatus = 'pending';
        const postStatus = getPostStatusText(displayStatus);
        const statusClass = `status-${displayStatus}`;

        const photoCount = post.photo_count || 0;
        const postTime = formatDateTime(post.created_at);

        // 简短描述
        let shortDesc = description;
        if (shortDesc.length > 40) {
            shortDesc = shortDesc.substring(0, 40) + '...';
        }

        // 在操作列中更新审核按钮的显示条件
        const row = document.createElement('tr');
        row.innerHTML = `
    <td>
        <input type="checkbox" class="post-checkbox" data-id="${id}" 
               onchange="togglePostSelection(${id}, this.checked)">
    </td>
    <td>${id}</td>
    <td>
        <div style="display: flex; flex-direction: column; gap: 6px;">
            <strong style="font-size: 14px; color: #1890ff;">${catName}</strong>
            <div style="font-size: 12px; color: #666; line-height: 1.4;">
                <div>🐾 毛色：<span style="color: #333;">${color}</span></div>
                <div>🎂 年龄：${age} | 性别：${gender}</div>
                <div>📍 位置：${location}</div>
                <div>💊 健康：${health}</div>
                <div>😺 性格：${personality}</div>
            </div>
            <div style="font-size: 11px; color: #999; margin-top: 4px; border-top: 1px dashed #eee; padding-top: 4px;">
                📝 ${shortDesc}
            </div>
        </div>
    </td>
    <td>
        <strong>${authorName}</strong>
        <div style="font-size: 12px; color: #666;">ID: ${post.user_id || '-'}</div>
        ${post.author_phone ? `<div style="font-size: 11px; color: #999;">📞 ${post.author_phone}</div>` : ''}
    </td>
    <td>${postType}</td>
    <td>
        <span class="status-badge ${statusClass}">${postStatus}</span>
    </td>
    <td>
        ${photoCount > 0 ?
                `<span style="color: #1890ff; font-weight: bold;">${photoCount} 张</span>` :
                '<span style="color: #999;">无</span>'}
    </td>
    <td>
        <div style="font-size: 12px;">
            ${postTime}
            ${post.updated_at ?
                `<br><small style="color: #999;">更新：${formatDateTime(post.updated_at)}</small>` : ''}
        </div>
    </td>
    <td>${post.reviewer_name || '待审核'}</td>
    <td>
        <div class="action-buttons" style="display: flex; gap: 5px; flex-wrap: wrap;">
            <button class="btn btn-sm btn-info" onclick="viewPostDetail(${id})" title="查看详情">
                👁️
            </button>
            <!-- 重要：只对pending状态的帖子显示审核按钮 -->
            ${displayStatus === 'pending' ? `
                <button class="btn btn-sm btn-warning" onclick="reviewPost(${id})" title="审核">
                    ✅
                </button>
            ` : ''}
            <button class="btn btn-sm btn-danger" onclick="showDeleteConfirm(${id})" title="删除">
                🗑️
            </button>
        </div>
    </td>
`;
        tableBody.appendChild(row);
    });
}

// 查看详情
async function viewPostDetail(postId) {
    const post = currentCatPosts.find(p => p.id == postId);
    if (!post) {
        showNotification('找不到该动态', 'error');
        return;
    }

    // 填充模态框
    const modal = document.getElementById('catPostDetailModal');
    if (!modal) {
        return;
    }

    // 安全获取值的辅助函数
    const safeValue = (value, defaultValue = '-') => value || defaultValue;

    // 帖子信息
    document.getElementById('postDetailId').textContent = safeValue(post.id);
    document.getElementById('postDetailAuthor').textContent = safeValue(post.author_name, `用户${post.user_id}`);
    document.getElementById('postDetailPhone').textContent = safeValue(post.author_phone, '未提供');
    document.getElementById('postDetailTime').textContent = safeValue(formatDateTime(post.created_at));
    document.getElementById('postDetailType').textContent = getPostTypeText(post.type || 'cat_report');

    // 状态显示
    let displayStatus = post.status;
    if (displayStatus === 'published') displayStatus = 'pending';
    document.getElementById('postDetailStatus').textContent = getPostStatusText(displayStatus);

    // 审核信息
    const hasReviewer = post.reviewer_name || post.reviewed_by;
    document.getElementById('postDetailReviewer').textContent = hasReviewer ? safeValue(post.reviewer_name) : '待审核';
    document.getElementById('postDetailReviewTime').textContent = post.reviewed_at ? formatDateTime(post.reviewed_at) : '-';

    // 猫咪信息
    document.getElementById('postCatName').textContent = safeValue(post.cat_name, '未命名猫咪');
    document.getElementById('postCatGender').textContent = getGenderText(post.gender || 'unknown');
    document.getElementById('postCatAge').textContent = safeValue(post.age, '未知');
    document.getElementById('postCatColor').textContent = safeValue(post.color, '未知');
    document.getElementById('postCatHealth').textContent = getHealthStatusText(post.health_status || 'unknown');
    document.getElementById('postCatSterilization').textContent = getSterilizationText(post.sterilization_status || 'unknown');
    document.getElementById('postCatVaccination').textContent = getVaccinationText(post.vaccination_status || 'unknown');
    document.getElementById('postCatLocation').textContent = safeValue(post.location, '未知地点');
    document.getElementById('postCatStatus').textContent = getCatStatusText(post.current_status || 'in_campus');
    document.getElementById('postCatPersonality').textContent = safeValue(post.personality, '未知');
    document.getElementById('postCatDescription').textContent = safeValue(post.description, post.content || '暂无描述');

    // 头像
    const avatarImg = document.getElementById('postCatAvatar');
    if (avatarImg) {
        const defaultCatImage = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgdmlld0JveD0iMCAwIDIwMCAyMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjIwMCIgaGVpZ2h0PSIyMDAiIGZpbGw9IiNmNWY1ZjUiIHJ4PSIxMCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTYiIGZpbGw9IiM2NjYiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj7pnZ7lm6A8L3RleHQ+PC9zdmc+';
        avatarImg.src = post.avatar_url || defaultCatImage;
        avatarImg.onerror = function () {
            this.src = defaultCatImage;
        };
    }

    // 照片
    const photosGrid = document.getElementById('postPhotosGrid');
    const photosCount = document.getElementById('postPhotosCount');
    if (photosGrid && photosCount) {
        photosGrid.innerHTML = '';
        photosCount.textContent = post.photos?.length || 0;

        if (post.photos && post.photos.length > 0) {
            post.photos.forEach((photo, index) => {
                const photoDiv = document.createElement('div');
                photoDiv.className = 'photo-item-small';
                const photoUrl = typeof photo === 'string' ? photo : (photo.photo_url || photo.url);
                photoDiv.innerHTML = `
                    <img src="${photoUrl}" alt="照片${index + 1}" 
                         onclick="viewFullImage('${photoUrl}')"
                         style="width: 100%; height: 80px; object-fit: cover; border-radius: 4px; cursor: pointer;"
                         onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgdmlld0JveD0iMCAwIDIwMCAyMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjIwMCIgaGVpZ2h0PSIyMDAiIGZpbGw9IiNmNWY1ZjUiIHJ4PSIxMCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTQiIGZpbGw9IiM2NjYiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj7lm77niYc8L3RleHQ+PHRleHQgeD0iNTAlIiB5PSI2NSUiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIxMiIgZmlsbD0iIzY2NiIgdGV4dC1hbmNob3I9Im1pZGRsZSI+57uE5pmC5a2mPC90ZXh0Pjwvc3ZnPg=='">
                    <div class="photo-number">${index + 1}</div>
                `;
                photosGrid.appendChild(photoDiv);
            });
        } else {
            photosGrid.innerHTML = '<p style="color: #999; grid-column: 1 / -1; text-align: center;">无照片</p>';
        }
    }

    // 显示模态框
    openModal('catPostDetailModal');
}
// 审核操作（调用后端API）
async function reviewPost(postId) {
    const post = currentCatPosts.find(p => p.id == postId);
    if (!post) {
        showNotification('找不到该动态', 'error');
        return;
    }

    // 如果已经审核过了，提示用户
    if (post.status === 'approved') {
        showNotification('该动态已审核通过', 'info');
        return;
    }

    if (post.status === 'rejected') {
        showNotification('该动态已被拒绝', 'info');
        return;
    }

    // 询问审核操作类型
    const action = confirm(`审核动态 #${postId}\n猫咪: ${post.cat_name}\n\n点击"确定"表示通过，点击"取消"表示拒绝`) ? 'approve' : 'reject';
    const actionText = action === 'approve' ? '通过' : '拒绝';

    // 获取审核原因
    let reason = '';
    if (action === 'reject') {
        reason = prompt(`请输入拒绝动态 #${postId} 的原因：`, '信息不完整或不符合要求');
        if (reason === null) return; // 用户取消
    } else {
        reason = prompt(`请输入通过动态 #${postId} 的意见（可选）：`, '审核通过');
        if (reason === null) return; // 用户取消
    }

    try {
        // 显示审核中...
        showNotification(`正在${actionText}审核动态 #${postId}...`, 'info');

        // 调用审核API
        const response = await fetch(`/api/cat-posts/${postId}/review`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                action: action,
                reason: reason || (action === 'approve' ? '审核通过' : '审核拒绝')
            })
        });

        if (response.ok) {
            const result = await response.json();

            if (result.code === 200) {
                // API成功，更新前端状态
                const post = currentCatPosts.find(p => p.id == postId);
                if (post) {
                    post.status = result.data.status; // 使用API返回的新状态
                    post.reviewer_name = '当前用户';
                    post.reviewed_at = result.data.reviewed_at || new Date().toISOString();

                    // 刷新显示
                    renderCatPostsTable(currentCatPosts);
                    updatePostStats(currentCatPosts);
                }

                showNotification(`动态 #${postId} 已${actionText}`, 'success');
            } else {
                showNotification(`审核失败：${result.message}`, 'error');
            }
        } else {
            // API请求失败，使用localStorage作为后备方案
            showNotification('使用本地审核记录...', 'info');

            // 保存到localStorage
            const reviewedPosts = JSON.parse(localStorage.getItem('reviewedCatPosts') || '[]');
            reviewedPosts.push({
                id: postId,
                action: action,
                reason: reason,
                reviewed_at: new Date().toISOString()
            });
            localStorage.setItem('reviewedCatPosts', JSON.stringify(reviewedPosts));

            // 更新前端状态
            const post = currentCatPosts.find(p => p.id == postId);
            if (post) {
                post.status = action === 'approve' ? 'approved' : 'rejected';
                post.reviewer_name = '当前用户';
                post.reviewed_at = new Date().toISOString();

                renderCatPostsTable(currentCatPosts);
                updatePostStats(currentCatPosts);
            }

            showNotification(`动态 #${postId} 已${actionText}（本地记录）`, 'success');
        }
    } catch (error) {
        console.error('审核过程出错:', error);
        showNotification('审核过程出错，请重试', 'error');
    }
}
// 确认批量操作
// 确认批量操作
async function confirmBatchAction() {
    const action = document.getElementById('batchAction').value;
    const reason = document.getElementById('batchReason').value;

    if (!reason.trim()) {
        showNotification('请填写操作原因', 'error');
        return;
    }

    const actionText = action === 'approve' ? '通过' :
        action === 'reject' ? '拒绝' : '删除';

    if (action === 'delete') {
        // 批量删除 - 直接调用删除函数
        batchDeletePosts(reason);
        return;
    }

    // 批量审核逻辑保持不变...
    const ids = Array.from(selectedPostIds);
    if (confirm(`确定要批量${actionText}选中的 ${ids.length} 个动态吗？\n原因：${reason}`)) {
        try {
            showNotification(`正在批量${actionText} ${ids.length} 个动态...`, 'info');

            // 调用批量审核API
            const response = await fetch('/api/cat-posts/batch-review', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    ids: ids,
                    action: action,
                    reason: reason
                })
            });

            if (response.ok) {
                const result = await response.json();

                if (result.code === 200) {
                    // API成功，更新前端状态
                    ids.forEach(id => {
                        const post = currentCatPosts.find(p => p.id == id);
                        if (post) {
                            post.status = action === 'approve' ? 'approved' : 'rejected';
                            post.reviewer_name = '当前用户';
                            post.reviewed_at = new Date().toISOString();
                        }
                    });

                    // 刷新显示
                    renderCatPostsTable(currentCatPosts);
                    updatePostStats(currentCatPosts);
                    updateSelectedCount();

                    showNotification(result.message, 'success');
                } else {
                    showNotification(`批量${actionText}失败：${result.message}`, 'error');
                }
            } else {
                // API失败，使用本地存储
                showNotification('使用本地批量审核记录...', 'info');

                ids.forEach(id => {
                    const post = currentCatPosts.find(p => p.id == id);
                    if (post) {
                        post.status = action === 'approve' ? 'approved' : 'rejected';
                        post.reviewer_name = '当前用户';
                        post.reviewed_at = new Date().toISOString();
                    }

                    // 保存到localStorage
                    const reviewedPosts = JSON.parse(localStorage.getItem('reviewedCatPosts') || '[]');
                    reviewedPosts.push({
                        id: id,
                        action: action,
                        reason: reason,
                        reviewed_at: new Date().toISOString()
                    });
                    localStorage.setItem('reviewedCatPosts', JSON.stringify(reviewedPosts));
                });

                renderCatPostsTable(currentCatPosts);
                updatePostStats(currentCatPosts);
                updateSelectedCount();

                showNotification(`已批量${actionText} ${ids.length} 个动态（本地记录）`, 'success');
            }

        } catch (error) {
            console.error('批量审核出错:', error);
            showNotification('批量审核过程出错，请重试', 'error');
        }

        // 清空选择和关闭模态框
        selectedPostIds.clear();
        closeModal('batchActionModal');
    }
}



// 删除确认
// 删除确认 - 调用后端API
function showDeleteConfirm(postId) {
    const post = currentCatPosts.find(p => p.id == postId);
    if (!post) return;

    if (confirm(`确定要删除动态 #${postId} 吗？\n猫咪: ${post.cat_name}\n此操作将永久删除，不可恢复！`)) {
        deletePost(postId);
    }
}

// 调用后端API删除动态
async function deletePost(postId) {
    try {
        // 🔥 从localStorage获取token
        const token = localStorage.getItem('auth_token') || localStorage.getItem('token');

        if (!token) {
            showNotification('请先登录', 'error');
            window.location.href = '/login.html'; // 跳转到登录页
            return;
        }

        showNotification(`正在删除动态 #${postId}...`, 'info');

        // 🔥 调用删除API，带上认证头
        const response = await fetch(`/api/cat-posts/${postId}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`  // 🔥 重要：添加认证头
            }
        });

        if (response.ok) {
            const result = await response.json();

            if (result.code === 200) {
                // API删除成功，从当前列表中移除
                const index = currentCatPosts.findIndex(p => p.id == postId);
                if (index > -1) {
                    currentCatPosts.splice(index, 1);
                }

                // 刷新显示
                renderCatPostsTable(currentCatPosts);
                updatePostStats(currentCatPosts);

                showNotification(result.message || `动态 #${postId} 删除成功`, 'success');
            } else {
                showNotification(`删除失败：${result.message}`, 'error');
            }
        } else {
            // 处理认证失败的情况
            if (response.status === 401) {
                showNotification('登录已过期，请重新登录', 'error');
                localStorage.removeItem('token');
                localStorage.removeItem('auth_token');
                window.location.href = '/login.html';
                return;
            }

            // 其他错误
            const errorData = await response.json();
            showNotification(`删除失败：${errorData.message || '服务器错误'}`, 'error');
        }
    } catch (error) {
        console.error('删除动态出错:', error);
        showNotification('删除过程出错，请重试', 'error');
    }
}
// 批量删除 - 调用后端API
async function batchDeletePosts(reason) {
    const ids = Array.from(selectedPostIds);
    if (ids.length === 0) {
        showNotification('请先选择要删除的动态', 'error');
        return;
    }

    try {
        // 🔥 从localStorage获取token
        const token = localStorage.getItem('auth_token') || localStorage.getItem('token');

        if (!token) {
            showNotification('请先登录', 'error');
            window.location.href = '/login.html';
            return;
        }

        showNotification(`正在批量删除 ${ids.length} 个动态...`, 'info');

        // 调用批量删除API
        const response = await fetch('/api/cat-posts/batch-delete', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`  // 🔥 重要：添加认证头
            },
            body: JSON.stringify({
                ids: ids,
                reason: reason
            })
        });

        if (response.ok) {
            const result = await response.json();

            if (result.code === 200) {
                // API成功，从前端列表中移除已删除的项
                ids.forEach(id => {
                    const index = currentCatPosts.findIndex(p => p.id == id);
                    if (index > -1) {
                        currentCatPosts.splice(index, 1);
                    }
                });

                // 刷新显示
                renderCatPostsTable(currentCatPosts);
                updatePostStats(currentCatPosts);

                // 清空选择
                selectedPostIds.clear();
                updateSelectedCount();

                showNotification(result.message || `已批量删除 ${ids.length} 个动态`, 'success');
            } else {
                showNotification(`批量删除失败：${result.message}`, 'error');
            }
        } else {
            // 处理认证失败
            if (response.status === 401) {
                showNotification('登录已过期，请重新登录', 'error');
                localStorage.removeItem('token');
                localStorage.removeItem('auth_token');
                window.location.href = '/login.html';
                return;
            }

            const errorData = await response.json();
            showNotification(`批量删除失败：${errorData.message || '服务器错误'}`, 'error');
        }
    } catch (error) {
        console.error('批量删除出错:', error);
        showNotification('批量删除过程出错，请重试', 'error');
    }

    // 关闭模态框
    closeModal('batchActionModal');
}

// 全屏查看图片
function viewFullImage(imageUrl) {
    const fullImageView = document.getElementById('fullImageView');
    if (fullImageView) {
        fullImageView.src = imageUrl;
        openModal('fullImageModal');
    }
}

// 筛选功能
function filterCatPosts() {
    catPostsCurrentPage = 1;
    loadCatPosts();
}

// 搜索功能
function searchCatPosts() {
    catPostsCurrentPage = 1;
    loadCatPosts();
}

// 全选/取消全选
function toggleSelectAllPosts(checked) {
    const checkboxes = document.querySelectorAll('.post-checkbox');
    checkboxes.forEach(checkbox => {
        checkbox.checked = checked;
        const postId = parseInt(checkbox.dataset.id);
        if (checked) {
            selectedPostIds.add(postId);
        } else {
            selectedPostIds.delete(postId);
        }
    });

    updateSelectedCount();
}

// 单个选择
function togglePostSelection(postId, checked) {
    if (checked) {
        selectedPostIds.add(postId);
    } else {
        selectedPostIds.delete(postId);
    }

    updateSelectedCount();
}

// 更新选中数量
function updateSelectedCount() {
    const selectedCountEl = document.getElementById('selectedPostsCount');
    if (selectedCountEl) {
        selectedCountEl.textContent = selectedPostIds.size;
    }

    const batchBtn = document.querySelector('.batch-action-btn');
    if (batchBtn) {
        batchBtn.style.display = selectedPostIds.size > 0 ? 'inline-block' : 'none';
    }
}

// 批量操作
function openBatchActionModal() {
    if (selectedPostIds.size === 0) {
        showNotification('请先选择要操作的动态', 'error');
        return;
    }

    // 重置表单
    const batchAction = document.getElementById('batchAction');
    const batchReason = document.getElementById('batchReason');
    const selectedCountEl = document.getElementById('selectedPostsCount');

    if (batchAction) batchAction.value = 'approve';
    if (batchReason) batchReason.value = '';
    if (selectedCountEl) selectedCountEl.textContent = selectedPostIds.size;

    openModal('batchActionModal');
}

// 确认批量操作
function confirmBatchAction() {
    const action = document.getElementById('batchAction').value;
    const reason = document.getElementById('batchReason').value;

    if (!reason.trim()) {
        showNotification('请填写操作原因', 'error');
        return;
    }

    const actionText = action === 'approve' ? '通过' :
        action === 'reject' ? '拒绝' : '删除';

    showNotification(`已批量${actionText} ${selectedPostIds.size} 条动态`, 'success');
    selectedPostIds.clear();
    closeModal('batchActionModal');
    updateSelectedCount();
}

// 分页相关函数
function updatePagination(pageType, currentPage, totalPages) {
    if (pageType === 'catPosts') {
        const currentPageEl = document.getElementById('catPostsCurrentPage');
        const totalPagesEl = document.getElementById('catPostsTotalPages');

        if (currentPageEl) currentPageEl.textContent = currentPage;
        if (totalPagesEl) totalPagesEl.textContent = totalPages || 1;

        const prevBtn = document.querySelector('#catPostsPagination button:first-child');
        const nextBtn = document.querySelector('#catPostsPagination button:last-child');

        if (prevBtn) prevBtn.disabled = currentPage <= 1;
        if (nextBtn) nextBtn.disabled = currentPage >= (totalPages || 1);
    }
}

// 上一页
function loadPrevPage(pageType) {
    if (pageType === 'catPosts' && catPostsCurrentPage > 1) {
        catPostsCurrentPage--;
        loadCatPosts();
    }
}

// 下一页
function loadNextPage(pageType) {
    if (pageType === 'catPosts') {
        catPostsCurrentPage++;
        loadCatPosts();
    }
}

// 辅助函数：更新元素文本
function updateElement(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}


// 更新统计信息
function updatePostStats(posts) {
    if (!posts || !Array.isArray(posts)) return;

    const validPosts = posts.filter(post => post != null);
    const total = validPosts.length;
    const pending = validPosts.filter(p => p.status === 'pending' || p.status === 'published').length;
    const approved = validPosts.filter(p => p.status === 'approved').length;
    const rejected = validPosts.filter(p => p.status === 'rejected' || p.status === 'hidden').length;
    const deleted = validPosts.filter(p => p.status === 'deleted').length;

    updateElement('totalPostsCount', total);
    updateElement('pendingPostsCount', pending);
    updateElement('approvedPostsCount', approved);
    updateElement('rejectedPostsCount', rejected + deleted);

    updateBadge('pendingPostsBadge', pending);
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function () {
    // 为图片添加错误处理
    document.querySelectorAll('img').forEach(img => {
        img.onerror = function () {
            if (this.alt.includes('猫咪') || this.id.includes('Cat') || this.src.includes('cat')) {
                this.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgdmlld0JveD0iMCAwIDIwMCAyMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjIwMCIgaGVpZ2h0PSIyMDAiIGZpbGw9IiNmNWY1ZjUiIHJ4PSIxMCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTYiIGZpbGw9IiM2NjYiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj7pnZ7lm6A8L3RleHQ+PC9zdmc+';
            }
        };
    });

    // 如果有猫咪动态页面，自动加载数据
    setTimeout(() => {
        const catPostsSection = document.getElementById('cat-postsSection');
        if (catPostsSection && catPostsSection.style.display !== 'none') {
            loadCatPosts();
        }
    }, 500);
});


// 9. 系统通知管理功能
async function loadNotifications() {
    console.log('开始加载系统通知');

    try {
        const response = await authFetch('/api/notifications');

        if (!response.ok) {
            throw new Error('加载失败');
        }

        const data = await response.json();
        currentNotifications = data.code === 200 ? (data.data?.list || data.data || []) : [];

        const tableBody = getElement('notificationsTableBody');
        if (!tableBody) return;

        renderNotificationsTable(currentNotifications);

    } catch (error) {
        console.error('加载系统通知失败:', error);
        showError('加载系统通知失败: ' + error.message);
    }
}

// 渲染系统通知表格
function renderNotificationsTable(notifications) {
    const tableBody = getElement('notificationsTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    if (!notifications || notifications.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="9" style="text-align: center; padding: 40px 20px; color: #666;">
                    <div style="font-size: 48px; margin-bottom: 20px; opacity: 0.3;">📢</div>
                    <h4 style="margin-bottom: 10px;">暂无系统通知</h4>
                    <p>当前没有系统通知记录</p>
                </td>
            </tr>
        `;
        return;
    }

    notifications.forEach(notification => {
        const typeText = getNotificationTypeText(notification.type);
        const targetText = {
            'all': '所有用户',
            'student': '学生',
            'team_member': '队员',
            'team_leader': '队长',
            'admin': '管理员'
        }[notification.target_role] || notification.target_role || '所有用户';

        const urgentText = notification.is_urgent ? '紧急' : '普通';
        const statusText = notification.is_active ? '活跃' : '已关闭';

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${notification.id}</td>
            <td><strong>${notification.title}</strong></td>
            <td>${typeText}</td>
            <td>${targetText}</td>
            <td>
                <span class="status-badge ${notification.is_urgent ? 'status-error' : 'status-active'}">
                    ${urgentText}
                </span>
            </td>
            <td>${notification.creator_name || notification.created_by_user?.real_name || notification.created_by_user?.username || '系统'}</td>
            <td>${new Date(notification.created_at).toLocaleString()}</td>
            <td>
                <span class="status-badge ${notification.is_active ? 'status-active' : 'status-pending'}">
                    ${statusText}
                </span>
            </td>
            <td>
                <div class="table-actions">
                    <button class="btn btn-secondary btn-sm" onclick="viewNotificationDetail(${notification.id})">查看</button>
                    <button class="btn btn-primary btn-sm" onclick="editNotification(${notification.id})">编辑</button>
                    ${notification.is_active ? `
                        <button class="btn btn-warning btn-sm" onclick="toggleNotificationStatus(${notification.id}, false)">关闭</button>
                    ` : `
                        <button class="btn btn-success btn-sm" onclick="toggleNotificationStatus(${notification.id}, true)">启用</button>
                    `}
                </div>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

// 查看通知详情
async function viewNotificationDetail(notificationId) {
    try {
        const response = await authFetch(`/api/notifications/${notificationId}`);
        if (!response.ok) throw new Error('加载失败');

        const data = await response.json();
        const notification = data.data || notification;

        let detail = `通知ID：${notification.id}\n`;
        detail += `标题：${notification.title}\n`;
        detail += `内容：\n${notification.content}\n`;
        detail += `类型：${getNotificationTypeText(notification.type)}\n`;
        detail += `目标角色：${notification.target_role || '所有用户'}\n`;
        detail += `紧急程度：${notification.is_urgent ? '紧急' : '普通'}\n`;
        detail += `状态：${notification.is_active ? '活跃' : '已关闭'}\n`;
        detail += `发布人：${notification.creator_name || notification.created_by_user?.real_name || notification.created_by_user?.username || '系统'}\n`;
        detail += `发布时间：${new Date(notification.created_at).toLocaleString()}\n`;

        alert(detail);

    } catch (error) {
        console.error('查看通知详情失败:', error);
        alert('查看通知详情失败: ' + error.message);
    }
}

// 打开发布通知模态框
function openAddNotificationModal() {
    // 清空表单
    const form = getElement('addNotificationForm');
    if (form) {
        form.reset();
        // 设置默认值
        safeSetValue('notificationType', 'system');
        safeSetValue('notificationTarget', 'all');
        safeSetValue('notificationUrgent', 'false');
    }
    openModal('addNotificationModal');
}

// 发布新通知
async function addNewNotification() {
    const notificationData = {
        title: document.getElementById('notificationTitle').value,
        content: document.getElementById('notificationContent').value,
        type: document.getElementById('notificationType').value,
        target_role: document.getElementById('notificationTarget').value,
        is_urgent: document.getElementById('notificationUrgent').value === 'true'
    };

    if (!notificationData.title || !notificationData.content) {
        alert('请填写通知标题和内容');
        return;
    }

    try {
        const response = await authFetch('/api/notifications', {
            method: 'POST',
            body: JSON.stringify(notificationData)
        });

        if (response.ok) {
            const data = await response.json();
            if (data.code === 200) {
                alert('通知发布成功！');
                closeModal('addNotificationModal');
                loadNotifications();
            } else {
                alert('发布失败: ' + (data.message || '未知错误'));
            }
        } else {
            const data = await response.json();
            alert('发布失败: ' + (data.message || '未知错误'));
        }
    } catch (error) {
        console.error('发布通知失败:', error);
        alert('发布通知失败: ' + error.message);
    }
}

// 编辑通知
async function editNotification(notificationId) {
    try {
        const response = await authFetch(`/api/notifications/${notificationId}`);
        if (!response.ok) throw new Error('加载失败');

        const data = await response.json();
        const notification = data.data || notification;

        // 填充表单
        safeSetValue('editNotificationId', notification.id);
        safeSetValue('editNotificationTitle', notification.title);
        safeSetValue('editNotificationContent', notification.content);
        safeSetValue('editNotificationType', notification.type);
        safeSetValue('editNotificationTarget', notification.target_role);
        safeSetValue('editNotificationUrgent', notification.is_urgent ? 'true' : 'false');
        safeSetValue('editNotificationStatus', notification.is_active ? 'active' : 'inactive');

        openModal('editNotificationModal');

    } catch (error) {
        console.error('加载通知信息失败:', error);
        alert('加载通知信息失败: ' + error.message);
    }
}

// 更新通知
async function updateNotification() {
    const notificationId = document.getElementById('editNotificationId').value;
    const notificationData = {
        title: document.getElementById('editNotificationTitle').value,
        content: document.getElementById('editNotificationContent').value,
        type: document.getElementById('editNotificationType').value,
        target_role: document.getElementById('editNotificationTarget').value,
        is_urgent: document.getElementById('editNotificationUrgent').value === 'true',
        is_active: document.getElementById('editNotificationStatus').value === 'active'
    };

    if (!notificationData.title || !notificationData.content) {
        alert('请填写通知标题和内容');
        return;
    }

    try {
        const response = await authFetch(`/api/notifications/${notificationId}`, {
            method: 'PUT',
            body: JSON.stringify(notificationData)
        });

        if (response.ok) {
            const data = await response.json();
            if (data.code === 200) {
                alert('更新成功！');
                closeModal('editNotificationModal');
                loadNotifications();
            } else {
                alert('更新失败: ' + (data.message || '未知错误'));
            }
        } else {
            const data = await response.json();
            alert('更新失败: ' + (data.message || '未知错误'));
        }
    } catch (error) {
        console.error('更新通知失败:', error);
        alert('更新通知失败: ' + error.message);
    }
}

// 切换通知状态
async function toggleNotificationStatus(notificationId, activate) {
    const action = activate ? '启用' : '关闭';
    if (!confirm(`确定要${action}这个通知吗？`)) {
        return;
    }

    try {
        const response = await authFetch(`/api/notifications/${notificationId}`, {
            method: 'PUT',
            body: JSON.stringify({ is_active: activate })
        });

        if (response.ok) {
            const data = await response.json();
            if (data.code === 200) {
                alert(`${action}成功！`);
                loadNotifications();
            } else {
                alert(`${action}失败: ` + (data.message || '未知错误'));
            }
        } else {
            const data = await response.json();
            alert(`${action}失败: ` + (data.message || '未知错误'));
        }
    } catch (error) {
        console.error(`${action}通知失败:`, error);
        alert(`${action}通知失败: ` + error.message);
    }
}

// 搜索通知
function searchNotifications() {
    const searchTerm = document.getElementById('notificationSearch').value.toLowerCase();
    const filteredNotifications = currentNotifications.filter(notification =>
        (notification.title && notification.title.toLowerCase().includes(searchTerm)) ||
        (notification.content && notification.content.toLowerCase().includes(searchTerm))
    );
    renderNotificationsTable(filteredNotifications);
}

// 筛选通知
function filterNotifications() {
    const typeFilter = getElement('notificationTypeFilter')?.value;
    const statusFilter = getElement('notificationStatusFilter')?.value;

    const filteredNotifications = currentNotifications.filter(notification => {
        let match = true;

        if (typeFilter) {
            match = match && notification.type === typeFilter;
        }

        if (statusFilter) {
            const isActive = statusFilter === 'active';
            match = match && notification.is_active === isActive;
        }

        return match;
    });

    renderNotificationsTable(filteredNotifications);
}

// 通用辅助函数
function getElement(id) {
    return document.getElementById(id);
}

function safeSetText(elementId, text) {
    const element = getElement(elementId);
    if (element) {
        element.textContent = text;
    }
}

function safeSetValue(elementId, value) {
    const element = getElement(elementId);
    if (element) {
        element.value = value || '';
    }
}

function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'block';
        document.body.style.overflow = 'hidden';
    }
}


function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = 'auto';
    }
}

function toggleSidebar() {
    const sidebar = getElement('sidebar');
    if (sidebar) {
        sidebar.classList.toggle('collapsed');
    }
}

function toggleUserMenu() {
    if (confirm('确定要退出登录吗？')) {
        logout();
    }
}

// 通知函数
function showSuccess(message) {
    alert('✅ ' + message);
}

function showError(message) {
    alert('❌ ' + message);
}

function showWarning(message) {
    alert('⚠️ ' + message);
}

function getRoleName(role) {
    const roleMap = {
        'team_member': '队员',
        'team_leader': '队长',
        'admin': '管理员',
        'student': '学生'
    };
    return roleMap[role] || role;
}

function getNotificationTypeText(type) {
    const typeMap = {
        'system': '系统通知',
        'reminder': '提醒',
        'alert': '警报',
        'info': '信息'
    };
    return typeMap[type] || type;
}

function updateBadge(badgeId, count) {
    const badge = getElement(badgeId);
    if (badge) {
        if (count > 0) {
            badge.textContent = count;
            badge.style.display = 'inline-block';
        } else {
            badge.style.display = 'none';
        }
    }
}

// 添加缺失的模态框相关函数
function handleAlertModal(alertId) {
    const alert = currentAlerts.find(a => a.id == alertId);
    if (!alert) {
        alert('未找到通知记录');
        return;
    }

    safeSetValue('handleAlertId', alert.id);
    safeSetText('alertTypeDisplay', getNotificationTypeText(alert.type));
    safeSetText('alertLevelDisplay', alert.is_urgent ? '高危' : '中危');
    safeSetText('alertDescriptionDisplay', alert.content);

    openModal('handleAlertModal');
}

function handleAlert() {
    const alertId = document.getElementById('handleAlertId').value;
    const action = document.getElementById('handleAction').value;
    const notes = document.getElementById('handleNotes').value;

    if (!action || !notes) {
        alert('请选择处理操作并填写处理说明');
        return;
    }

    try {
        alert('处理异常功能需要后端支持，请联系管理员配置相应API');
        closeModal('handleAlertModal');
        // 这里应该调用API来处理异常
        // 暂时只更新前端状态
        const alert = currentAlerts.find(a => a.id == alertId);
        if (alert) {
            alert.is_active = false;
        }
        loadAbnormalAlerts();
    } catch (error) {
        console.error('处理异常失败:', error);
        alert('处理异常失败: ' + error.message);
    }
}

// 页面加载完成后添加字段
document.addEventListener('DOMContentLoaded', function () {
    // 为新增猫咪表单添加缺失的字段
    const addCatForm = getElement('addCatForm');
    if (addCatForm) {
        // 检查是否已添加绝育和疫苗接种字段
        if (!document.getElementById('catSterilization')) {
            const sterilizationDiv = document.createElement('div');
            sterilizationDiv.className = 'form-group';
            sterilizationDiv.innerHTML = `
                <label for="catSterilization">绝育情况</label>
                <select id="catSterilization" class="form-control">
                    <option value="unknown">未知</option>
                    <option value="yes">已绝育</option>
                    <option value="no">未绝育</option>
                </select>
            `;
            addCatForm.insertBefore(sterilizationDiv, addCatForm.querySelector('.form-group:last-child'));
        }

        if (!document.getElementById('catVaccination')) {
            const vaccinationDiv = document.createElement('div');
            vaccinationDiv.className = 'form-group';
            vaccinationDiv.innerHTML = `
                <label for="catVaccination">疫苗接种</label>
                <select id="catVaccination" class="form-control">
                    <option value="unknown">未知</option>
                    <option value="vaccinated">已接种</option>
                    <option value="not_vaccinated">未接种</option>
                </select>
            `;
            addCatForm.insertBefore(vaccinationDiv, addCatForm.querySelector('.form-group:last-child'));
        }

        if (!document.getElementById('catPersonality')) {
            const personalityDiv = document.createElement('div');
            personalityDiv.className = 'form-group';
            personalityDiv.innerHTML = `
                <label for="catPersonality">性格特点</label>
                <textarea id="catPersonality" class="form-control" rows="2" placeholder="猫咪的性格特点..."></textarea>
            `;
            // 插入到健康状态字段之后
            const healthGroup = addCatForm.querySelector('[for="catHealth"]')?.parentNode;
            if (healthGroup) {
                healthGroup.parentNode.insertBefore(personalityDiv, healthGroup.nextSibling);
            }
        }
    }
});
// 权限检查函数
function checkLeaderPermission(action = '操作') {
    const currentUserRole = currentUser ? currentUser.role : 'team_member';
    const isLeaderOrAdmin = currentUserRole === 'team_leader' || currentUserRole === 'admin';

    if (!isLeaderOrAdmin) {
        alert(`只有队长和管理员可以${action}`);
        return false;
    }
    return true;
}

// 检查是否是自己
function isCurrentUser(memberId) {
    return currentUser && memberId == currentUser.id;
}

// 检查是否可以删除
function canDeleteMember(memberId) {
    if (isCurrentUser(memberId)) {
        alert('不能删除自己的账户');
        return false;
    }
    return checkLeaderPermission('删除队员');
}

// 检查是否可以编辑
function canEditMember(memberId) {
    if (isCurrentUser(memberId)) {
        // 可以编辑自己的信息
        return true;
    }
    return checkLeaderPermission('编辑队员信息');
}
// 加载任务分配页面数据
// 修改 loadMemberTasks 函数，正确显示从数据库获取的任务
async function loadMemberTasks() {
    console.log('开始加载任务列表');

    try {
        showLoading('tasksTableBody', '正在加载任务列表...');

        // 使用正确的API端点，获取所有任务
        const response = await authFetch('/api/tasks?limit=50&order=created_at_desc');

        if (!response.ok) {
            throw new Error(`加载失败: ${response.status}`);
        }

        const data = await response.json();
        console.log('任务API响应数据:', data);

        // 适配不同的响应格式
        let tasks = [];
        if (data.code === 200) {
            if (data.data && Array.isArray(data.data)) {
                tasks = data.data;
            } else if (data.data && data.data.list && Array.isArray(data.data.list)) {
                tasks = data.data.list;
            } else if (Array.isArray(data.list)) {
                tasks = data.list;
            }
        }

        currentTasks = tasks;
        console.log(`加载到 ${tasks.length} 个任务`);

        // 渲染任务表格
        renderTasksTable(tasks);

    } catch (error) {
        console.error('加载任务列表失败:', error);
        showError('加载任务列表失败: ' + error.message);
    }
}

// 渲染任务表格
// 修改后的 renderTasksTable 函数
// 修改 renderTasksTable 函数，适配数据库字段
function renderTasksTable(tasks) {
    const tbody = document.getElementById('tasksTableBody');
    if (!tbody) {
        console.error('未找到任务表格tbody');
        return;
    }

    if (!tasks || tasks.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="text-center" style="padding: 40px 20px;">
                    <div style="font-size: 48px; margin-bottom: 20px; opacity: 0.3;">📝</div>
                    <h4 style="margin-bottom: 10px;">暂无任务</h4>
                    <p>当前没有分配的任务</p>
                    <button class="btn btn-primary btn-sm" onclick="openAssignTaskModal()">
                        分配新任务
                    </button>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = '';

    tasks.forEach(task => {
        // 处理显示数据
        const taskTitle = escapeHtml(task.title || '无标题');
        const taskDesc = escapeHtml(task.description || '');
        const taskType = mapTaskTypeFromDB(task.task_type);
        const assigneeName = escapeHtml(task.assigned_to_name || task.assignee_name || '未分配');
        const assignerName = escapeHtml(task.assigned_by_name || task.assigner_name || '系统');

        // 格式化日期
        const dueDate = task.due_date ? formatDate(task.due_date) : '无';
        const isOverdue = task.due_date &&
            new Date(task.due_date) < new Date() &&
            task.status !== 'completed' &&
            task.status !== 'cancelled';

        // 状态显示
        const statusInfo = getTaskStatusInfo(task.status);

        const row = document.createElement('tr');
        row.innerHTML = `
        <td>#${task.id}</td>
        <td>
            <strong>${taskTitle}</strong>
            ${taskDesc ? `<br><small class="text-muted">${taskDesc.substring(0, 50)}${taskDesc.length > 50 ? '...' : ''}</small>` : ''}
            <br><small class="text-info">由 ${assignerName} 分配</small>
        </td>
        <td>
            <span class="badge badge-type-${task.task_type}">
                ${taskType}
            </span>
        </td>
        <td>${assigneeName}</td>
        <td>
            ${dueDate}
            ${isOverdue ? '<br><span class="text-danger"><small>(已过期)</small></span>' : ''}
        </td>
        <td>
            <span class="badge ${statusInfo.class}" style="${statusInfo.style}">
                ${statusInfo.text}
            </span>
        </td>
        <td>${task.created_at ? formatDateTime(task.created_at) : '未知'}</td>
        <td>
            <div class="action-buttons">
                <button class="btn btn-sm btn-info" onclick="viewTaskDetail(${task.id})" title="查看详情">
                    <i class="fas fa-eye"></i> 查看
                </button>
                ${task.status === 'pending' ? `
                    <button class="btn btn-sm btn-primary" onclick="updateTaskStatus(${task.id}, 'in_progress')" title="开始任务">
                        <i class="fas fa-play"></i> 开始
                    </button>
                ` : ''}
                ${task.status === 'in_progress' ? `
                    <button class="btn btn-sm btn-success" onclick="updateTaskStatus(${task.id}, 'completed')" title="标记完成">
                        <i class="fas fa-check"></i> 完成
                    </button>
                ` : ''}
                ${task.status === 'pending' || task.status === 'in_progress' ? `
                    <button class="btn btn-sm btn-warning" onclick="updateTaskStatus(${task.id}, 'cancelled')" title="取消任务">
                        <i class="fas fa-times"></i> 取消
                    </button>
                ` : ''}
            </div>
        </td>
    `;

        // 为过期任务添加样式
        if (isOverdue) {
            row.classList.add('table-warning');
        }

        tbody.appendChild(row);
    });
}

// 获取任务状态信息
function getTaskStatusInfo(status) {
    const statusMap = {
        'pending': {
            text: '待处理',
            class: 'badge-warning',
            style: 'background-color: #ffc107; color: #212529;'
        },
        'in_progress': {
            text: '进行中',
            class: 'badge-info',
            style: 'background-color: #17a2b8; color: white;'
        },
        'completed': {
            text: '已完成',
            class: 'badge-success',
            style: 'background-color: #28a745; color: white;'
        },
        'cancelled': {
            text: '已取消',
            class: 'badge-secondary',
            style: 'background-color: #6c757d; color: white;'
        }
    };

    return statusMap[status] || { text: status, class: 'badge-secondary', style: '' };
}

// 查看任务详情
async function viewTaskDetail(taskId) {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`/api/tasks/${taskId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) {
            throw new Error('获取任务详情失败');
        }

        const data = await response.json();
        const task = data.code === 200 ? data.data : data;

        const modalContent = `
            <div class="task-detail">
                <h4>任务详情 #${task.id}</h4>
                <div class="detail-section">
                    <h5>基本信息</h5>
                    <div class="detail-row">
                        <strong>任务标题：</strong>${escapeHtml(task.title)}
                    </div>
                    <div class="detail-row">
                        <strong>任务描述：</strong>
                        <div class="description-box">${escapeHtml(task.description) || '无'}</div>
                    </div>
                    <div class="detail-row">
                        <strong>任务类型：</strong>
                        <span class="badge badge-type-${task.task_type}">${getTaskTypeName(task.task_type)}</span>
                    </div>
                    <div class="detail-row">
                        <strong>优先级：</strong>
                        <span class="badge badge-priority-${task.priority}">${getPriorityName(task.priority)}</span>
                    </div>
                </div>
                
                <div class="detail-section">
                    <h5>分配信息</h5>
                    <div class="detail-row">
                        <strong>分配人：</strong>${escapeHtml(task.assigned_by_name) || '未知'}
                    </div>
                    <div class="detail-row">
                        <strong>执行人：</strong>${escapeHtml(task.assigned_to_name) || '未分配'}
                    </div>
                    <div class="detail-row">
                        <strong>截止时间：</strong>${task.due_date ? formatDate(task.due_date) : '无'}
                    </div>
                </div>
                
                <div class="detail-section">
                    <h5>状态信息</h5>
                    <div class="detail-row">
                        <strong>当前状态：</strong>
                        <span class="badge badge-status-${task.status}">${getTaskStatusName(task.status)}</span>
                    </div>
                    <div class="detail-row">
                        <strong>创建时间：</strong>${formatDateTime(task.created_at)}
                    </div>
                    <div class="detail-row">
                        <strong>最后更新：</strong>${formatDateTime(task.updated_at)}
                    </div>
                    ${task.completed_at ? `
                        <div class="detail-row">
                            <strong>完成时间：</strong>${formatDateTime(task.completed_at)}
                        </div>
                    ` : ''}
                </div>
                
                ${task.feedback ? `
                    <div class="detail-section">
                        <h5>反馈信息</h5>
                        <div class="feedback-box">${escapeHtml(task.feedback)}</div>
                    </div>
                ` : ''}
            </div>
        `;

        showCustomModal(`任务详情 #${task.id}`, modalContent);

    } catch (error) {
        console.error('查看任务详情失败:', error);
        alert('查看任务详情失败: ' + error.message);
    }
}


// 更新任务状态
// 修改后的 updateTaskStatus 函数
// 修改 updateTaskStatus 函数，适配数据库状态
async function updateTaskStatus(taskId, newStatus) {
    try {
        const dbStatus = newStatus === 'start' ? 'in_progress' : newStatus;
        const statusText = getTaskStatusInfo(dbStatus).text;

        if (!confirm(`确定要将任务状态改为"${statusText}"吗？`)) {
            return;
        }

        // 如果是完成任务，询问反馈
        let feedback = '';
        if (dbStatus === 'completed') {
            feedback = prompt('请输入任务完成反馈（可选）：', '');
            if (feedback === null) {
                return; // 用户取消
            }
        }

        // 构建更新数据 - 🔥 注意：不要发送时间戳字段！
        const updateData = {
            status: dbStatus
        };

        if (feedback !== null && feedback.trim() !== '') {
            updateData.feedback = feedback;
        }

        console.log('🔄 更新任务状态:', updateData);

        const response = await authFetch(`/api/tasks/${taskId}`, {
            method: 'PUT',
            body: JSON.stringify(updateData)  // 🔥 只发送必要的字段
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || '更新任务状态失败');
        }

        const data = await response.json();
        if (data.code === 200) {
            alert('✅ 任务状态更新成功！');
            // 刷新任务列表
            if (typeof loadMemberTasks === 'function') {
                loadMemberTasks();
            }
        } else {
            alert('❌ 更新失败: ' + (data.message || '未知错误'));
        }

    } catch (error) {
        console.error('❌ 更新任务状态失败:', error);
        alert('更新任务状态失败: ' + error.message);
    }
}


// 格式化日期
function formatDate(dateString) {
    if (!dateString) return '';
    try {
        const date = new Date(dateString);
        return date.toLocaleDateString('zh-CN');
    } catch (e) {
        return dateString;
    }
}

// 格式化日期时间
function formatDateTime(dateTimeString) {
    if (!dateTimeString) return '';
    try {
        const date = new Date(dateTimeString);
        return date.toLocaleString('zh-CN');
    } catch (e) {
        return dateTimeString;
    }
}

// HTML转义
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 过滤任务
function filterTasks() {
    loadTasks();
}

// 辅助函数
// 修改任务类型名称映射
function getTaskTypeName(type) {
    const types = {
        'rescue': '救助',
        'feed': '喂养',
        'medical': '医疗护理',
        'other': '其他' // 数据库中没有care，映射到other
    };
    return types[type] || type;
}

// 修改任务状态名称映射
function getTaskStatusName(status) {
    const statuses = {
        'pending': '待分配',
        'in_progress': '进行中', // 数据库中无assigned，用in_progress代替
        'completed': '已完成',
        'cancelled': '已取消'
    };
    return statuses[status] || status;
}
function getPriorityName(priority) {
    const priorities = {
        'high': '高',
        'medium': '中',
        'low': '低'
    };
    return priorities[priority] || priority;
}

function getRoleName(role) {
    const roles = {
        'team_member': '队员',
        'team_leader': '队长',
        'admin': '管理员'
    };
    return roles[role] || role;
}

function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('zh-CN');
}

function formatDateTime(dateTimeString) {
    if (!dateTimeString) return '';
    const date = new Date(dateTimeString);
    return date.toLocaleString('zh-CN');
}

// HTML转义函数，防止XSS攻击
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
// 加载页面数据
// 加载页面数据
function loadSectionData(sectionId) {
    console.log('加载页面数据:', sectionId);

    switch (sectionId) {
        case 'dashboard':
            loadDashboardData();
            break;
        case 'members':
            loadMembers();
            break;
        case 'all-users':
            loadAllUsers();
            break;
        case 'cats':
            loadCatsData();
            break;
        case 'cat-cards':
            loadCatCards();
            break;
        case 'rescue-tasks':
            // 确保这个函数被正确调用
            loadRescueTasks();
            break;
        case 'adoption-review':
            loadAdoptionReviews();
            break;
        case 'adoption-feedback':
            loadAdoptionFeedbacks();
            break;
        case 'abnormal-alerts':
            loadAbnormalAlerts();
            break;
        case 'notifications':
            loadNotifications();
            break;
        case 'system-logs':
            loadSystemLogs();
            break;
        default:
            console.log('未知页面:', sectionId);
    }
}

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', function () {
    // 如果存在任务表格，加载任务数据
    const tasksTableBody = document.getElementById('tasksTableBody');
    if (tasksTableBody && typeof loadTasks === 'function') {
        loadTasks();
    }

    // 绑定分配任务按钮事件
    const assignTaskBtn = document.querySelector('button[onclick="openAssignTaskModal()"]');
    if (assignTaskBtn) {
        assignTaskBtn.addEventListener('click', function (e) {
            e.preventDefault();
            openAssignTaskModal();
        });
    }
});