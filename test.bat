@echo off
title WebPush Servers
cd /d "%~dp0"

echo ==============================
echo  WebPush - Starting
echo ==============================
echo.

start "WebPush API" node panel.js
start "WebPush Client" node client.js

timeout /t 2 /nobreak >nul

echo  API:  http://localhost:3000
echo  Client: http://localhost:3001
echo.
echo  Token saved to token.json
echo.

pause
