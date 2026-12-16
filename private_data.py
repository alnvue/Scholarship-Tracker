"""Encrypts private profile details (birth date, email, phone) before they reach the database.

The key lives in the "secrets" folder, which is kept out of Git. Someone who only gets a copy of
scholarships.db sees scrambled text. To move to another computer, copy both the database and the
secrets folder: without the key, these details can't be read again.
"""
import json
import os

SECRETS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "secrets")
KEY_FILE = os.path.join(SECRETS_DIR, "profile.key")


class PrivateDataError(Exception):
    """Private details can't be saved or read. The message is safe to show."""


def _box():
    try:
        from cryptography.fernet import Fernet
    except ImportError:
        raise PrivateDataError("Private details need one extra package. Stop the server, run: pip install cryptography, then start it again.")

    if not os.path.exists(KEY_FILE):
        os.makedirs(SECRETS_DIR, exist_ok=True)
        with open(KEY_FILE, "xb") as f:
            f.write(Fernet.generate_key())
        os.chmod(KEY_FILE, 0o600)
    with open(KEY_FILE, "rb") as f:
        return Fernet(f.read().strip())


def lock(values):
    return _box().encrypt(json.dumps(values).encode()).decode()


def unlock(token):
    if not token:
        return {}
    from cryptography.fernet import InvalidToken

    try:
        return json.loads(_box().decrypt(token.encode()))
    except (InvalidToken, ValueError):
        raise PrivateDataError("Your private details can't be unlocked. The key in the secrets folder is missing or different.")
