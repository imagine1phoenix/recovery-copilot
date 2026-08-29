import pytest
from data.generate_dataset import save_dataset
from app.services.audit_logger import audit_logger


@pytest.fixture(autouse=True)
def clean_test_state():
    """Ensures consistent initial state for every test."""
    save_dataset()
    audit_logger.clear()
    yield
    save_dataset()
    audit_logger.clear()
