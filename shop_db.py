"""The shop: banners and picture borders you buy with the coins from achievements.

Coins are never stored as a number that could drift. They are always worked out as
points from earned achievements minus what you've spent. How each item looks lives in
frontend/src/profile (Banners.jsx and Borders.jsx), matched by its id.
"""
import sqlite3
from contextlib import closing
from datetime import datetime

from achievements import BADGES
from database import DB_FILE

# id: (kind, name, price)
ITEMS = {
    "clouds": ("banner", "Cotton Clouds", 10),
    "sunset": ("banner", "Sunset Hills", 15),
    "waves": ("banner", "Ocean Waves", 20),
    "confetti": ("banner", "Grad Confetti", 20),
    "campus": ("banner", "Campus at Night", 25),
    "blossom": ("banner", "Cherry Blossoms", 25),
    "pixels": ("banner", "Pixel Garden", 30),
    "aurora": ("banner", "Northern Lights", 35),
    "bookshelf": ("banner", "Cozy Bookshelf", 35),
    "space": ("banner", "Space Explorer", 40),
    "bubbles": ("border", "Bubble Pop", 10),
    "sprout": ("border", "Little Sprout", 15),
    "rainbow": ("border", "Rainbow Ring", 20),
    "daisies": ("border", "Daisy Chain", 25),
    "neon": ("border", "Neon Glow", 25),
    "stars": ("border", "Star Orbit", 30),
    "cat": ("border", "Cat Ears", 30),
    "bunny": ("border", "Bunny Ears", 35),
    "laurel": ("border", "Golden Laurel", 40),
    "crown": ("border", "Royal Crown", 55),
}


class ShopError(Exception):
    """Something the shopper should be told."""


def create_purchases_table():
    with closing(sqlite3.connect(DB_FILE)) as conn:
        conn.execute("CREATE TABLE IF NOT EXISTS purchases (item TEXT PRIMARY KEY, price INTEGER NOT NULL, bought_at TEXT NOT NULL)")
        conn.commit()


def _wallet(conn):
    earned = sum(BADGES[key][2] for (key,) in conn.execute("SELECT key FROM achievements") if key in BADGES)
    owned = dict(conn.execute("SELECT item, price FROM purchases").fetchall())
    return earned, owned


def status():
    with closing(sqlite3.connect(DB_FILE)) as conn:
        earned, owned = _wallet(conn)
    spent = sum(owned.values())
    return {
        "coins": earned - spent,
        "earned": earned,
        "spent": spent,
        "items": [{"id": i, "kind": kind, "name": name, "price": price, "owned": i in owned} for i, (kind, name, price) in ITEMS.items()],
    }


def buy(item):
    if item not in ITEMS:
        raise ShopError("That item isn't in the shop.")
    _kind, name, price = ITEMS[item]

    with closing(sqlite3.connect(DB_FILE)) as conn:
        conn.execute("BEGIN IMMEDIATE")  # so two fast clicks can't spend the same coins
        earned, owned = _wallet(conn)
        if item in owned:
            raise ShopError(f"You already own {name}.")
        short = price - (earned - sum(owned.values()))
        if short > 0:
            raise ShopError(f"You need {short} more coins for {name}.")
        conn.execute("INSERT INTO purchases (item, price, bought_at) VALUES (?, ?, ?)", (item, price, datetime.now().isoformat(timespec="seconds")))
        conn.commit()


def owns(item, kind):
    if item not in ITEMS or ITEMS[item][0] != kind:
        return False
    with closing(sqlite3.connect(DB_FILE)) as conn:
        return conn.execute("SELECT 1 FROM purchases WHERE item = ?", (item,)).fetchone() is not None
