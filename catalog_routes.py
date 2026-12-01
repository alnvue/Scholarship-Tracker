from flask import Blueprint, jsonify, request

import catalog_db as catalog
import requirements_db as reqs
from database import add_scholarship, find_duplicate as find_tracker_duplicate, get_scholarship
from validation import clean_listing

catalog_bp = Blueprint("catalog", __name__)


@catalog_bp.route("/api/catalog", methods=["GET"])
def list_listings():
    return jsonify(catalog.list_all())


@catalog_bp.route("/api/catalog", methods=["POST"])
def create_listing():
    data = request.get_json(silent=True)
    values, error = clean_listing(data)
    if error:
        return jsonify({"error": error}), 400

    duplicate = catalog.find_duplicate(values)
    if duplicate:
        return jsonify({"error": f'"{duplicate["name"]}" is already in the database.', "duplicate_id": duplicate["id"]}), 409

    new_id = catalog.add(values, verified=bool(data.get("verified")))
    return jsonify(catalog.get(new_id)), 201


@catalog_bp.route("/api/catalog/<int:listing_id>", methods=["PUT"])
def edit_listing(listing_id):
    current = catalog.get(listing_id)
    if current is None:
        return jsonify({"error": "Listing not found."}), 404

    data = request.get_json(silent=True)
    values, error = clean_listing(data)
    if error:
        return jsonify({"error": error}), 400

    duplicate = catalog.find_duplicate(values, exclude_id=listing_id)
    if duplicate:
        return jsonify({"error": f'"{duplicate["name"]}" is already in the database.', "duplicate_id": duplicate["id"]}), 409

    # Keep the "checked on" date unless the person turns it off, or re-confirms it
    verified = data.get("verified")
    if verified and current["verified"] and not data.get("reverify"):
        verified = None
    catalog.update(listing_id, values, verified=None if verified is None else bool(verified))
    return jsonify(catalog.get(listing_id))


@catalog_bp.route("/api/catalog/<int:listing_id>", methods=["DELETE"])
def delete_listing(listing_id):
    catalog.delete(listing_id)
    return jsonify({"message": "Deleted"})


@catalog_bp.route("/api/catalog/<int:listing_id>/researched", methods=["PUT"])
def mark_researched(listing_id):
    if catalog.get(listing_id) is None:
        return jsonify({"error": "Listing not found."}), 404
    data = request.get_json(silent=True) or {}
    catalog.set_researched(listing_id, bool(data.get("researched", True)))
    return jsonify(catalog.get(listing_id))


@catalog_bp.route("/api/catalog/<int:listing_id>/save", methods=["POST"])
def save_to_tracker(listing_id):
    """Copy a listing into My Scholarships, with a checklist made from its required documents."""
    listing = catalog.get(listing_id)
    if listing is None:
        return jsonify({"error": "Listing not found."}), 404

    if listing["tracker_id"]:
        return jsonify({"error": "This scholarship is already in your tracker.", "tracker_id": listing["tracker_id"]}), 409

    duplicate = find_tracker_duplicate(listing["name"], listing["sponsor"])
    if duplicate:
        return jsonify({"error": f'"{duplicate["name"]}" is already in your tracker.', "tracker_id": duplicate["id"]}), 409

    if not listing["deadline"]:
        return jsonify({"error": "Add a deadline to this listing before saving it to your tracker."}), 400

    new_id = add_scholarship(
        listing["name"],
        listing["amount"] or 0,
        listing["deadline"],
        listing["required_documents"],
        provider=listing["sponsor"],
        link=listing["url"],
        description=listing["description"],
        open_date=listing["open_date"],
        winner_date=listing["winner_date"],
        award_type=listing["award_type"],
        eligibility=listing["eligibility"],
        majors=listing["majors"],
        location=listing["location"],
        education_level=listing["education_level"],
        min_gpa=listing["min_gpa"],
        citizenship=listing["citizenship"],
        required_documents=listing["required_documents"],
        source=listing["source"],
        catalog_id=listing_id,
    )

    for title in reqs.split_documents(listing["required_documents"]):
        reqs.add(new_id, title, reqs.guess_category(title), listing["deadline"])

    catalog.set_researched(listing_id, True)
    return jsonify({"tracker_id": new_id, "scholarship": get_scholarship(new_id)}), 201
