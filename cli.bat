@echo off
chcp 65001 >nul 2>&1
title WebPush CLI
cd /d "%~dp0"

set "API=http://localhost:3000"
for /f "tokens=2 delims=:, " %%a in ('type token.json ^| findstr "token"') do set "TOKEN=%%~a"
set "TOKEN=%TOKEN:"=%"

:menu
cls
echo ==========================================
echo  WebPush CLI
echo  API: %API%
echo ==========================================
echo.
echo  1. Create link
echo  2. List links
echo  3. Delete link
echo  ---
echo  4. List devices
echo  5. Delete device
echo  ---
echo  6. Send push
echo  ---
echo  7. Get VAPID public key
echo  8. Get token
echo  ---
echo  0. Exit
echo.
set /p "choice=Select: "

if "%choice%"=="1" goto create_link
if "%choice%"=="2" goto list_links
if "%choice%"=="3" goto delete_link
if "%choice%"=="4" goto list_devices
if "%choice%"=="5" goto delete_device
if "%choice%"=="6" goto send_push
if "%choice%"=="7" goto vapid_key
if "%choice%"=="8" goto show_token
if "%choice%"=="0" exit
goto menu

:create_link
cls
echo --- Create Link ---
set /p "did=Device ID: "
if "%did%"=="" goto menu
curl -s -X POST "%API%/api/link" -H "Authorization: Bearer %TOKEN%" -H "Content-Type: application/json" -d "{\"device_id\":\"%did%\"}"
echo.
echo.
pause
goto menu

:list_links
cls
echo --- Links ---
curl -s "%API%/api/links" -H "Authorization: Bearer %TOKEN%"
echo.
echo.
pause
goto menu

:delete_link
cls
echo --- Delete Link ---
set /p "code=Code: "
if "%code%"=="" goto menu
curl -s -X DELETE "%API%/api/link/%code%" -H "Authorization: Bearer %TOKEN%"
echo.
echo.
pause
goto menu

:list_devices
cls
echo --- Devices ---
curl -s "%API%/api/subscriptions" -H "Authorization: Bearer %TOKEN%"
echo.
echo.
pause
goto menu

:delete_device
cls
echo --- Delete Device ---
set /p "id=UUID: "
if "%id%"=="" goto menu
curl -s -X DELETE "%API%/api/subscribe/%id%" -H "Authorization: Bearer %TOKEN%"
echo.
echo.
pause
goto menu

:send_push
cls
echo --- Send Push ---
set "title="
set "body="
set "icon="
set "url="
set "did="
set /p "title=Title: "
set /p "body=Body: "
set /p "icon=Icon URL (empty to skip): "
set /p "url=Link URL (empty to skip): "
set /p "did=Device ID (empty to broadcast): "

set "json={\"title\":\"%title%\",\"body\":\"%body%\""
if defined icon set "json=%json%,\"icon\":\"%icon%\""
if defined url set "json=%json%,\"url\":\"%url%\""
if defined did set "json=%json%,\"deviceId\":\"%did%\""
set "json=%json%}"

curl -s -X POST "%API%/api/send" -H "Authorization: Bearer %TOKEN%" -H "Content-Type: application/json" -d "%json%"
echo.
echo.
pause
goto menu

:vapid_key
cls
curl -s "%API%/api/vapidPublicKey"
echo.
echo.
pause
goto menu

:show_token
cls
echo %TOKEN%
echo.
pause
goto menu
