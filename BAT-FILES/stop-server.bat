@echo off
echo Stopping AA_KARWIN Server and Services...
cd /d "%~dp0.."

taskkill /F /IM node.exe >nul 2>&1
taskkill /F /IM nginx.exe >nul 2>&1
taskkill /F /IM meilisearch.exe >nul 2>&1
taskkill /F /IM meilisearch-enterprise-windows-amd64.exe >nul 2>&1
echo All Node.js, Nginx, and Meilisearch processes have been terminated cleanly.
pause
