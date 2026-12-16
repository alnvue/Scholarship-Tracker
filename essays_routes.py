import json

from flask import Blueprint, jsonify, request
from essays_db import get_essays, get_essay, add_essay, update_essay, delete_essay

essays_bp = Blueprint("essays", __name__)

NUMBER_POSITIONS = {"top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"}
NUMBER_FORMATS = {"number", "page", "page-of"}
MAX_PREFIX = 40


def clean_page_numbers(data):
    """The page number setting as text to store. "" means off, None means it wasn't sent."""
    if "page_numbers" not in data:
        return None
    value = data["page_numbers"]
    if not isinstance(value, dict):
        return ""
    if value.get("position") not in NUMBER_POSITIONS or value.get("format") not in NUMBER_FORMATS:
        return ""
    return json.dumps({
        "position": value["position"],
        "format": value["format"],
        "first": bool(value.get("first", True)),
        "prefix": str(value.get("prefix") or "").strip()[:MAX_PREFIX],  # text before the number, like a last name
    })


def essay_to_dict(row):
    return {
        "id": row[0],
        "title": row[1],
        "themes": [t for t in (row[2] or "").split(",") if t],
        "content": row[3] or "",
        "updated_at": row[4],
        "html": row[5] or "",
        "page_numbers": json.loads(row[6]) if row[6] else None,
    }


def read_essay_data():
    data = request.get_json()

    title = data.get("title", "").strip()
    themes = [t.strip().replace(",", "") for t in data.get("themes", []) if t.strip()]
    content = data.get("content", "")
    html = data.get("html", "")

    if not title:
        return None, "Give the essay a title."
    if len(content) > 50000 or len(html) > 200000:
        return None, "That essay is too long to save."

    return (title, ",".join(themes), content, html, clean_page_numbers(data)), None


@essays_bp.route("/api/essays", methods=["GET"])
def list_essays():
    return jsonify([essay_to_dict(row) for row in get_essays()])


@essays_bp.route("/api/essays", methods=["POST"])
def create_essay():
    values, error = read_essay_data()
    if error:
        return jsonify({"error": error}), 400

    essay_id = add_essay(*values)
    return jsonify(essay_to_dict(get_essay(essay_id))), 201


@essays_bp.route("/api/essays/<int:essay_id>", methods=["PUT"])
def edit_essay(essay_id):
    if get_essay(essay_id) is None:
        return jsonify({"error": "Essay not found."}), 404

    values, error = read_essay_data()
    if error:
        return jsonify({"error": error}), 400

    update_essay(essay_id, *values)
    return jsonify(essay_to_dict(get_essay(essay_id)))


@essays_bp.route("/api/essays/<int:essay_id>", methods=["DELETE"])
def remove_essay(essay_id):
    delete_essay(essay_id)
    return jsonify({"message": "Deleted"})