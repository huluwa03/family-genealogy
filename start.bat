@echo off
chcp 65001 >nul
title 宗亲电子家谱系统

echo ======================================
echo       宗亲电子家谱系统 - 本地启动
echo ======================================
echo.

cd /d "%~dp0"

if not exist "node_modules" (
    echo [1/3] 未检测到依赖包目录，正在安装依赖 ^(npm install^)...
    call npm install
    if errorlevel 1 (
        echo [ERROR] 依赖安装失败，请先确认已正确安装 Node.js 与 npm。
        pause
        exit /b 1
    )
) else (
    echo [1/3] 已检测到依赖包目录，跳过安装。
)

echo [2/3] 正在打开默认浏览器 http://localhost:5173/ ...
start "" "http://localhost:5173/"

echo [3/3] 正在启动本地服务 ^(npm run dev^)...
call npm run dev

echo.
echo 服务已停止。
pause
