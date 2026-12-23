@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 20 or newer first. & pause & exit /b 1)
call npm ci || (echo Dependency installation failed. & pause & exit /b 1)
node backend\setup.js || (pause & exit /b 1)
echo.
echo Setup complete. Open .env to view your passwords, then run start.bat.
pause
