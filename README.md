# ADIN SQL Dojo

**Learn SQL by doing — a real little SQL engine inside one HTML file, in simple words.**

Almost every app keeps its facts in tables, and SQL is how you ask those tables
questions. Most tutorials make you read; this dojo makes you *ask*. You type a
query, the engine in the page truly runs it on a sample shop database
(`products`, `customers`, `orders`), and 16 levels check your answer against the
true result. Any correct query passes — not one exact text.

![ADIN SQL Dojo preview](screenshot.png)

## How to use

Open `index.html` in any browser. No account, no internet, no install.

1. **The tables** — see the sample shop: 12 products, 9 customers, 16 orders.
2. **Playground** — ask anything. Four example queries included, plus an
   "Explain it in simple words" button that walks the doing-order step by step.
3. **16 levels** — white belt `SELECT`/`WHERE` up to a black-belt three-table
   `JOIN` with computed totals. Hints and one solution per level; progress is
   saved in your browser.
4. **Cheat sheet, learn cards, quiz** — the doing-order
   (FROM → JOIN → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT),
   NULL truth, and why gluing user text into SQL is how shops get robbed.

## What the engine really supports

Written from scratch (tokenizer → parser → executor), read-only by design:

- `SELECT` columns, `*`, `table.*`, `AS` aliases, `DISTINCT`
- `WHERE` with `AND/OR/NOT`, comparisons, `IN`, `BETWEEN`, `LIKE` (`%`, `_`),
  `IS NULL` — with real SQL three-valued NULL logic
- `JOIN` and `LEFT JOIN` (multiple, with table aliases), ambiguous-column errors
- `GROUP BY`, `HAVING`, aggregates `COUNT/SUM/AVG/MIN/MAX` incl.
  `COUNT(DISTINCT …)`
- `ORDER BY` (multi-key, `DESC`, alias, ordinal), `LIMIT`/`OFFSET`
- Maths `+ - * / %`, text glue `||`, `CASE WHEN`, `UPPER/LOWER/LENGTH/ABS/
  ROUND/COALESCE`
- Plain-words errors ("There is no column called 'colour'…"), and
  `INSERT/UPDATE/DELETE/DROP` refused — you cannot break the sample shop

## Tests — proven, not claimed

```
node tests/run-tests.js          # 152/152
node tests/smoke.js              # 27/27 DOM-stub first-paint + interactions
python3 tests/sqlite-crosscheck.py   # 14/14 queries match real SQLite
```

The cross-check is the strong one: the same sample data and the same 14 queries
(including LEFT JOIN + GROUP BY, three-table revenue, CASE, NULL logic) run in
real SQLite and in this engine, and the results must match row for row.
Hand-checked anchors: total revenue 6,770; `SUM(price)` 3,820; Fatima is the
one customer with no orders.

## Honest limits

- A teaching engine, not a full database: no subqueries, no `UNION`, no window
  functions, no writing. Unsupported things get a plain-words refusal, not a
  wrong answer.
- One fixed sample shop. The skill transfers; the data is for practice.
- Progress lives in your browser's local storage.

## License

MIT — see `LICENSE`.

Built by ADIN — https://adin-company.netlify.app
