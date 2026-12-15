@echo off
rem One-time setup: start the server at sign-in and put "Azzam Marine" on the desktop.
cd /d "%~dp0"
copy /y "%~dp0server-hidden.vbs" "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\azzam-server.vbs" >nul
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath(Desktop)+\Azzam Marine.lnk); $s.TargetPath=%~dp0Azzam.bat; $s.WorkingDirectory=%~dp0; $s.IconLocation=%~dp0app\public\favicon.ico; $s.WindowStyle=7; $s.Save()"
call "%~dp0Azzam.bat"
