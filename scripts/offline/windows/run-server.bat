@echo off
rem Azzam Marine ERP offline server. Runs hidden; started by Azzam.bat or at Windows sign-in.
cd /d "%~dp0"
set AZZAM_LOCAL_DB=1
set AZZAM_DB_PATH=%~dp0data\azzam.db
set NODE_ENV=production
rem 127.0.0.1 only: the local API has no login, so it must never be reachable from the network.
set HOSTNAME=127.0.0.1
set PORT=3456
if not exist logs mkdir logs
"%~dp0node\node.exe" --disable-warning=ExperimentalWarning "%~dp0app\server.js" >> "%~dp0logs\server.log" 2>&1
