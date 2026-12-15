@echo off
rem Stops the Azzam Marine server (whatever install is listening on 127.0.0.1:3456).
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /c:"127.0.0.1:3456" ^| findstr LISTENING') do taskkill /pid %%p /f >nul 2>&1
