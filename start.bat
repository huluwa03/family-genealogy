
@echo off
chcp 65001 >nul
title Family Genealogy Dev Server

echo ======================================
echo       Family Genealogy Dev Server
echo ======================================
echo.

cd /d "D:\ideaSpace02\family-genealogy"

if errorlevel 1 (
    echo [ERROR] 项目目录不存在！
    pause
    exit /b 1
)

echo [1/2] Starting npm run dev...
echo.

:: 启动默认浏览器
start "" "http://localhost:5173/"

:: 启动开发服务器
npm run dev

echo.
echo Dev server stopped.
pause
