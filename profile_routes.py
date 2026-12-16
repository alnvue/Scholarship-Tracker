import os
import re
import uuid
from datetime import date

from flask import Blueprint, jsonify, request, send_from_directory

import requirements_routes as files
import shop_db as shop
from private_data import PrivateDataError, lock, unlock
from profile_db import TEXT_FIELDS, get_profile, update_profile
from validation import iso_date

profile_bp = Blueprint("profile", __name__)

MAX_PHOTO_MB = 3


@profile_bp.after_request
def keep_private(response):
    """Never let a browser or proxy keep a copy of profile answers."""
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@profile_bp.errorhandler(PrivateDataError)
def private_problem(error):
    return jsonify({"error": str(error)}), 503


@profile_bp.errorhandler(shop.ShopError)
def shop_problem(error):
    return jsonify({"error": str(error)}), 400


def public_profile():
    """Everything except the private details, which have their own address."""
    row = get_profile()
    return {
        **{key: row[key] or "" for key in TEXT_FIELDS},
        "photo": f"/api/profile/photo?v={row['photo'][:12]}" if row["photo"] else None,
        "banner": row["banner"] or None,
        "border": row["border"] or None,
        "has_private": bool(row["private"]),
    }


@profile_bp.route("/api/profile", methods=["GET"])
def read_profile():
    return jsonify(public_profile())


@profile_bp.route("/api/profile", methods=["PUT"])
def save_profile():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Send the profile as JSON."}), 400
    update_profile({key: str(data.get(key) or "").strip()[:limit] for key, limit in TEXT_FIELDS.items() if key in data})
    return jsonify(public_profile())


# ---------------- Private details ----------------

def clean_private(data):
    """Returns (values, error). Error messages never repeat what was typed."""
    birth_date = iso_date(str(data.get("birth_date") or ""))  # stored as 2005-12-25, shown as 25/12/05
    email = str(data.get("email") or "").strip()
    phone = str(data.get("phone") or "").strip()

    if birth_date is None or (birth_date and not "1900-01-01" <= birth_date <= date.today().isoformat()):
        return None, "That birth date doesn't look right."
    if email and (len(email) > 254 or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email)):
        return None, "That email address doesn't look right."
    if phone and (not re.fullmatch(r"\+?[\d\s().-]+", phone) or not 7 <= len(re.sub(r"\D", "", phone)) <= 15):
        return None, "That phone number doesn't look right."
    return {"birth_date": birth_date, "email": email, "phone": phone}, None


@profile_bp.route("/api/profile/private", methods=["GET"])
def read_private():
    values = unlock(get_profile()["private"])
    return jsonify({key: values.get(key, "") for key in ("birth_date", "email", "phone")})


@profile_bp.route("/api/profile/private", methods=["PUT"])
def save_private():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Send the details as JSON."}), 400
    values, error = clean_private(data)
    if error:
        return jsonify({"error": error}), 400
    update_profile({"private": lock(values) if any(values.values()) else ""})
    return jsonify({"message": "Saved"})


# ---------------- Photo ----------------

def image_type(head):
    """Works out the type from the file itself, because a file name can say anything."""
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if head.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "webp"
    return None


@profile_bp.route("/api/profile/photo", methods=["POST"])
def upload_photo():
    file = request.files.get("photo")
    if file is None:
        return jsonify({"error": "Choose a picture."}), 400
    data = file.read(MAX_PHOTO_MB * 1024 * 1024 + 1)
    if len(data) > MAX_PHOTO_MB * 1024 * 1024:
        return jsonify({"error": f"That picture is too big. The limit is {MAX_PHOTO_MB} MB."}), 413
    kind = image_type(data[:16])
    if kind is None:
        return jsonify({"error": "Use a JPEG, PNG, or WebP picture."}), 400

    os.makedirs(files.UPLOAD_DIR, exist_ok=True)
    name = f"{uuid.uuid4().hex}.{kind}"
    with open(os.path.join(files.UPLOAD_DIR, name), "wb") as f:
        f.write(data)
    old = get_profile()["photo"]
    update_profile({"photo": name})
    files.remove_file(old)
    return jsonify(public_profile())


@profile_bp.route("/api/profile/photo", methods=["GET"])
def read_photo():
    name = get_profile()["photo"]
    if not name:
        return jsonify({"error": "No picture yet."}), 404
    return send_from_directory(files.UPLOAD_DIR, os.path.basename(name))


@profile_bp.route("/api/profile/photo", methods=["DELETE"])
def delete_photo():
    old = get_profile()["photo"]
    update_profile({"photo": ""})
    files.remove_file(old)
    return jsonify(public_profile())


# ---------------- Shop ----------------

@profile_bp.route("/api/shop", methods=["GET"])
def read_shop():
    return jsonify(shop.status())


@profile_bp.route("/api/shop/buy", methods=["POST"])
def buy_item():
    shop.buy(str((request.get_json(silent=True) or {}).get("item") or ""))
    return jsonify(shop.status())


@profile_bp.route("/api/profile/look", methods=["PUT"])
def choose_look():
    """Wear an item you own, or take it off with null."""
    data = request.get_json(silent=True) or {}
    changes = {}
    for kind in ("banner", "border"):
        if kind not in data:
            continue
        item = data[kind]
        if item and not shop.owns(str(item), kind):
            return jsonify({"error": "You don't own that yet."}), 400
        changes[kind] = str(item) if item else ""
    if changes:
        update_profile(changes)
    return jsonify(public_profile())
