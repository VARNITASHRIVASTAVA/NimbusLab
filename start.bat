@echo off
cd /d "%~dp0"
if not exist .env (echo Run setup.bat first. & pause & exit /b 1)
if not exist node_modules (echo Run setup.bat first. & pause & exit /b 1)
echo NimbusLab: open http://localhost:5000 in your browser
echo Press Ctrl+C to stop the server.
start "" http://localhost:5000
call npm start
pause
