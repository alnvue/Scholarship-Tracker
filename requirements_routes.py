import os
import uuid

from flask import Blueprint, jsonify, request, send_from_directory
from werkzeug.utils import secure_filename

import requirements_db as reqs
from database import get_scholarship
from validation import iso_date

requirements_bp = Blueprint("requirements", __name__)

# Attached files are kept here, renamed to random names so they can't clash or be guessed
UPLOAD_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads")
ALLOWED_EXTENSIONS = {"pdf", "doc", "docx", "odt", "rtf", "txt", "png", "jpg", "jpeg"}
MAX_UPLOAD_MB = 10


def clean_item(data, partial=False):
    """Check a checklist item from the browser. Returns (values, error)."""
    if not isinstance(data, dict):
        return None, "Send the item as JSON."

    values = {}
    if "title" in data or not partial:
        title = str(data.get("title") or "").strip()[:200]
        if not title:
            return None, "Give the item a name."
        values["title"] = title
    if "category" in data or not partial:
        category = str(data.get("category") or "Other").strip()
        values["category"] = category if category in reqs.CATEGORIES else "Other"
    if "due_date" in data or not partial:
        due = iso_date(data.get("due_date"))
        if due is None:
            return None, "The due date isn't a valid date."
        values["due_date"] = due
    if "notes" in data or not partial:
        values["notes"] = str(data.get("notes") or "")[:2000]
    if "done" in data:
        values["done"] = bool(data.get("done"))

    return values, None


def remove_file(stored_name):
    if not stored_name:
        return
    path = os.path.join(UPLOAD_DIR, os.path.basename(stored_name))
    if os.path.exists(path):
        os.remove(path)


@requirements_bp.route("/api/requirements/categories")
def categories():
    return jsonify(reqs.CATEGORIES)


@requirements_bp.route("/api/requirements/upcoming")
def upcoming():
    return jsonify(reqs.list_open_with_dates())


@requirements_bp.route("/api/scholarships/<int:scholarship_id>/requirements", methods=["GET"])
def list_items(scholarship_id):
    if get_scholarship(scholarship_id) is None:
        return jsonify({"error": "Scholarship not found."}), 404
    return jsonify(reqs.list_for(scholarship_id))


@requirements_bp.route("/api/scholarships/<int:scholarship_id>/requirements", methods=["POST"])
def add_item(scholarship_id):
    if get_scholarship(scholarship_id) is None:
        return jsonify({"error": "Scholarship not found."}), 404

    values, error = clean_item(request.get_json(silent=True))
    if error:
        return jsonify({"error": error}), 400

    # Nothing picked? Guess from the name: "Two recommendation letters" -> Recommendation letter
    if values["category"] == "Other":
        values["category"] = reqs.guess_category(values["title"])

    reqs.add(scholarship_id, values["title"], values["category"], values["due_date"], values["notes"])
    return jsonify(reqs.list_for(scholarship_id)), 201


@requirements_bp.route("/api/requirements/<int:item_id>", methods=["PUT"])
def edit_item(item_id):
    row = reqs.get(item_id)
    if row is None:
        return jsonify({"error": "Checklist item not found."}), 404

    values, error = clean_item(request.get_json(silent=True), partial=True)
    if error:
        return jsonify({"error": error}), 400

    reqs.update(item_id, values)
    return jsonify(reqs.list_for(row["scholarship_id"]))


@requirements_bp.route("/api/requirements/<int:item_id>", methods=["DELETE"])
def delete_item(item_id):
    row = reqs.get(item_id)
    if row is None:
        return jsonify({"error": "Checklist item not found."}), 404

    remove_file(row["attachment_file"])
    reqs.delete(item_id)
    return jsonify(reqs.list_for(row["scholarship_id"]))


@requirements_bp.route("/api/requirements/<int:item_id>/attachment", methods=["POST"])
def upload(item_id):
    row = reqs.get(item_id)
    if row is None:
        return jsonify({"error": "Checklist item not found."}), 404

    file = request.files.get("file")
    if file is None or not file.filename:
        return jsonify({"error": "Choose a file to attach."}), 400

    display_name = secure_filename(file.filename) or "attachment"
    extension = display_name.rsplit(".", 1)[-1].lower() if "." in display_name else ""
    if extension not in ALLOWED_EXTENSIONS:
        allowed = ", ".join(sorted(ALLOWED_EXTENSIONS))
        return jsonify({"error": f"That file type isn't allowed. Use one of: {allowed}."}), 400

    os.makedirs(UPLOAD_DIR, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}.{extension}"
    file.save(os.path.join(UPLOAD_DIR, stored_name))

    remove_file(row["attachment_file"])  # replace any earlier attachment
    reqs.set_attachment(item_id, display_name, stored_name)
    return jsonify(reqs.list_for(row["scholarship_id"]))


@requirements_bp.route("/api/requirements/<int:item_id>/attachment", methods=["GET"])
def download(item_id):
    row = reqs.get(item_id)
    if row is None or not row["attachment_file"]:
        return jsonify({"error": "No file attached."}), 404

    # Always download (never open in the browser), so an attached file can't run as a web page
    return send_from_directory(
        UPLOAD_DIR,
        os.path.basename(row["attachment_file"]),
        as_attachment=True,
        download_name=row["attachment_name"] or "attachment",
        mimetype="application/octet-stream",
    )


@requirements_bp.route("/api/requirements/<int:item_id>/attachment", methods=["DELETE"])
def remove_attachment(item_id):
    row = reqs.get(item_id)
    if row is None:
        return jsonify({"error": "Checklist item not found."}), 404

    remove_file(row["attachment_file"])
    reqs.set_attachment(item_id, None, None)
    return jsonify(reqs.list_for(row["scholarship_id"]))
