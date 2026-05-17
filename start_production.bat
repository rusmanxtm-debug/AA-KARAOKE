@echo off
echo ==========================================
echo    AA_KARWIN - Start Production
echo ==========================================
cd /d "%~dp0"
echo Starting Next.js and Socket Server...
echo Server will be available at http://localhost:3000
npx concurrently "node socket-server.js" "next start -H 0.0.0.0"
pause
