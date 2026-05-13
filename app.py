"""
WallHaven 批量下载器 - 移动端版本
基于 Flask 的 Web 应用，支持手机浏览器访问
"""

from flask import Flask, render_template, request, jsonify, send_file, session
from flask_cors import CORS
import requests
from PIL import Image
from io import BytesIO
import os
import json
import time
from pathlib import Path
from deep_translator import GoogleTranslator
import re
import threading
import uuid
from datetime import datetime
import zipfile

app = Flask(__name__)
app.secret_key = 'wallhaven_mobile_secret_key_2024'
CORS(app)

# 配置
UPLOAD_FOLDER = 'downloads'
CONFIG_FILE = 'mobile_config.json'
Path(UPLOAD_FOLDER).mkdir(exist_ok=True)

# 全局下载任务管理
download_tasks = {}


class ConfigManager:
    """配置管理器"""
    
    @staticmethod
    def save_config(config_data):
        """保存配置到文件"""
        with open(CONFIG_FILE, 'w', encoding='utf-8') as f:
            json.dump(config_data, f, ensure_ascii=False, indent=2)
    
    @staticmethod
    def load_config():
        """从文件加载配置"""
        if os.path.exists(CONFIG_FILE):
            try:
                with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
                    return json.load(f)
            except:
                return {}
        return {}


class WallhavenDownloader:
    """Wallhaven 下载器核心类"""
    
    # 专有名词字典（与桌面版相同）
    PROPER_NOUNS = {
        '原神': 'genshin impact',
        '胡桃': 'hu tao',
        '雷电将军': 'raiden shogun',
        '甘雨': 'ganyu',
        '刻晴': 'keqing',
        '风景': 'landscape',
        '动漫': 'anime',
        '自然': 'nature',
        '城市': 'city',
        '夜景': 'night',
        '星空': 'starry sky',
    }
    
    def __init__(self, task_id, keyword, target, 
                 category_general=True, category_anime=True, category_people=False,
                 purity_sfw=True, purity_sketchy=True, purity_nsfw=False,
                 api_key=None):
        self.task_id = task_id
        self.keyword = keyword
        self.target = target
        self.category_general = category_general
        self.category_anime = category_anime
        self.category_people = category_people
        self.purity_sfw = purity_sfw
        self.purity_sketchy = purity_sketchy
        self.purity_nsfw = purity_nsfw
        self.api_key = api_key
        
        self.running = False
        self.metadata = []
        self.progress = 0
        self.status = 'idle'
        self.message = ''
        self.downloaded_files = []
        
        self.headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
        self.base_url = 'https://wallhaven.cc/api/v1/search'
        
        # 创建任务专属目录
        self.save_dir = os.path.join(UPLOAD_FOLDER, task_id)
        Path(self.save_dir).mkdir(parents=True, exist_ok=True)
    
    def contains_chinese(self, text):
        """检查文本是否包含中文字符"""
        return bool(re.search(r'[\u4e00-\u9fff]', text))
    
    def translate_to_english(self, text):
        """将中文翻译成英文"""
        if text in self.PROPER_NOUNS:
            return self.PROPER_NOUNS[text], True
        
        if not self.contains_chinese(text):
            return text, False
        
        try:
            translator = GoogleTranslator(source='zh-CN', target='en')
            translated = translator.translate(text)
            return translated, True
        except Exception as e:
            return text, False
    
    def log(self, message):
        """记录日志"""
        self.message = message
        print(f"[{self.task_id}] {message}")
    
    def collect_metadata(self):
        """收集图片元数据"""
        self.log("📋 开始收集图片元数据...")
        self.status = 'collecting'
        
        # 翻译关键词
        translated_keyword, was_translated = self.translate_to_english(self.keyword)
        if was_translated:
            self.log(f"🌐 翻译: {self.keyword} -> {translated_keyword}")
        
        # 构建分类参数
        category_str = ''
        category_str += '1' if self.category_general else '0'
        category_str += '1' if self.category_anime else '0'
        category_str += '1' if self.category_people else '0'
        
        # 构建纯度参数
        purity_str = ''
        purity_str += '1' if self.purity_sfw else '0'
        purity_str += '1' if self.purity_sketchy else '0'
        purity_str += '1' if self.purity_nsfw else '0'
        
        page = 1
        collected = 0
        
        while collected < self.target and self.running:
            params = {
                'q': translated_keyword,
                'categories': category_str,
                'purity': purity_str,
                'page': page
            }
            
            if self.api_key:
                params['apikey'] = self.api_key
            
            try:
                resp = requests.get(self.base_url, params=params, headers=self.headers, timeout=10)
                resp.raise_for_status()
                data = resp.json()
                
                if 'data' not in data or not data['data']:
                    self.log(f"⚠️ 第 {page} 页没有更多结果")
                    break
                
                items = data['data']
                for item in items:
                    if collected >= self.target:
                        break
                    
                    img_url = item['path']
                    thumb_url = item.get('thumbs', {}).get('large', item['path'])
                    ext = os.path.splitext(img_url)[1]
                    
                    self.metadata.append({
                        'url': img_url,
                        'thumb': thumb_url,
                        'ext': ext,
                        'index': collected + 1
                    })
                    collected += 1
                
                self.log(f"📊 已收集 {collected}/{self.target} 张")
                page += 1
                time.sleep(0.5)
                
            except Exception as e:
                self.log(f"❌ 收集失败: {e}")
                break
        
        self.log(f"✅ 元数据收集完成！共 {len(self.metadata)} 张")
    
    def start(self):
        """开始下载"""
        self.running = True
        
        try:
            # 收集元数据
            self.collect_metadata()
            
            if not self.metadata:
                self.log("❌ 没有找到图片")
                self.status = 'error'
                return
            
            # 开始下载
            self.log("🚀 开始下载图片...")
            self.status = 'downloading'
            
            for meta in self.metadata:
                if not self.running:
                    self.log("⏸️ 下载已停止")
                    self.status = 'stopped'
                    break
                
                img_url = meta['url']
                ext = meta['ext']
                index = meta['index']
                filename = f"{index:04d}{ext}"
                filepath = os.path.join(self.save_dir, filename)
                
                try:
                    img_resp = requests.get(img_url, headers=self.headers, stream=True, timeout=30)
                    img_resp.raise_for_status()
                    
                    with open(filepath, 'wb') as f:
                        for chunk in img_resp.iter_content(chunk_size=8192):
                            if chunk:
                                f.write(chunk)
                    
                    self.downloaded_files.append(filename)
                    self.progress = (index / len(self.metadata)) * 100
                    self.log(f"✅ [{index:04d}/{len(self.metadata):04d}] ({self.progress:.1f}%) {filename}")
                    
                    time.sleep(1)  # 防封机制
                    
                except Exception as e:
                    self.log(f"❌ 下载失败 {filename}: {e}")
                    continue
            
            if self.running:
                self.log("🎉 所有图片下载完成！")
                self.status = 'completed'
                self.progress = 100
        
        except Exception as e:
            self.log(f"❌ 下载过程出错: {e}")
            self.status = 'error'
    
    def stop(self):
        """停止下载"""
        self.running = False
        self.status = 'stopped'
    
    def get_status(self):
        """获取任务状态"""
        return {
            'task_id': self.task_id,
            'status': self.status,
            'progress': self.progress,
            'message': self.message,
            'total': len(self.metadata),
            'downloaded': len(self.downloaded_files),
            'metadata': self.metadata[:50]  # 只返回前50张的元数据
        }


@app.route('/')
def index():
    """主页"""
    return render_template('index.html')


@app.route('/api/config', methods=['GET', 'POST'])
def config():
    """配置管理"""
    if request.method == 'POST':
        config_data = request.json
        ConfigManager.save_config(config_data)
        return jsonify({'success': True, 'message': '配置已保存'})
    else:
        config_data = ConfigManager.load_config()
        return jsonify(config_data)


@app.route('/api/start', methods=['POST'])
def start_download():
    """开始下载任务"""
    data = request.json
    
    # 验证输入
    keyword = data.get('keyword', '').strip()
    if not keyword:
        return jsonify({'success': False, 'message': '请输入搜索关键词'})
    
    try:
        target = int(data.get('target', 10))
        if target <= 0 or target > 200:
            return jsonify({'success': False, 'message': '下载数量必须在 1-200 之间'})
    except:
        return jsonify({'success': False, 'message': '下载数量必须是正整数'})
    
    # 创建任务
    task_id = str(uuid.uuid4())[:8]
    
    downloader = WallhavenDownloader(
        task_id=task_id,
        keyword=keyword,
        target=target,
        category_general=data.get('category_general', True),
        category_anime=data.get('category_anime', True),
        category_people=data.get('category_people', False),
        purity_sfw=data.get('purity_sfw', True),
        purity_sketchy=data.get('purity_sketchy', True),
        purity_nsfw=data.get('purity_nsfw', False),
        api_key=data.get('api_key')
    )
    
    download_tasks[task_id] = downloader
    
    # 启动下载线程
    thread = threading.Thread(target=downloader.start, daemon=True)
    thread.start()
    
    return jsonify({
        'success': True,
        'task_id': task_id,
        'message': '下载任务已启动'
    })


@app.route('/api/status/<task_id>')
def get_status(task_id):
    """获取任务状态"""
    if task_id not in download_tasks:
        return jsonify({'success': False, 'message': '任务不存在'})
    
    downloader = download_tasks[task_id]
    return jsonify({
        'success': True,
        'data': downloader.get_status()
    })


@app.route('/api/stop/<task_id>', methods=['POST'])
def stop_download(task_id):
    """停止下载任务"""
    if task_id not in download_tasks:
        return jsonify({'success': False, 'message': '任务不存在'})
    
    downloader = download_tasks[task_id]
    downloader.stop()
    
    return jsonify({'success': True, 'message': '任务已停止'})


@app.route('/api/preview/<task_id>/<int:index>')
def preview_image(task_id, index):
    """预览图片"""
    if task_id not in download_tasks:
        return jsonify({'success': False, 'message': '任务不存在'})
    
    downloader = download_tasks[task_id]
    
    if index < 0 or index >= len(downloader.metadata):
        return jsonify({'success': False, 'message': '索引越界'})
    
    meta = downloader.metadata[index]
    thumb_url = meta.get('thumb', '')
    
    try:
        response = requests.get(thumb_url, timeout=10)
        response.raise_for_status()
        
        img = Image.open(BytesIO(response.content))
        
        # 压缩图片以适应移动端
        max_size = (800, 800)
        img.thumbnail(max_size, Image.Resampling.LANCZOS)
        
        # 转换为 JPEG 并返回
        img_io = BytesIO()
        img.save(img_io, 'JPEG', quality=85)
        img_io.seek(0)
        
        return send_file(img_io, mimetype='image/jpeg')
    
    except Exception as e:
        return jsonify({'success': False, 'message': f'加载失败: {e}'})


@app.route('/api/download/<task_id>')
def download_zip(task_id):
    """下载所有图片为 ZIP"""
    if task_id not in download_tasks:
        return jsonify({'success': False, 'message': '任务不存在'})
    
    downloader = download_tasks[task_id]
    
    if downloader.status != 'completed':
        return jsonify({'success': False, 'message': '下载未完成'})
    
    # 创建 ZIP 文件
    zip_path = os.path.join(UPLOAD_FOLDER, f'{task_id}.zip')
    
    try:
        with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
            for filename in downloader.downloaded_files:
                filepath = os.path.join(downloader.save_dir, filename)
                if os.path.exists(filepath):
                    zipf.write(filepath, filename)
        
        return send_file(
            zip_path,
            mimetype='application/zip',
            as_attachment=True,
            download_name=f'wallhaven_{task_id}.zip'
        )
    
    except Exception as e:
        return jsonify({'success': False, 'message': f'打包失败: {e}'})


@app.route('/api/tasks')
def list_tasks():
    """列出所有任务"""
    tasks = []
    for task_id, downloader in download_tasks.items():
        tasks.append({
            'task_id': task_id,
            'keyword': downloader.keyword,
            'status': downloader.status,
            'progress': downloader.progress,
            'total': len(downloader.metadata),
            'downloaded': len(downloader.downloaded_files)
        })
    
    return jsonify({'success': True, 'tasks': tasks})


if __name__ == '__main__':
    print("🚀 WallHaven 移动端下载器启动中...")
    print("📱 请在手机浏览器访问: http://你的电脑IP:5000")
    print("💻 本地访问: http://localhost:5000")
    app.run(host='0.0.0.0', port=5000, debug=True)
