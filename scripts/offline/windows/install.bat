@echo off
rem One-time setup: start the server at sign-in and put "Azzam Marine" on the desktop.
cd /d "%~dp0"
copy /y "%~dp0server-hidden.vbs" "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\azzam-server.vbs" >nul
cscript //nologo "%~dp0make-shortcut.vbs"
call "%~dp0Azzam.bat"
