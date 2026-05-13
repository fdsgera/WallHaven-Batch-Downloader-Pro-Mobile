// 全局变量
let currentTaskId = null;
let currentPreviewIndex = 0;
let totalImages = 0;
let statusCheckInterval = null;
let metadata = [];

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    loadConfig();
    checkDarkMode();
    loadLanguage();
});

// 加载配置
async function loadConfig() {
    try {
        const response = await fetch('/api/config');
        const config = await response.json();
        
        if (config.keyword) document.getElementById('keyword').value = config.keyword;
        if (config.target) document.getElementById('count').value = config.target;
        if (config.category_general !== undefined) document.getElementById('category_general').checked = config.category_general;
        if (config.category_anime !== undefined) document.getElementById('category_anime').checked = config.category_anime;
        if (config.category_people !== undefined) document.getElementById('category_people').checked = config.category_people;
        if (config.purity_sfw !== undefined) document.getElementById('purity_sfw').checked = config.purity_sfw;
        if (config.purity_sketchy !== undefined) document.getElementById('purity_sketchy').checked = config.purity_sketchy;
        if (config.purity_nsfw !== undefined) document.getElementById('purity_nsfw').checked = config.purity_nsfw;
        if (config.api_key) document.getElementById('api_key').value = config.api_key;
    } catch (error) {
        console.error('加载配置失败:', error);
    }
}

// 保存配置
async function saveConfig() {
    const config = {
        keyword: document.getElementById('keyword').value,
        target: parseInt(document.getElementById('count').value),
        category_general: document.getElementById('category_general').checked,
        category_anime: document.getElementById('category_anime').checked,
        category_people: document.getElementById('category_people').checked,
        purity_sfw: document.getElementById('purity_sfw').checked,
        purity_sketchy: document.getElementById('purity_sketchy').checked,
        purity_nsfw: document.getElementById('purity_nsfw').checked,
        api_key: document.getElementById('api_key').value
    };
    
    try {
        const response = await fetch('/api/config', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(config)
        });
        
        const result = await response.json();
        if (result.success) {
            showToast('配置已保存', 'success');
        }
    } catch (error) {
        console.error('保存配置失败:', error);
        showToast('保存配置失败', 'error');
    }
}

// 开始下载
async function startDownload() {
    // 验证输入
    const keyword = document.getElementById('keyword').value.trim();
    if (!keyword) {
        showToast('请输入搜索关键词', 'error');
        return;
    }
    
    const count = parseInt(document.getElementById('count').value);
    if (!count || count <= 0 || count > 200) {
        showToast('下载数量必须在 1-200 之间', 'error');
        return;
    }
    
    // 检查分类
    const hasCategory = document.getElementById('category_general').checked ||
                       document.getElementById('category_anime').checked ||
                       document.getElementById('category_people').checked;
    if (!hasCategory) {
        showToast('请至少选择一个图片分类', 'error');
        return;
    }
    
    // 检查分级
    const hasPurity = document.getElementById('purity_sfw').checked ||
                     document.getElementById('purity_sketchy').checked ||
                     document.getElementById('purity_nsfw').checked;
    if (!hasPurity) {
        showToast('请至少选择一个内容分级', 'error');
        return;
    }
    
    // 检查 NSFW
    if (document.getElementById('purity_nsfw').checked && !document.getElementById('api_key').value) {
        showToast('访问限制级内容需要 API Key', 'error');
        return;
    }
    
    // 保存配置
    await saveConfig();
    
    // 准备数据
    const data = {
        keyword: keyword,
        target: count,
        category_general: document.getElementById('category_general').checked,
        category_anime: document.getElementById('category_anime').checked,
        category_people: document.getElementById('category_people').checked,
        purity_sfw: document.getElementById('purity_sfw').checked,
        purity_sketchy: document.getElementById('purity_sketchy').checked,
        purity_nsfw: document.getElementById('purity_nsfw').checked,
        api_key: document.getElementById('api_key').value
    };
    
    try {
        const response = await fetch('/api/start', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });
        
        const result = await response.json();
        
        if (result.success) {
            currentTaskId = result.task_id;
            
            // 更新 UI
            document.getElementById('startBtn').disabled = true;
            document.getElementById('stopBtn').disabled = false;
            document.getElementById('progressSection').style.display = 'block';
            document.getElementById('completeSection').style.display = 'none';
            
            addLog('🚀 下载任务已启动');
            addLog(`📋 任务ID: ${currentTaskId}`);
            
            // 开始轮询状态
            startStatusCheck();
        } else {
            showToast(result.message, 'error');
        }
    } catch (error) {
        console.error('启动下载失败:', error);
        showToast('启动下载失败', 'error');
    }
}

// 停止下载
async function stopDownload() {
    if (!currentTaskId) return;
    
    try {
        const response = await fetch(`/api/stop/${currentTaskId}`, {
            method: 'POST'
        });
        
        const result = await response.json();
        
        if (result.success) {
            addLog('⏸️ 下载已停止');
            stopStatusCheck();
            document.getElementById('startBtn').disabled = false;
            document.getElementById('stopBtn').disabled = true;
        }
    } catch (error) {
        console.error('停止下载失败:', error);
        showToast('停止下载失败', 'error');
    }
}

// 开始状态检查
function startStatusCheck() {
    if (statusCheckInterval) {
        clearInterval(statusCheckInterval);
    }
    
    statusCheckInterval = setInterval(checkStatus, 2000);
    checkStatus(); // 立即检查一次
}

// 停止状态检查
function stopStatusCheck() {
    if (statusCheckInterval) {
        clearInterval(statusCheckInterval);
        statusCheckInterval = null;
    }
}

// 检查任务状态
async function checkStatus() {
    if (!currentTaskId) return;
    
    try {
        const response = await fetch(`/api/status/${currentTaskId}`);
        const result = await response.json();
        
        if (result.success) {
            const data = result.data;
            
            // 更新进度
            updateProgress(data.progress, data.downloaded, data.total);
            
            // 更新日志
            if (data.message) {
                addLog(data.message);
            }
            
            // 更新元数据
            if (data.metadata && data.metadata.length > 0) {
                metadata = data.metadata;
                totalImages = data.total;
                
                // 启用预览
                if (data.status === 'downloading' || data.status === 'completed') {
                    enablePreview();
                }
            }
            
            // 检查是否完成
            if (data.status === 'completed') {
                stopStatusCheck();
                showComplete(data.downloaded);
                document.getElementById('startBtn').disabled = false;
                document.getElementById('stopBtn').disabled = true;
            } else if (data.status === 'error' || data.status === 'stopped') {
                stopStatusCheck();
                document.getElementById('startBtn').disabled = false;
                document.getElementById('stopBtn').disabled = true;
            }
        }
    } catch (error) {
        console.error('检查状态失败:', error);
    }
}

// 更新进度
function updateProgress(progress, downloaded, total) {
    document.getElementById('progressFill').style.width = `${progress}%`;
    document.getElementById('progressText').textContent = `${Math.round(progress)}%`;
    document.getElementById('progressInfo').textContent = `已下载 ${downloaded}/${total} 张`;
}

// 添加日志
function addLog(message) {
    const logContent = document.getElementById('logContent');
    const logItem = document.createElement('p');
    logItem.className = 'log-item';
    logItem.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    logContent.appendChild(logItem);
    logContent.scrollTop = logContent.scrollHeight;
}

// 清空日志
function clearLog() {
    document.getElementById('logContent').innerHTML = '<p class="log-item">日志已清空</p>';
}

// 启用预览
function enablePreview() {
    if (metadata.length === 0) return;
    
    document.getElementById('previewSection').style.display = 'block';
    currentPreviewIndex = 0;
    showPreviewImage();
}

// 显示预览图片
async function showPreviewImage() {
    if (!currentTaskId || currentPreviewIndex < 0 || currentPreviewIndex >= metadata.length) {
        return;
    }
    
    // 更新计数器
    document.getElementById('previewCounter').textContent = `${currentPreviewIndex + 1}/${totalImages}`;
    
    // 显示加载状态
    document.getElementById('previewLoading').style.display = 'block';
    document.getElementById('previewImage').style.display = 'none';
    
    try {
        const img = document.getElementById('previewImage');
        img.src = `/api/preview/${currentTaskId}/${currentPreviewIndex}`;
        
        img.onload = function() {
            document.getElementById('previewLoading').style.display = 'none';
            img.style.display = 'block';
        };
        
        img.onerror = function() {
            document.getElementById('previewLoading').style.display = 'none';
            showToast('图片加载失败', 'error');
        };
    } catch (error) {
        console.error('加载预览失败:', error);
        document.getElementById('previewLoading').style.display = 'none';
        showToast('图片加载失败', 'error');
    }
}

// 上一张图片
function previousImage() {
    if (currentPreviewIndex > 0) {
        currentPreviewIndex--;
        showPreviewImage();
    }
}

// 下一张图片
function nextImage() {
    if (currentPreviewIndex < metadata.length - 1) {
        currentPreviewIndex++;
        showPreviewImage();
    }
}

// 显示完成界面
function showComplete(count) {
    document.getElementById('completeSection').style.display = 'block';
    document.getElementById('completeInfo').textContent = `已成功下载 ${count} 张图片`;
    addLog('🎉 所有图片下载完成！');
}

// 下载 ZIP
function downloadZip() {
    if (!currentTaskId) return;
    
    window.location.href = `/api/download/${currentTaskId}`;
    showToast('正在打包下载...', 'success');
}

// 切换设置面板
function toggleSettings() {
    const panel = document.getElementById('settingsPanel');
    panel.classList.toggle('active');
}

// 切换 API Key 区域
function toggleApiKey() {
    const content = document.getElementById('apiKeySection');
    content.classList.toggle('active');
}

// 切换深色模式
function toggleDarkMode() {
    const isDark = document.getElementById('darkModeToggle').checked;
    document.body.classList.toggle('dark-mode', isDark);
    localStorage.setItem('darkMode', isDark);
}

// 检查深色模式
function checkDarkMode() {
    const isDark = localStorage.getItem('darkMode') === 'true';
    document.getElementById('darkModeToggle').checked = isDark;
    document.body.classList.toggle('dark-mode', isDark);
}

// 切换语言
function changeLanguage() {
    const lang = document.getElementById('languageSelect').value;
    localStorage.setItem('language', lang);
    showToast('语言切换功能开发中', 'info');
}

// 加载语言
function loadLanguage() {
    const lang = localStorage.getItem('language') || 'zh';
    document.getElementById('languageSelect').value = lang;
}

// 显示免责声明
function showDisclaimer() {
    const content = `
        <h4>⚠️ 免责声明</h4>
        <p><strong>【中文版】</strong></p>
        <ol>
            <li><strong>版权声明：</strong>本项目仅作为技术交流与辅助工具开发。所有下载的图片版权均归原作者及 Wallhaven.cc 所有。请用户严格遵守相关版权法规，严禁将使用本软件下载的图像用于任何商业用途。</li>
            <li><strong>账号与网络风险：</strong>尽管本软件内置了限流机制，但极高频率的批量请求仍可能触发 Wallhaven 的反爬虫机制，导致您的 IP 地址或账号被封禁。由于滥用本软件造成的任何封禁或网络限制，开发者概不负责。</li>
            <li><strong>内容警告：</strong>软件涉及的特定分级内容（如 NSFW）需用户自行提供 API 密钥方可访问。用户必须确保其行为完全符合所在国家/地区的法律法规，并承诺已达到访问此类内容的法定年龄。</li>
            <li><strong>按"原样"提供：</strong>本软件按"原样"免费提供。开发者不对软件的永久可用性、第三方接口变动造成的失效、或使用过程中可能发生的数据丢失承担任何连带法律责任。</li>
        </ol>
    `;
    showModal('免责声明', content);
}

// 显示关于
function showAbout() {
    const content = `
        <h4>📱 关于 Wallhaven 移动端下载器</h4>
        <p><strong>版本：</strong>1.0.0</p>
        <p><strong>功能特点：</strong></p>
        <ul>
            <li>✅ 响应式设计，完美适配手机</li>
            <li>✅ 支持中文关键词自动翻译</li>
            <li>✅ 实时预览下载的图片</li>
            <li>✅ 批量下载并打包为 ZIP</li>
            <li>✅ 深色模式支持</li>
            <li>✅ 配置自动保存</li>
        </ul>
        <p><strong>技术栈：</strong></p>
        <ul>
            <li>后端：Flask + Python</li>
            <li>前端：HTML5 + CSS3 + JavaScript</li>
            <li>API：Wallhaven API v1</li>
        </ul>
        <p><strong>开源地址：</strong></p>
        <p><a href="https://github.com" target="_blank">GitHub</a></p>
    `;
    showModal('关于', content);
}

// 显示模态框
function showModal(title, content) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = content;
    document.getElementById('modal').classList.add('active');
}

// 关闭模态框
function closeModal() {
    document.getElementById('modal').classList.remove('active');
}

// 显示提示
function showToast(message, type = 'info') {
    // 创建提示元素
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    
    // 添加样式
    toast.style.cssText = `
        position: fixed;
        top: 80px;
        left: 50%;
        transform: translateX(-50%);
        background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6'};
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        z-index: 9999;
        animation: slideDown 0.3s ease;
    `;
    
    document.body.appendChild(toast);
    
    // 3秒后移除
    setTimeout(() => {
        toast.style.animation = 'slideUp 0.3s ease';
        setTimeout(() => {
            document.body.removeChild(toast);
        }, 300);
    }, 3000);
}

// 添加动画样式
const style = document.createElement('style');
style.textContent = `
    @keyframes slideDown {
        from {
            opacity: 0;
            transform: translate(-50%, -20px);
        }
        to {
            opacity: 1;
            transform: translate(-50%, 0);
        }
    }
    
    @keyframes slideUp {
        from {
            opacity: 1;
            transform: translate(-50%, 0);
        }
        to {
            opacity: 0;
            transform: translate(-50%, -20px);
        }
    }
`;
document.head.appendChild(style);

// 触摸滑动支持（预览图片）
let touchStartX = 0;
let touchEndX = 0;

document.getElementById('previewImage')?.addEventListener('touchstart', function(e) {
    touchStartX = e.changedTouches[0].screenX;
});

document.getElementById('previewImage')?.addEventListener('touchend', function(e) {
    touchEndX = e.changedTouches[0].screenX;
    handleSwipe();
});

function handleSwipe() {
    if (touchEndX < touchStartX - 50) {
        // 向左滑动 - 下一张
        nextImage();
    }
    if (touchEndX > touchStartX + 50) {
        // 向右滑动 - 上一张
        previousImage();
    }
}
