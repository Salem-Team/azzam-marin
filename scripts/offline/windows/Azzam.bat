@echo off
rem Opens Azzam Marine ERP; starts the server first if it is not running.
cd /d "%~dp0"
curl -s -o nul http://127.0.0.1:3456/api/health && goto open
wscript "%~dp0server-hidden.vbs"
for /l %%i in (1,1,60) do (
  timeout /t 1 /nobreak >nul
  curl -s -o nul http://127.0.0.1:3456/api/health && goto open
)
echo The server did not start. See logs\server.log
pause
exit /b 1
:open
start "" http://127.0.0.1:3456/
