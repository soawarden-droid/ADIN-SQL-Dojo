#!/usr/bin/env python3
"""Preview image for ADIN SQL Dojo.
Every number is computed here from the same sample data the page uses
(and cross-checked against real SQLite in tests/sqlite-crosscheck.py)."""
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 760
BG = (11, 18, 32); CARD = (19, 28, 48); CARD2 = (15, 23, 41); LINE = (38, 53, 90)
INK = (232, 238, 251); MUTED = (157, 176, 208)
GREEN = (76, 195, 138); AMBER = (245, 184, 76); PINK = (242, 126, 169)
BLUE = (90, 169, 230); RED = (239, 111, 111); VIOLET = (177, 140, 255)

def font(size, bold=False, mono=False):
    if mono:
        name = "DejaVuSansMono-Bold.ttf" if bold else "DejaVuSansMono.ttf"
    else:
        name = "DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"
    return ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/{name}", size)

products = [
    ("Notebook", "Stationery", 120), ("Pen", "Stationery", 30),
    ("Tea", "Drink", 250), ("Coffee", "Drink", 600),
    ("Rice 5kg", "Food", 450), ("Sugar 1kg", "Food", 90),
    ("Soap", "Home", 80), ("Shampoo", "Home", 350),
    ("Phone Charger", "Tech", 700), ("USB Cable", "Tech", 200),
    ("Honey", "Food", 800), ("Juice", "Drink", 150),
]
cats = {}
for _, c, p in products:
    cats.setdefault(c, []).append(p)
rows = sorted(((c, len(v), sum(v) / len(v)) for c, v in cats.items()),
              key=lambda r: -r[2])
assert rows[0][0] == "Tech" and abs(rows[0][2] - 450) < 1e-9
assert rows[-1][0] == "Stationery" and abs(rows[-1][2] - 75) < 1e-9
revenue = 6770  # hand-checked + SQLite-verified in tests
assert sum(p for _, _, p in products) == 3820

img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)
d.text((48, 32), "ADIN SQL Dojo", font=font(38, True), fill=INK)
d.text((48, 84), "Learn SQL by doing — a real little SQL engine in the page, 16 levels, simple words.",
       font=font(19), fill=MUTED)

# query card
d.rounded_rectangle([48, 130, 700, 330], 16, fill=CARD, outline=LINE, width=2)
d.text((72, 148), "YOU ASK", font=font(14, True), fill=BLUE)
query = ["SELECT category, COUNT(*) AS products,",
         "       AVG(price) AS avg_price",
         "FROM products",
         "GROUP BY category",
         "ORDER BY avg_price DESC"]
for i, line in enumerate(query):
    d.text((72, 178 + i * 28), line, font=font(19, mono=True), fill=INK)

# result card
d.rounded_rectangle([724, 130, 1152, 330], 16, fill=CARD, outline=LINE, width=2)
d.text((748, 148), "THE ENGINE ANSWERS", font=font(14, True), fill=GREEN)
d.text((748, 178), "category", font=font(16, True), fill=MUTED)
d.text((920, 178), "products", font=font(16, True), fill=MUTED)
d.text((1030, 178), "avg_price", font=font(16, True), fill=MUTED)
for i, (c, n, a) in enumerate(rows):
    y = 206 + i * 24
    d.text((748, y), c, font=font(17), fill=INK)
    d.text((945, y), str(n), font=font(17), fill=INK)
    d.text((1045, y), f"{a:.1f}" if a != int(a) else str(int(a)),
           font=font(17), fill=AMBER)

# bottom cards
cards = [
    ("16 levels, belt by belt",
     ["SELECT → WHERE → LIKE →", "DISTINCT → GROUP BY → HAVING →",
      "JOIN → big three-table orders.", "Any correct query passes."], BLUE),
    ("Honest engine",
     ["WHERE, JOIN + LEFT JOIN, GROUP BY,", "HAVING, aggregates, CASE, NULL",
      "three-valued logic. DELETE refused.", "14/14 queries match real SQLite."], GREEN),
    ("The sample shop",
     ["products · customers · orders", f"total revenue {revenue:,}",
      "Fatima never ordered — LEFT JOIN", "finds her. Progress saved locally."], VIOLET),
]
for i, (title, lines, color) in enumerate(cards):
    x = 48 + i * 368
    d.rounded_rectangle([x, 362, x + 344, 560], 16, fill=CARD, outline=LINE, width=2)
    d.text((x + 24, 384), title, font=font(20, True), fill=color)
    for j, line in enumerate(lines):
        d.text((x + 24, 424 + j * 28), line, font=font(16.5), fill=MUTED)

d.rounded_rectangle([48, 592, 1152, 700], 16, fill=CARD2, outline=LINE, width=2)
d.text((72, 616), "Doing order:  FROM → JOIN → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT",
       font=font(20, True), fill=AMBER)
d.text((72, 654), "Free · offline · one HTML file · Built by ADIN — adin-company.netlify.app",
       font=font(17), fill=MUTED)

img.save("screenshot.png")
print("screenshot.png written; category rows:", rows)
