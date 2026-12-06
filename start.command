#!/usr/bin/env bash
# Double-click this file on Mac (or run ./start.command on Linux) to start Scan & Go.
cd "$(dirname "$0")" || exit 1

pause_and_exit() {
  echo
  read -r -p "  Press Enter to close this window..." _
  exit "$1"
}

echo
echo "  ==================================="
echo "       Scan & Go is starting"
echo "  ==================================="
echo

if ! command -v node >/dev/null 2>&1; then
  echo "  Node.js is not installed."
  echo "  Download the LTS version from https://nodejs.org, install it, then open start.command again."
  pause_and_exit 1
fi

if [ ! -f server/.env ]; then
  cp server/.env.example server/.env
  echo "  Created server/.env - open it later to set your UPI ID and admin password."
  echo
fi

if [ ! -d node_modules ] || [ ! -d server/node_modules ] || [ ! -d client/node_modules ]; then
  echo "  Installing packages. First time only, this takes a minute or two..."
  echo
  npm run install:all || { echo; echo "  Installing packages failed. Check your internet connection and try again."; pause_and_exit 1; }
fi

if ! npm run seed:if-empty --silent; then
  echo
  echo "  Could not connect to MongoDB."
  echo "  Either start MongoDB on this computer,"
  echo "  or paste your MongoDB Atlas connection string into server/.env as MONGO_URI."
  echo "  Then open start.command again."
  pause_and_exit 1
fi

echo
echo "  The app opens in your browser: http://localhost:5173"
echo "  Admin panel: http://localhost:5173/admin"
echo
echo "  Keep this window open while you use the app."
echo "  Close it, or press Ctrl+C, to stop."
echo
npm run app --silent
