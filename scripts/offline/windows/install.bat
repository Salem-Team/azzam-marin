@echo off
rem One-time setup (also used to update): stop any running copy, start this one
rem at sign-in, put "Azzam Marine" on the desktop and Start menu, then open it.
cd /d "%~dp0"
call "%~dp0stop-server.bat"
rem let an old watchdog see the stop flag before the new one clears it
ping -n 7 127.0.0.1 >nul
del "%~dp0Azzam.bat" >nul 2>&1
copy /y "%~dp0server-hidden.vbs" "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\azzam-server.vbs" >nul
cscript //nologo "%~dp0make-shortcut.vbs"
wscript "%~dp0Azzam.vbs"
