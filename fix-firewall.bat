@echo off
echo Adding Firewall Rule for AA Karaoke Socket Server (Port 3001)...
netsh advfirewall firewall add rule name="AA Karaoke Port 3001" dir=in action=allow protocol=TCP localport=3001
echo Done! Please restart your Android App.
pause
