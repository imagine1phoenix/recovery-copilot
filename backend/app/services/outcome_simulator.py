"""
⚡ Compatibility Layer: OutcomeSimulator -> OutcomeModel
This module re-exports OutcomeModel for backwards compatibility.
See app.services.outcome_model for empirical recovery benchmark methodology.
"""

from app.services.outcome_model import OutcomeModel, OutcomeSimulator

__all__ = ["OutcomeModel", "OutcomeSimulator"]
