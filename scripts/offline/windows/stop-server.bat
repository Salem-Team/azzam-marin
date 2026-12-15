@echo off
rem Stops the Azzam Marine server and its watchdog (whatever install is listening on 127.0.0.1:3456).
echo stop>"%TEMP%\azzam-stop.flag"
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /c:"127.0.0.1:3456" ^| findstr LISTENING') do taskkill /pid %%p /f >nul 2>&1
