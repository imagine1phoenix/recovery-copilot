#!/usr/bin/env bash

# ==============================================================================
# ⚡ RevivePay — Unified Startup Script
# Boots both Backend (FastAPI :8000) and Frontend (Vite :5173) in one command.
# Handles graceful shutdown (Ctrl+C), venv activation, and dependency checks.
# ==============================================================================

set -eo pipefail

# ANSI Colors for beautiful logs
COLOR_RESET="\033[0m"
COLOR_BOLD="\033[1m"
COLOR_CYAN="\033[36m"
COLOR_GREEN="\033[32m"
COLOR_YELLOW="\033[33m"
COLOR_MAGENTA="\033[35m"
COLOR_RED="\033[31m"
COLOR_BLUE="\033[34m"

# Locate workspace root directory
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"

# Banner
echo -e "${COLOR_CYAN}${COLOR_BOLD}"
echo "  ⚡ ======================================================= ⚡"
echo "            REVIVEPAY — UNIFIED DEV ENVIRONMENT               "
echo "  ⚡ ======================================================= ⚡"
echo -e "${COLOR_RESET}"

# 1. Check & Setup Backend
echo -e "${COLOR_BLUE}[REVIVEPAY]${COLOR_RESET} 🔍 Checking Backend environment..."

if [ -f "$BACKEND_DIR/venv/bin/activate" ]; then
    PYTHON_EXEC="$BACKEND_DIR/venv/bin/python"
    UVICORN_EXEC="$BACKEND_DIR/venv/bin/uvicorn"
elif command -v python3 &> /dev/null; then
    echo -e "${COLOR_YELLOW}[REVIVEPAY] ⚠️ backend/venv not found. Using system python3...${COLOR_RESET}"
    PYTHON_EXEC="python3"
    UVICORN_EXEC="uvicorn"
else
    echo -e "${COLOR_RED}[REVIVEPAY] ❌ Python 3 is required but not installed.${COLOR_RESET}"
    exit 1
fi

# Ensure synthetic dataset exists
if [ ! -f "$BACKEND_DIR/data/transactions.json" ]; then
    echo -e "${COLOR_YELLOW}[REVIVEPAY] 📦 Synthetic dataset missing. Generating 60 transactions...${COLOR_RESET}"
    (cd "$BACKEND_DIR" && "$PYTHON_EXEC" data/generate_dataset.py)
fi

# 2. Check & Setup Frontend
echo -e "${COLOR_BLUE}[REVIVEPAY]${COLOR_RESET} 🔍 Checking Frontend dependencies..."
if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
    echo -e "${COLOR_YELLOW}[REVIVEPAY] 📦 frontend/node_modules missing. Running npm install...${COLOR_RESET}"
    (cd "$FRONTEND_DIR" && npm install)
fi

# 3. Check for Port Conflicts (8000 & 5173)
check_port() {
    local port=$1
    local name=$2
    if lsof -Pi :"$port" -sTCP:LISTEN -t >/dev/null 2>&1 ; then
        echo -e "${COLOR_YELLOW}[REVIVEPAY] ⚠️ Port $port ($name) is currently in use. Existing process PID: $(lsof -ti :"$port" | tr '\n' ' ')${COLOR_RESET}"
    fi
}
check_port 8000 "Backend FastAPI"
check_port 5173 "Frontend Vite"

# 4. Graceful Cleanup Handler
BACKEND_PID=""
FRONTEND_PID=""

cleanup() {
    echo ""
    echo -e "${COLOR_YELLOW}[REVIVEPAY] 🛑 Shutting down RevivePay servers cleanly...${COLOR_RESET}"
    
    if [ -n "$BACKEND_PID" ] && kill -0 "$BACKEND_PID" 2>/dev/null; then
        kill -SIGTERM "$BACKEND_PID" 2>/dev/null || true
    fi
    if [ -n "$FRONTEND_PID" ] && kill -0 "$FRONTEND_PID" 2>/dev/null; then
        kill -SIGTERM "$FRONTEND_PID" 2>/dev/null || true
    fi
    
    wait "$BACKEND_PID" 2>/dev/null || true
    wait "$FRONTEND_PID" 2>/dev/null || true
    
    echo -e "${COLOR_GREEN}[REVIVEPAY] ✨ All processes terminated safely. Goodbye!${COLOR_RESET}"
    exit 0
}

trap cleanup SIGINT SIGTERM EXIT

# 5. Launch Servers
echo ""
echo -e "${COLOR_GREEN}${COLOR_BOLD}  🚀 Launching servers:${COLOR_RESET}"
echo -e "     • ${COLOR_CYAN}Backend (FastAPI):${COLOR_RESET} http://localhost:8000"
echo -e "     • ${COLOR_CYAN}API Documentation:${COLOR_RESET} http://localhost:8000/docs"
echo -e "     • ${COLOR_MAGENTA}Frontend (Vite UI):${COLOR_RESET} http://localhost:5173"
echo -e "     • ${COLOR_YELLOW}Press Ctrl+C to stop all servers${COLOR_RESET}"
echo ""

# Start Backend
(
    cd "$BACKEND_DIR"
    export PYTHONPATH="$BACKEND_DIR"
    "$UVICORN_EXEC" app.main:app --reload --port 8000 2>&1 | while IFS= read -r line; do
        echo -e "${COLOR_CYAN}[BACKEND]${COLOR_RESET}  $line"
    done
) &
BACKEND_PID=$!

# Start Frontend
(
    cd "$FRONTEND_DIR"
    npm run dev 2>&1 | while IFS= read -r line; do
        echo -e "${COLOR_MAGENTA}[FRONTEND]${COLOR_RESET} $line"
    done
) &
FRONTEND_PID=$!

# Wait for both processes
wait -n "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || wait
