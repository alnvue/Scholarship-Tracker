"""Browser push notifications (Chrome, Edge, Firefox).

Needs one extra package:  pip install pywebpush
The first time it runs, it creates a key pair in the "secrets" folder (kept out of git).
Pushes are sent while python app.py is running.
"""
import base64
import json
import os

from notifications_db import list_subscriptions, mark_pushed, remove_subscription

SECRETS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "secrets")
PRIVATE_KEY_FILE = os.path.join(SECRETS_DIR, "vapid_private.pem")
PUBLIC_KEY_FILE = os.path.join(SECRETS_DIR, "vapid_public.txt")

# Push services ask for a way to contact whoever runs the server. Set this to your own email.
CONTACT = os.environ.get("VAPID_CONTACT", "mailto:scholarship-tracker@example.com")


def _webpush():
    try:
        from pywebpush import WebPushException, webpush

        return webpush, WebPushException
    except ImportError:
        return None, None


def status_reason():
    """None if push can be used, otherwise a sentence explaining why not."""
    if _webpush()[0] is None:
        return "Push needs one extra package. Stop the server, run: pip install pywebpush, then start it again."
    return None


def public_key():
    """The key the browser needs to subscribe. Creates the key pair the first time."""
    if not os.path.exists(PUBLIC_KEY_FILE) or not os.path.exists(PRIVATE_KEY_FILE):
        _create_keys()
    with open(PUBLIC_KEY_FILE) as f:
        return f.read().strip()


def _create_keys():
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import ec

    os.makedirs(SECRETS_DIR, exist_ok=True)
    private = ec.generate_private_key(ec.SECP256R1())

    pem = private.private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.TraditionalOpenSSL, serialization.NoEncryption()
    )
    raw_public = private.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)

    with open(PRIVATE_KEY_FILE, "wb") as f:
        f.write(pem)
    with open(PUBLIC_KEY_FILE, "w") as f:
        f.write(base64.urlsafe_b64encode(raw_public).decode().rstrip("="))


def send(title, body, url="/", notification_id=None):
    """Push a message to every subscribed browser. Returns (sent, failed, problem)."""
    webpush, WebPushException = _webpush()
    if webpush is None:
        return 0, 0, status_reason()

    subscriptions = list_subscriptions()
    if not subscriptions:
        return 0, 0, "No browser has turned on push notifications yet."

    public_key()  # make sure keys exist
    payload = json.dumps({"title": title, "body": body, "url": url})
    sent = failed = 0
    problem = None

    for sub in subscriptions:
        try:
            webpush(
                subscription_info={"endpoint": sub["endpoint"], "keys": {"p256dh": sub["p256dh"], "auth": sub["auth"]}},
                data=payload,
                vapid_private_key=PRIVATE_KEY_FILE,
                vapid_claims={"sub": CONTACT},
                ttl=24 * 60 * 60,
            )
            sent += 1
        except WebPushException as error:
            failed += 1
            status = getattr(getattr(error, "response", None), "status_code", None)
            if status in (404, 410):
                remove_subscription(sub["endpoint"])  # that browser turned push off, so forget it
            else:
                problem = f"The push service refused a message ({status or error})."
        except Exception as error:  # network trouble, bad subscription data
            failed += 1
            problem = f"Couldn't send a push message: {error}"

    if sent and notification_id is not None:
        mark_pushed(notification_id)
    return sent, failed, problem
