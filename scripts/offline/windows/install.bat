@echo off
rem One-time setup (also used to update): stop any running copy, start this one
rem at sign-in, and put "Azzam Marine" on the desktop.
cd /d "%~dp0"
call "%~dp0stop-server.bat"
timeout /t 2 /nobreak >nul
copy /y "%~dp0server-hidden.vbs" "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\azzam-server.vbs" >nul
cscript //nologo "%~dp0make-shortcut.vbs"
call "%~dp0Azzam.bat"
