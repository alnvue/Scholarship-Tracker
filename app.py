import sqlite3
from urllib.parse import urlsplit

from flask import Flask, jsonify, request

from database import (
    STATUSES,
    create_tables,
    list_scholarships_full,
    get_scholarship,
    find_duplicate,
    add_scholarship,
    update_scholarship,
    update_status,
    get_status_history,
    delete_scholarship,
)
from validation import clean_scholarship
from essays_db import create_essay_table
from essays_routes import essays_bp
from calendar_routes import calendar_bp
from catalog_db import create_catalog_table
from catalog_routes import catalog_bp
from requirements_routes import requirements_bp, remove_file, MAX_UPLOAD_MB
from settings_db import create_settings_table
from notifications_db import create_notifications_table
from achievements import create_achievements_table
from resources_db import create_resources_table
from reminders_routes import reminders_bp
from insights_routes import insights_bp
from profile_db import create_profile_table
from profile_routes import profile_bp
from shop_db import create_purchases_table
from reminders import start_scheduler

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_MB * 1024 * 1024

LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}


@app.before_request
def only_this_computer():
    """Other websites open in your browser must not be able to read or change your tracker.

    Browsers say which site a request comes from (Origin) and which address it was sent to (Host).
    Both have to be this computer. The clipper extension is allowed, except for your profile.
    """
    try:
        host = urlsplit(f"//{request.host}").hostname
        origin = urlsplit(request.headers.get("Origin", ""))
        origin_host = origin.hostname
    except ValueError:
        return jsonify({"error": "Not allowed."}), 403
    if host not in LOCAL_HOSTS:
        return jsonify({"error": "Not allowed."}), 403
    if "Origin" in request.headers:
        from_app = origin.scheme in ("http", "https") and origin_host in LOCAL_HOSTS
        from_extension = origin.scheme.endswith("-extension") and not request.path.startswith("/api/profile")
        if not (from_app or from_extension):
            return jsonify({"error": "Not allowed."}), 403


create_tables()
create_essay_table()
create_catalog_table()
create_settings_table()
create_notifications_table()
create_achievements_table()
create_resources_table()
create_profile_table()
create_purchases_table()
app.register_blueprint(essays_bp)
app.register_blueprint(calendar_bp)
app.register_blueprint(catalog_bp)
app.register_blueprint(requirements_bp)
app.register_blueprint(reminders_bp)
app.register_blueprint(insights_bp)
app.register_blueprint(profile_bp)


@app.errorhandler(413)
def too_large(_error):
    return jsonify({"error": f"That file is too big. The limit is {MAX_UPLOAD_MB} MB."}), 413


@app.errorhandler(sqlite3.OperationalError)
def database_problem(error):
    app.logger.error("Database problem: %s", error)
    if "locked" in str(error):
        return jsonify({"error": "The tracker's database is busy. Stop python app.py, start it again, then retry."}), 503
    return jsonify({"error": f"The tracker's database had a problem: {error}"}), 500


@app.route("/api/statuses", methods=["GET"])
def list_statuses():
    return jsonify(STATUSES)


@app.route("/api/scholarships", methods=["GET"])
def list_scholarships():
    return jsonify(list_scholarships_full())


@app.route("/api/scholarships/<int:scholarship_id>", methods=["GET"])
def one_scholarship(scholarship_id):
    scholarship = get_scholarship(scholarship_id)
    if scholarship is None:
        return jsonify({"error": "Scholarship not found."}), 404
    scholarship["history"] = get_status_history(scholarship_id)
    return jsonify(scholarship)


@app.route("/api/scholarships", methods=["POST"])
def create_scholarship():
    data = request.get_json(silent=True)
    values, error = clean_scholarship(data)
    if error:
        return jsonify({"error": error}), 400

    duplicate = find_duplicate(values["name"], values["provider"])
    if duplicate and not data.get("allow_duplicate"):
        return jsonify({
            "error": f'"{duplicate["name"]}" from this sponsor is already in your tracker.',
            "duplicate_id": duplicate["id"],
        }), 409

    new_id = add_scholarship(
        values.pop("name"), values.pop("amount"), values.pop("deadline"), values.pop("requirements"), **values
    )
    return jsonify({"message": "Saved", "id": new_id}), 201


@app.route("/api/scholarships/<int:scholarship_id>", methods=["PUT"])
def edit_scholarship(scholarship_id):
    if get_scholarship(scholarship_id) is None:
        return jsonify({"error": "Scholarship not found."}), 404

    data = request.get_json(silent=True)
    values, error = clean_scholarship(data)
    if error:
        return jsonify({"error": error}), 400

    duplicate = find_duplicate(values["name"], values["provider"], exclude_id=scholarship_id)
    if duplicate and not data.get("allow_duplicate"):
        return jsonify({
            "error": f'"{duplicate["name"]}" from this sponsor is already in your tracker.',
            "duplicate_id": duplicate["id"],
        }), 409

    update_scholarship(
        scholarship_id, values.pop("name"), values.pop("amount"), values.pop("deadline"), values.pop("requirements"), **values
    )
    return jsonify({"message": "Updated"})


@app.route("/api/scholarships/<int:scholarship_id>/status", methods=["PUT"])
def change_status(scholarship_id):
    data = request.get_json(silent=True) or {}
    try:
        found = update_status(scholarship_id, data.get("status", ""))
    except ValueError:
        return jsonify({"error": f"Status must be one of: {', '.join(STATUSES)}."}), 400
    if not found:
        return jsonify({"error": "Scholarship not found."}), 404
    return jsonify({"message": "Updated", "history": get_status_history(scholarship_id)})


@app.route("/api/scholarships/<int:scholarship_id>", methods=["DELETE"])
def remove_scholarship(scholarship_id):
    for stored_file in delete_scholarship(scholarship_id):
        remove_file(stored_file)
    return jsonify({"message": "Deleted"})


if __name__ == "__main__":
    import os

    # In debug mode Flask runs a watcher process plus the real server. Only the real server
    # (WERKZEUG_RUN_MAIN=true) checks reminders, so they aren't sent twice.
    if os.environ.get("WERKZEUG_RUN_MAIN") == "true":
        start_scheduler()
    app.run(debug=True)
