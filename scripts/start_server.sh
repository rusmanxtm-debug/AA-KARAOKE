#!/bin/bash

# Navigate to the project root if the script is run from the scripts directory
if [ -d "../app" ] && [ -f "../package.json" ]; then
  cd ..
fi

echo "Starting AA Karaoke System (Dev Mode)..."
echo "Press Ctrl+C to stop."

# Check if ports are already in use and warn/kill
if lsof -Pi :3000 -sTCP:LISTEN -t >/dev/null ; then
    echo "Warning: Port 3000 is already in use. Attempting to clear..."
    kill $(lsof -t -i:3000) 2>/dev/null
fi
if lsof -Pi :3001 -sTCP:LISTEN -t >/dev/null ; then
    echo "Warning: Port 3001 is already in use. Attempting to clear..."
    kill $(lsof -t -i:3001) 2>/dev/null
fi

npm run dev
