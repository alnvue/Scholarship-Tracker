from flask import Blueprint, jsonify, request

import notifications_db as notes
import push
from achievements import list_achievements
from reminders import run_check
from settings_db import OFFSET_CHOICES, REMINDER_TYPES, clean_reminder_settings, get_setting, save_setting

reminders_bp = Blueprint("reminders", __name__)


# ---------------- In-app notifications ----------------

@reminders_bp.route("/api/notifications", methods=["GET"])
def list_notifications():
    items, unread = notes.list_recent(limit=min(int(request.args.get("limit", 50)), 200))
    return jsonify({"items": items, "unread": unread})


@reminders_bp.route("/api/notifications/<int:notification_id>/read", methods=["POST"])
def read_one(notification_id):
    notes.mark_read(notification_id)
    return jsonify({"message": "Marked read"})


@reminders_bp.route("/api/notifications/read-all", methods=["POST"])
def read_all():
    notes.mark_read()
    return jsonify({"message": "Marked all read"})


@reminders_bp.route("/api/notifications/<int:notification_id>", methods=["DELETE"])
def dismiss(notification_id):
    notes.delete(notification_id)
    return jsonify({"message": "Dismissed"})


@reminders_bp.route("/api/reminders/check", methods=["POST"])
def check_now():
    return jsonify({"created": run_check()})


# ---------------- Settings ----------------

@reminders_bp.route("/api/settings/reminders", methods=["GET"])
def reminder_settings():
    # A list (not an object) keeps the order, because Flask sorts object keys alphabetically
    types = [[key, label] for key, label in REMINDER_TYPES.items()]
    return jsonify({"settings": get_setting("reminders"), "offset_choices": OFFSET_CHOICES, "types": types})


@reminders_bp.route("/api/settings/reminders", methods=["PUT"])
def save_reminder_settings():
    value, error = clean_reminder_settings(request.get_json(silent=True))
    if error:
        return jsonify({"error": error}), 400
    save_setting("reminders", value)
    run_check()  # new timing may make some reminders due right away
    return jsonify({"settings": value})


@reminders_bp.route("/api/settings/preferences", methods=["GET"])
def preferences():
    return jsonify(get_setting("preferences"))


@reminders_bp.route("/api/settings/preferences", methods=["PUT"])
def save_preferences():
    data = request.get_json(silent=True) or {}
    value = get_setting("preferences")
    if "achievements" in data:
        value["achievements"] = bool(data["achievements"])
    save_setting("preferences", value)
    return jsonify(value)


@reminders_bp.route("/api/achievements", methods=["GET"])
def achievements():
    return jsonify(list_achievements())


# ---------------- Push notifications ----------------

@reminders_bp.route("/api/push/status", methods=["GET"])
def push_status():
    reason = push.status_reason()
    return jsonify({
        "available": reason is None,
        "reason": reason,
        "public_key": push.public_key() if reason is None else None,
        "subscriptions": len(notes.list_subscriptions()),
        "enabled": get_setting("reminders")["channels"]["push"],
    })


@reminders_bp.route("/api/push/subscribe", methods=["POST"])
def subscribe():
    data = request.get_json(silent=True) or {}
    sub = data.get("subscription") or {}
    endpoint = sub.get("endpoint", "")
    keys = sub.get("keys") or {}
    if not endpoint.startswith("https://") or not keys.get("p256dh") or not keys.get("auth"):
        return jsonify({"error": "That isn't a valid push subscription."}), 400

    notes.save_subscription(endpoint, keys["p256dh"], keys["auth"])
    settings = get_setting("reminders")
    settings["channels"]["push"] = True
    save_setting("reminders", settings)
    return jsonify({"message": "Push notifications are on for this browser."})


@reminders_bp.route("/api/push/unsubscribe", methods=["POST"])
def unsubscribe():
    data = request.get_json(silent=True) or {}
    notes.remove_subscription(data.get("endpoint", ""))
    if not notes.list_subscriptions():
        settings = get_setting("reminders")
        settings["channels"]["push"] = False
        save_setting("reminders", settings)
    return jsonify({"message": "Push notifications are off for this browser."})


@reminders_bp.route("/api/push/test", methods=["POST"])
def test_push():
    sent, failed, problem = push.send("Test from Scholarship Tracker", "Push notifications are working.", "/")
    if sent == 0:
        return jsonify({"error": problem or "Nothing was sent."}), 400
    return jsonify({"sent": sent, "failed": failed, "message": f"Sent to {sent} browser(s)."})
