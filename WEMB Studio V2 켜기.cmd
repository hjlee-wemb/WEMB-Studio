@echo off
rem WEMB Studio V2 - double-click to run without internet (local server on http://localhost:5520/)
rem Keep the black window open while using the studio; close it to stop. V1 (port 5510) can run at the same time.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
