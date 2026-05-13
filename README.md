# WallHaven 批量下载器 - 移动版 v0.01

## 📱 项目说明

这是 WallHaven 批量下载器的移动端Web版本，基于 Flask 开发，支持手机浏览器访问。

## ✨ 主要特性

- ✅ 响应式移动端界面
- ✅ 完整的下载器功能（与桌面版相同）
- ✅ 中文关键词翻译支持
- ✅ 专有名词字典
- ✅ 任务管理系统
- ✅ 实时下载进度
- ✅ 图片预览功能
- ✅ PWA 支持（可添加到主屏幕）

## 📦 文件清单

```
WallHaven-Batch-Downloader-Pro-移动版0.01/
├── 启动移动版.bat          # Windows 启动脚本
├── app.py                  # Flask 应用主文件
├── requirements.txt        # Python 依赖包
├── config.example.json     # 配置文件示例
├── README.md              # 本文件
├── 快速使用指南.md         # 快速开始指南
├── 开发文档.md            # 开发文档
├── 项目完成总结.md         # 项目总结
├── BUG修复说明.md         # Bug 修复记录
├── templates/             # HTML 模板
│   └── index.html        # 主页模板
└── static/               # 静态资源
    ├── css/
    │   └── style.css     # 样式文件
    ├── js/
    │   └── app.js        # JavaScript 文件
    ├── icons/            # PWA 图标
    ├── manifest.json     # PWA 配置
    └── sw.js            # Service Worker
```

## 🚀 快速开始

### 方法1：使用启动脚本（推荐）

```bash
# 双击运行
启动移动版.bat
```

### 方法2：手动启动

```bash
# 1. 安装依赖
pip install flask flask-cors requests Pillow deep-translator

# 2. 启动服务器
python app.py

# 3. 访问应用
# 本地：http://localhost:5000
# 局域网：http://你的IP:5000
```

## 📱 在手机上使用

### PWA 安装（推荐）

1. 启动服务器
2. 手机Chrome访问 `http://电脑IP:5000`
3. 点击菜单 → "添加到主屏幕"
4. 完成！像原生应用一样使用

### 直接使用

1. 启动服务器
2. 手机浏览器访问 `http://电脑IP:5000`
3. 开始使用

## 🎯 核心功能

### 1. 搜索和下载
- 支持中文关键词（自动翻译）
- 专有名词字典（原神、胡桃等）
- 分类筛选（常规、动漫、人物）
- 内容分级（SFW、Sketchy、NSFW）
- 批量下载（1-200张）

### 2. 任务管理
- 多任务并发支持
- 实时进度显示
- 任务状态查询
- 下载历史记录

### 3. 图片预览
- 缩略图预览
- 元数据查看
- 下载状态显示

## 🔧 技术栈

- **后端**: Flask + Python 3.8+
- **前端**: HTML5 + CSS3 + JavaScript
- **翻译**: deep-translator
- **图片处理**: Pillow
- **PWA**: Service Worker + Manifest

## 📊 与桌面版对比

| 功能 | 桌面版 | 移动版 |
|------|--------|--------|
| 中文翻译 | ✅ | ✅ |
| 专有名词 | ✅ | ✅ |
| 任务管理 | ✅ | ✅ |
| 图片预览 | ✅ | ✅ |
| 配置管理 | ✅ | ✅ |
| 界面 | 桌面GUI | 移动Web |
| 安装 | EXE | PWA |

## 🌟 版本历史

### v0.01 (2026-05-13)
- ✅ 初始版本
- ✅ 完整的下载功能
- ✅ 移动端优化界面
- ✅ PWA 支持
- ✅ 与桌面版功能对齐

## 📝 使用说明

详细使用说明请查看：
- [`快速使用指南.md`](快速使用指南.md) - 快速上手
- [`开发文档.md`](开发文档.md) - 开发者文档
- [`项目完成总结.md`](项目完成总结.md) - 项目总结

## ⚠️ 注意事项

1. **网络要求**
   - 需要稳定的网络连接
   - 下载大量图片时注意流量

2. **服务器要求**
   - 需要电脑运行 Flask 服务器
   - 手机和电脑需在同一局域网

3. **存储空间**
   - 下载的图片保存在 `downloads/` 目录
   - 注意磁盘空间

4. **API Key**
   - 访问 NSFW 内容需要 API Key
   - 在 wallhaven.cc 注册获取

## 🔗 相关链接

- WallHaven 官网: https://wallhaven.cc
- 项目仓库: (你的仓库地址)

## 📄 许可证

本项目仅供学习和个人使用。请遵守 WallHaven 的使用条款。

## 🙏 致谢

- WallHaven.cc 提供的优质壁纸资源
- Flask 框架
- 所有开源库的贡献者

---

**享受使用！如有问题请查看文档或提交 Issue。**
