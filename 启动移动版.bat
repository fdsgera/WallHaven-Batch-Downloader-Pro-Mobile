@echo off
chcp 65001 >nul
title WallHaven 壁纸下载器 - 移动版

echo ========================================
echo WallHaven 壁纸下载器 - 移动版
echo ========================================
echo.

REM 检查Python是否安装
python --version >nul 2>&1
if errorlevel 1 (
    echo [错误] 未检测到Python，请先安装Python 3.7或更高版本
    echo 下载地址: https://www.python.org/downloads/
    pause
    exit /b 1
)

echo [1/3] 检查依赖包...
pip show flask >nul 2>&1
if errorlevel 1 (
    echo [安装] 正在安装Flask...
    pip install flask flask-cors requests -i https://pypi.tuna.tsinghua.edu.cn/simple
)

echo [2/3] 切换到移动版目录...
cd /d "%~dp0mobile"

echo [3/3] 启动服务器...
echo.
echo ========================================
echo 服务器即将启动...
echo.
echo 访问地址:
echo   本地访问: http://localhost:5000
echo   局域网访问: http://你的IP地址:5000
echo.
echo 按 Ctrl+C 停止服务器
echo ========================================
echo.

python app.py

pause
