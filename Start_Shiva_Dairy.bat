@echo off
cd /d "%~dp0"
echo Starting Shiva Dairy Asalatganj...
start "" http://localhost:4000
node server/index.js
pause
