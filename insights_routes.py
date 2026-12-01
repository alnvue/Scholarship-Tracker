from flask import Blueprint, Response, jsonify, request

import resources_db as resources
from analytics import scholarships_csv, summary
from validation import web_link

insights_bp = Blueprint("insights", __name__)


@insights_bp.route("/api/analytics", methods=["GET"])
def analytics():
    return jsonify(summary())


@insights_bp.route("/api/reports/scholarships.csv", methods=["GET"])
def export_csv():
    return Response(
        scholarships_csv(),
        mimetype="text/csv",
        headers={"Content-Disposition": 'attachment; filename="scholarship-report.csv"'},
    )


# ---------------- Research Hub ----------------

def clean_resource(data):
    if not isinstance(data, dict):
        return None, "Send the resource as JSON."
    name = str(data.get("name") or "").strip()[:200]
    category = str(data.get("category") or "").strip()
    url = web_link(data.get("url"))
    if not name:
        return None, "Give the resource a name."
    if category not in resources.CATEGORIES:
        return None, "Pick one of the categories."
    if not url:
        return None, "Add the official link (starting with https://)."
    return {
        "name": name,
        "category": category,
        "url": url,
        "description": str(data.get("description") or "").strip()[:1000],
        "notes": str(data.get("notes") or "")[:2000],
    }, None


@insights_bp.route("/api/resources", methods=["GET"])
def list_resources():
    return jsonify({"categories": resources.CATEGORIES, "items": resources.list_all()})


@insights_bp.route("/api/resources", methods=["POST"])
def add_resource():
    values, error = clean_resource(request.get_json(silent=True))
    if error:
        return jsonify({"error": error}), 400
    new_id = resources.add(**values)
    return jsonify(resources.get(new_id)), 201


@insights_bp.route("/api/resources/<int:resource_id>", methods=["PUT"])
def edit_resource(resource_id):
    current = resources.get(resource_id)
    if current is None:
        return jsonify({"error": "Resource not found."}), 404
    data = request.get_json(silent=True) or {}

    if current["builtin_key"]:
        # Built-in resources were checked against the official site, so only your notes can change
        resources.update(resource_id, {"notes": str(data.get("notes") or "")[:2000]})
    else:
        values, error = clean_resource({**current, **data})
        if error:
            return jsonify({"error": error}), 400
        resources.update(resource_id, values)
    return jsonify(resources.get(resource_id))


@insights_bp.route("/api/resources/<int:resource_id>", methods=["DELETE"])
def delete_resource(resource_id):
    current = resources.get(resource_id)
    if current is None:
        return jsonify({"error": "Resource not found."}), 404
    if current["builtin_key"]:
        return jsonify({"error": "Built-in resources can't be deleted, but you can ignore them."}), 400
    resources.delete(resource_id)
    return jsonify({"message": "Deleted"})
