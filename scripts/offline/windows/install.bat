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
rem Every 5 minutes: start the server again if it and its watchdog are gone (low-memory crash).
schtasks /Create /F /SC MINUTE /MO 5 /TN "Azzam Marine server" /TR "wscript.exe //B \"%~dp0ensure-server.vbs\"" >nul 2>&1 || echo Could not add the 5-minute server check.
wscript "%~dp0Azzam.vbs"
