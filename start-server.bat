@echo off
echo Starting AA_KARWIN Server...
cd /d "%~dp0"
echo Server will run at http://localhost:3000
echo Meilisearch will run at http://localhost:7700
npx concurrently "node socket-server.js" "next dev -H 0.0.0.0" "meilisearch-enterprise-windows-amd64.exe --db-path ./data.ms"
pause
