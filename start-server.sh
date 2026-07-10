#!/bin/bash
# Simple script to start a local web server for the Italian Learning Portal

echo "🇮🇹 Starting Italian Learning Portal..."
echo "Opening browser at http://localhost:8000"
echo "Press Ctrl+C to stop the server"
echo ""

# Start Python HTTP server
python3 -m http.server 8000

# Made with Bob
