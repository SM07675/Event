"""Verify test isolation without implementing application persistence."""

import os

import pytest


pytestmark = pytest.mark.unit


def test_test_environment_uses_a_temporary_database_path(test_database_path, tmp_path):
    assert test_database_path.parent == tmp_path
    assert test_database_path.is_absolute()
    assert os.environ["DATABASE_URL"] == f"sqlite:///{test_database_path.as_posix()}"
    assert len(os.environ["JWT_SECRET_KEY"]) >= 32
    assert os.environ["JWT_ALGORITHM"] == "HS256"


@pytest.mark.parametrize("marker", [b"first test", b"second test"])
def test_database_target_is_fresh_for_each_test(test_database_path, marker):
    # Two invocations deliberately write to the same logical filename. Each
    # must receive a new temporary directory, never an application database.
    assert not test_database_path.exists()
    test_database_path.write_bytes(marker)
    assert test_database_path.read_bytes() == marker
