@echo off
rem Azzam Marine ERP offline server + watchdog. Runs hidden; started at Windows sign-in
rem or by Azzam.vbs. If the server stops for any reason it is started again within 5s.
rem stop-server.bat ends the loop through %TEMP%\azzam-stop.flag.
cd /d "%~dp0"
set AZZAM_LOCAL_DB=1
set AZZAM_DB_PATH=%~dp0data\azzam.db
set NODE_ENV=production
rem 127.0.0.1 only: the local API has no login, so it must never be reachable from the network.
set HOSTNAME=127.0.0.1
set PORT=3456
if not exist logs mkdir logs
del "%TEMP%\azzam-stop.flag" >nul 2>&1
:loop
if exist "%TEMP%\azzam-stop.flag" exit /b 0
curl -s -o nul http://127.0.0.1:3456/api/health || "%~dp0node\node.exe" --disable-warning=ExperimentalWarning "%~dp0app\server.js" >> "%~dp0logs\server.log" 2>&1
ping -n 6 127.0.0.1 >nul
goto loop
