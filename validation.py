"""Checks and cleans what the browser sends before it reaches the database."""
from datetime import date

TEXT_LIMITS = {
    "name": 200, "provider": 200, "sponsor": 200, "link": 500, "url": 500,
    "description": 4000, "requirements": 4000, "eligibility": 4000, "required_documents": 4000,
    "award_type": 100, "majors": 500, "location": 200, "education_level": 200,
    "citizenship": 200, "source": 500, "award_notes": 2000,
}
DATE_FIELDS = ["deadline", "open_date", "winner_date", "follow_up_date"]


def text(data, key):
    value = data.get(key)
    if value is None:
        return ""
    value = str(value).strip()
    return value[: TEXT_LIMITS.get(key, 1000)]


def web_link(value):
    """Only allow normal web addresses, never javascript: or other schemes."""
    value = (value or "").strip()
    if not value:
        return ""
    if not value.lower().startswith(("http://", "https://")):
        return None
    if " " in value:
        return None
    return value


def number(value, low=None, high=None):
    """Turn "1,500" or 1500 into 1500.0. Empty becomes None. Returns False if it isn't a number."""
    if value is None or str(value).strip() == "":
        return None
    try:
        n = float(str(value).replace(",", "").replace("$", "").strip())
    except ValueError:
        return False
    if (low is not None and n < low) or (high is not None and n > high):
        return False
    return n


def iso_date(value):
    """"2026-12-01" stays as is. Empty becomes "". Returns None if it isn't a real date."""
    value = (value or "").strip()
    if not value:
        return ""
    try:
        return date.fromisoformat(value).isoformat()
    except ValueError:
        return None


def check_dates(values):
    deadline = values.get("deadline") or ""
    open_date = values.get("open_date") or ""
    winner_date = values.get("winner_date") or ""

    if open_date and deadline and open_date > deadline:
        return "The open date must be on or before the deadline."
    if winner_date and deadline and winner_date < deadline:
        return "The winner date must be on or after the deadline."
    return None


def clean_common(data, values):
    """Fields shared by tracker scholarships and database listings. Returns an error or None."""
    for key in ["description", "eligibility", "required_documents", "award_type", "majors",
                "location", "education_level", "citizenship", "source"]:
        values[key] = text(data, key)

    for key in DATE_FIELDS:
        if key in data or key == "deadline":
            parsed = iso_date(data.get(key))
            if parsed is None:
                return f"{key.replace('_', ' ').capitalize()} isn't a valid date."
            values[key] = parsed

    amount = number(data.get("amount"), low=0)
    if amount is False:
        return "The award amount must be a number of 0 or more."
    values["amount"] = amount

    gpa = number(data.get("min_gpa"), low=0, high=5)
    if gpa is False:
        return "Minimum GPA must be a number between 0 and 5."
    values["min_gpa"] = gpa

    return check_dates(values)


def clean_scholarship(data):
    """For My Scholarships. Returns (values, error)."""
    if not isinstance(data, dict):
        return None, "Send the scholarship as JSON."

    values = {"name": text(data, "name"), "provider": text(data, "provider"), "requirements": text(data, "requirements")}
    if not values["name"]:
        return None, "Give the scholarship a name."

    error = clean_common(data, values)
    if error:
        return None, error
    if values["amount"] is None:
        return None, "Add the award amount (use 0 if it varies)."
    if not values["deadline"]:
        return None, "Add the application deadline."

    link = web_link(data.get("link"))
    if link is None:
        return None, "The link must start with http:// or https://."
    values["link"] = link

    award = number(data.get("award_amount"), low=0)
    if award is False:
        return None, "The amount awarded must be a number of 0 or more."
    values["award_amount"] = award
    values["award_notes"] = text(data, "award_notes")

    return values, None


def clean_listing(data):
    """For the Scholarship Database. Returns (values, error)."""
    if not isinstance(data, dict):
        return None, "Send the listing as JSON."

    values = {"name": text(data, "name"), "sponsor": text(data, "sponsor")}
    if not values["name"]:
        return None, "Give the scholarship a name."

    error = clean_common(data, values)
    if error:
        return None, error

    url = web_link(data.get("url"))
    if url is None:
        return None, "The official link must start with http:// or https://."
    values["url"] = url

    if not values["source"] and not values["url"]:
        return None, "Add the official link or say where you found this scholarship."

    return values, None
