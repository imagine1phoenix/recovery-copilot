.PHONY: dev start test test-backend test-frontend install help

help:
	@echo "⚡ Recovery Copilot Commands:"
	@echo "  make dev           - Boost up both frontend & backend concurrently"
	@echo "  make test          - Run full test suite (backend pytest + frontend lint)"
	@echo "  make test-backend  - Run backend pytest suite"
	@echo "  make test-frontend - Run frontend linter and build check"
	@echo "  make install       - Install backend and frontend dependencies"

dev:
	@./start.sh

start:
	@./start.sh

test:
	@npm test

test-backend:
	@cd backend && PYTHONPATH=. venv/bin/pytest tests/ -v

test-frontend:
	@npm --prefix frontend run lint
	@npm --prefix frontend run build

install:
	@echo "📦 Installing backend requirements..."
	@cd backend && venv/bin/pip install -r requirements.txt
	@echo "📦 Installing frontend dependencies..."
	@cd frontend && npm install
