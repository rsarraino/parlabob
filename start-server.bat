@echo off
REM Simple script to start a local web server for the Italian Learning Portal (Windows)

echo Starting Italian Learning Portal...
echo Opening browser at http://localhost:8000
echo Press Ctrl+C to stop the server
echo.

REM Start Python HTTP server
python -m http.server 8000

@REM Made with Bob
