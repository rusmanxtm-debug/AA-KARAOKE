@echo off
echo Starting Meilisearch...
echo ---------------------------------------
echo Host: http://127.0.0.1:7700
echo ---------------------------------------
meilisearch-enterprise-windows-amd64.exe --db-path ./data.ms
pause
