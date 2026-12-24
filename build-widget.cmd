@echo off
cd /d "%~dp0"
dotnet publish widget -c Release -o dist\WebWatch
pause
