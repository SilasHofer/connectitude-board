#!/bin/bash

echo "Starting Connectitude Board..."
echo ""
echo "Backend: http://localhost:5000"
echo "Frontend: http://localhost:4200"
echo ""
echo "Press Ctrl+C to stop both services"
echo ""

# Start backend and frontend in background
(cd api && dotnet run) &
BACKEND_PID=$!

(cd app && npm start) &
FRONTEND_PID=$!

# Handle Ctrl+C to kill both processes immediately
trap "echo ''; echo 'Stopping services...'; kill -9 $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo 'Stopped.'; exit" INT TERM

# Wait for both processes
wait
