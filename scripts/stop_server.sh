#!/bin/bash

echo "Stopping AA Karaoke System..."

# Kill process on port 3000 (Next.js)
if lsof -Pi :3000 -sTCP:LISTEN -t >/dev/null ; then
    echo "Killing process on port 3000..."
    kill $(lsof -t -i:3000)
else
    echo "Port 3000 is free."
fi

# Kill process on port 3001 (Socket Server)
if lsof -Pi :3001 -sTCP:LISTEN -t >/dev/null ; then
    echo "Killing process on port 3001..."
    kill $(lsof -t -i:3001)
else
    echo "Port 3001 is free."
fi

echo "Done."
