# backend/app/integrations/__init__.py
"""Integrations package for external services and SDK wrappers."""
from app.integrations.claude_client import ClaudeClient

__all__ = ["ClaudeClient"]
