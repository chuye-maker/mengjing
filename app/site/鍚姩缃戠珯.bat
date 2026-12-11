@echo off
chcp 65001 >nul
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 (
  start "" "http://127.0.0.1:8080/wechat-page1-v7.html"
  python serve.py
) else (
  echo 没有找到 Python。
  echo 请先安装 Python 3: https://www.python.org/downloads/
  echo 安装时务必勾选 Add Python to PATH
  pause
)
