@echo off
rem Restore the database from a daily backup. Stops the system, keeps the current data, then starts it again.
cd /d "%~dp0"
call "%~dp0stop-server.bat"
ping -n 7 127.0.0.1 >nul
node\node.exe --disable-warning=ExperimentalWarning restore-backup.js
wscript "%~dp0Azzam.vbs"
pause
