@echo off
rem Forgotten password: clears every sign-in password; an administrator then chooses a new one.
cd /d "%~dp0"
choice /m "Reset all sign-in passwords"
if errorlevel 2 exit /b
node\node.exe --disable-warning=ExperimentalWarning reset-passwords.js
pause
