// Extracts the pure logic core from index.html and tests it.
// Run: node tests/run-tests.js
const fs = require("fs");
const path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const core = html.split("// CORE-START")[1].split("// CORE-END")[0];
const api = new Function(core + `
return {TABLES,CHALLENGES,EXAMPLES,LEARN,QUIZ,tokenize,parseQuery,runQuery,
explainQuery,checkChallenge,beltFor,compareValues,likeMatch,exprToString};`)();
const { runQuery, checkChallenge, CHALLENGES, EXAMPLES, QUIZ } = api;

let pass = 0, fail = 0;
function eq(actual, expected, name) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; } else { fail++; console.log("FAIL:", name, "\n  got:", a, "\n  want:", e); }
}
function ok(cond, name) { eq(!!cond, true, name); }
function approx(actual, expected, tol, name) {
  if (Math.abs(actual - expected) <= tol) { pass++; }
  else { fail++; console.log("FAIL:", name, "\n  got:", actual, "\n  want:", expected, "±", tol); }
}
function throwsWith(sql, frag, name) {
  try { runQuery(sql); fail++; console.log("FAIL:", name, "— no error thrown"); }
  catch (e) {
    if (e.message.includes(frag)) pass++;
    else { fail++; console.log("FAIL:", name, "\n  error:", e.message, "\n  want fragment:", frag); }
  }
}
const one = sql => runQuery(sql).rows[0][0];
const col = sql => runQuery(sql).rows.map(r => r[0]);

// --- basics ---
eq(runQuery("SELECT * FROM products").rowCount, 12, "12 products");
eq(runQuery("SELECT * FROM customers").rowCount, 9, "9 customers");
eq(runQuery("SELECT * FROM orders").rowCount, 16, "16 orders");
eq(runQuery("select NAME, Price from PRODUCTS where CATEGORY = 'Drink'").rows,
   [["Tea", 250], ["Coffee", 600], ["Juice", 150]], "case-insensitive keywords/columns, 3 drinks");
eq(col("SELECT name FROM products WHERE price < 100"), ["Pen", "Sugar 1kg", "Soap"], "price<100");
eq(col("SELECT name FROM products WHERE stock = 0"), ["Shampoo", "Juice"], "out of stock");
eq(col("SELECT name FROM customers WHERE city = 'Kabul'"),
   ["Sara", "Maryam", "Laila", "Bilal"], "Kabul customers");
eq(col("SELECT name FROM products WHERE category = 'Food' AND price > 200"),
   ["Rice 5kg", "Honey"], "AND");
eq(col("SELECT name FROM products WHERE category = 'Tech' OR price > 700"),
   ["Phone Charger", "USB Cable", "Honey"], "OR");
eq(col("SELECT name FROM products WHERE NOT category = 'Food' AND price >= 600"),
   ["Coffee", "Phone Charger"], "NOT binds tighter than AND");
eq(col("SELECT name FROM products WHERE category IN ('Tech', 'Home') AND stock > 0"),
   ["Soap", "Phone Charger", "USB Cable"], "IN");
eq(col("SELECT name FROM products WHERE price BETWEEN 100 AND 250"),
   ["Notebook", "Tea", "USB Cable", "Juice"], "BETWEEN inclusive both ends");
eq(col("SELECT name FROM customers WHERE name LIKE 'M%'"), ["Maryam"], "LIKE prefix");
eq(col("SELECT name FROM customers WHERE name LIKE '%a%'"),
   ["Sara", "Ahmad", "Maryam", "Omar", "Laila", "Bilal", "Fatima"], "LIKE contains, case-insensitive");
eq(col("SELECT name FROM products WHERE name LIKE '___'"), ["Pen", "Tea"], "LIKE underscore = one char");
eq(col("SELECT name FROM products WHERE category NOT IN ('Food','Drink','Tech','Home')"),
   ["Notebook", "Pen"], "NOT IN");
eq(one("SELECT COUNT(*) FROM products WHERE price > 10000"), 0, "empty result count 0");

// --- maths & expressions ---
eq(one("SELECT 2 + 3 * 4 FROM products LIMIT 1"), 14, "precedence * before +");
eq(one("SELECT (2 + 3) * 4 FROM products LIMIT 1"), 20, "parentheses");
eq(one("SELECT 10 / 4 FROM products LIMIT 1"), 2.5, "division");
eq(one("SELECT 10 / 0 FROM products LIMIT 1"), null, "divide by zero is NULL (SQLite rule)");
eq(one("SELECT 10 % 3 FROM products LIMIT 1"), 1, "modulo");
eq(one("SELECT -price FROM products WHERE id = 2"), -30, "unary minus");
eq(one("SELECT name || ' (' || category || ')' FROM products WHERE id = 3"),
   "Tea (Drink)", "|| concatenation");
eq(one("SELECT UPPER(name) FROM products WHERE id = 3"), "TEA", "UPPER");
eq(one("SELECT LENGTH(name) FROM customers WHERE id = 3"), 6, "LENGTH Maryam");
eq(one("SELECT ROUND(AVG(price), 2) FROM products"), 318.33, "ROUND(AVG) 3820/12");
eq(one("SELECT ABS(0 - 5) FROM products LIMIT 1"), 5, "ABS");
eq(col("SELECT CASE WHEN stock = 0 THEN 'EMPTY' WHEN stock < 15 THEN 'LOW' ELSE 'OK' END FROM products WHERE id IN (8, 4, 2) ORDER BY id"),
   ["OK", "LOW", "EMPTY"], "CASE WHEN ids 2,4,8");
eq(one("SELECT COALESCE(NULL, 'fallback') FROM products LIMIT 1"), "fallback", "COALESCE");

// --- aggregates (hand-checked totals) ---
eq(one("SELECT COUNT(*) FROM products"), 12, "COUNT products");
eq(one("SELECT SUM(price) FROM products"), 3820, "SUM price hand total");
eq(one("SELECT SUM(stock) FROM products"), 485, "SUM stock hand total");
approx(one("SELECT AVG(price) FROM products"), 3820 / 12, 1e-9, "AVG price");
eq(one("SELECT MIN(price) FROM products"), 30, "MIN price Pen");
eq(one("SELECT MAX(price) FROM products"), 800, "MAX price Honey");
eq(one("SELECT SUM(qty) FROM orders"), 36, "SUM qty hand total");
eq(one("SELECT COUNT(DISTINCT city) FROM customers"), 5, "5 distinct cities");
eq(one("SELECT COUNT(DISTINCT category) FROM products"), 5, "5 distinct categories");

// --- GROUP BY / HAVING ---
eq(runQuery("SELECT category, COUNT(*) AS n FROM products GROUP BY category ORDER BY category").rows,
   [["Drink", 3], ["Food", 3], ["Home", 2], ["Stationery", 2], ["Tech", 2]],
   "products per category");
eq(runQuery("SELECT city, COUNT(*) AS n FROM customers GROUP BY city ORDER BY n DESC, city").rows,
   [["Kabul", 4], ["Herat", 2], ["Jalalabad", 1], ["Kandahar", 1], ["Mazar", 1]],
   "customers per city, multi-key sort");
const expensive = runQuery(
  "SELECT category, AVG(price) AS a FROM products GROUP BY category HAVING AVG(price) > 300 ORDER BY category");
eq(expensive.rows.map(r => r[0]), ["Drink", "Food", "Tech"], "HAVING avg>300 categories");
approx(expensive.rows[0][1], 1000 / 3, 1e-9, "Drink avg 333.33");
approx(expensive.rows[1][1], 1340 / 3, 1e-9, "Food avg 446.67");
eq(one("SELECT SUM(price) FROM products WHERE category = 'Nope'"), null,
   "SUM of no rows is NULL, not 0");
eq(runQuery("SELECT category FROM products GROUP BY category").rowCount, 5, "group by alone");

// --- DISTINCT / ORDER BY / LIMIT ---
eq(col("SELECT DISTINCT city FROM customers ORDER BY city"),
   ["Herat", "Jalalabad", "Kabul", "Kandahar", "Mazar"], "distinct cities sorted");
eq(runQuery("SELECT name, price FROM products ORDER BY price DESC LIMIT 3").rows,
   [["Honey", 800], ["Phone Charger", 700], ["Coffee", 600]], "top 3 expensive");
eq(col("SELECT name FROM products ORDER BY price ASC LIMIT 2 OFFSET 1"),
   ["Soap", "Sugar 1kg"], "LIMIT with OFFSET skips Pen");
eq(col("SELECT name FROM products ORDER BY 1 LIMIT 2"), ["Coffee", "Honey"], "ORDER BY ordinal");
eq(col("SELECT price AS p FROM products ORDER BY p DESC LIMIT 1"), [800], "ORDER BY alias");
eq(col("SELECT name FROM customers ORDER BY joined LIMIT 1"), ["Bilal"], "dates sort as text ISO");

// --- JOINs ---
eq(one("SELECT COUNT(*) FROM orders JOIN customers ON orders.customer_id = customers.id"),
   16, "every order joins a customer");
eq(one(`SELECT SUM(orders.qty * products.price) FROM orders
        JOIN products ON orders.product_id = products.id`),
   6770, "total revenue hand-checked 6770");
eq(runQuery(`SELECT customers.name AS customer, products.name AS product,
             orders.qty * products.price AS total
             FROM orders
             JOIN customers ON orders.customer_id = customers.id
             JOIN products ON orders.product_id = products.id
             WHERE orders.qty * products.price > 500 ORDER BY total DESC`).rows,
   [["Maryam", "Rice 5kg", 900], ["Bilal", "Honey", 800],
    ["Ahmad", "Phone Charger", 700], ["Omar", "Coffee", 600]],
   "big orders three-table join");
const left = runQuery(`SELECT customers.name, COUNT(orders.id) AS n
  FROM customers LEFT JOIN orders ON orders.customer_id = customers.id
  GROUP BY customers.name ORDER BY n DESC, customers.name`);
eq(left.rows[0], ["Maryam", 3], "Maryam 3 orders (tie Sara, name order)");
eq(left.rows[left.rows.length - 1], ["Fatima", 0], "LEFT JOIN: Fatima kept with 0");
eq(one(`SELECT COUNT(*) FROM customers LEFT JOIN orders
        ON orders.customer_id = customers.id WHERE orders.id IS NULL`),
   1, "exactly one customer never ordered");
eq(one(`SELECT COUNT(*) FROM customers JOIN orders
        ON orders.customer_id = customers.id WHERE orders.id IS NULL`),
   0, "inner JOIN drops her");
eq(col("SELECT c.name FROM customers c WHERE c.city = 'Herat' ORDER BY c.name"),
   ["Ahmad", "Noor"], "table alias");
eq(runQuery("SELECT orders.* FROM orders WHERE id = 1").columns,
   ["id", "customer_id", "product_id", "qty", "ordered_on"], "table.* expansion");
eq(one(`SELECT SUM(o.qty) FROM orders o JOIN customers c ON o.customer_id = c.id
        WHERE c.city = 'Kabul'`), 18, "Kabul qty Sara4+Maryam7+Laila6+Bilal1=18");

// --- NULL three-valued logic ---
eq(one("SELECT NULL = NULL FROM products LIMIT 1"), null, "NULL = NULL is unknown");
eq(one("SELECT NULL IS NULL FROM products LIMIT 1"), true, "IS NULL");
eq(one("SELECT 1 = 1 AND NULL FROM products LIMIT 1"), null, "true AND unknown = unknown");
eq(one("SELECT 1 = 2 AND NULL FROM products LIMIT 1"), false, "false AND unknown = false");
eq(one("SELECT 1 = 1 OR NULL FROM products LIMIT 1"), true, "true OR unknown = true");
eq(one("SELECT NOT NULL FROM products LIMIT 1"), null, "NOT unknown = unknown");
eq(one("SELECT 1 IN (2, NULL) FROM products LIMIT 1"), null, "IN with NULL, no match = unknown");
eq(one("SELECT 1 IN (1, NULL) FROM products LIMIT 1"), true, "IN match wins over NULL");

// --- errors are plain words ---
throwsWith("DELETE FROM products", "read-only", "DELETE refused");
throwsWith("DROP TABLE products", "read-only", "DROP refused");
throwsWith("UPDATE products SET price = 1", "read-only", "UPDATE refused");
throwsWith("SELECT * FROM spaceships", "no table called 'spaceships'", "unknown table");
throwsWith("SELECT colour FROM products", "no column called 'colour'", "unknown column");
throwsWith("SELECT id FROM orders JOIN customers ON orders.customer_id = customers.id",
  "more than one table", "ambiguous id");
throwsWith("SELECT name FROM products WHERE COUNT(*) > 2", "not WHERE", "aggregate in WHERE");
throwsWith("SELECT name products", "expected FROM", "missing FROM");
throwsWith("SELECT name FROM products WHERE city = 'Kabul", "closing quote", "unclosed string");
throwsWith("SELECT name FROM products LIMIT -1", "LIMIT", "negative limit");
throwsWith("SELECT MEDIAN(price) FROM products", "do not know the function", "unknown function");
throwsWith("", "start with SELECT", "empty query");
throwsWith("SELECT * FROM products banana split", "got lost", "trailing junk");
throwsWith("SELECT SUM(*) FROM products", "Only COUNT(*)", "SUM(*) refused");

// --- explainer ---
const steps = api.explainQuery(
  "SELECT category, COUNT(*) AS n FROM products WHERE price > 50 GROUP BY category HAVING COUNT(*) > 1 ORDER BY n DESC LIMIT 2");
eq(steps.map(s => s.title.split(" —")[0]),
   ["Start with the table", "WHERE", "GROUP BY", "HAVING", "SELECT", "ORDER BY", "LIMIT"],
   "explainer doing-order");
ok(api.explainQuery("SELECT * FROM customers LEFT JOIN orders ON orders.customer_id = customers.id")
  .some(s => s.body.includes("NULL")), "LEFT JOIN explained with NULL");

// --- challenges: every solution passes its own check; wrong answers fail ---
eq(CHALLENGES.length, 16, "16 levels");
CHALLENGES.forEach((ch, i) => {
  const v = checkChallenge(i, ch.solution);
  ok(v.pass, "level " + (i + 1) + " solution passes: " + v.message);
  ok(runQuery(ch.solution).rowCount > 0, "level " + (i + 1) + " answer non-empty");
});
ok(!checkChallenge(2, "SELECT name, price FROM products WHERE category = 'Food'").pass,
   "wrong category fails level 3");
ok(!checkChallenge(9, "SELECT name, price FROM products ORDER BY price ASC LIMIT 3").pass,
   "wrong order fails top-3 level");
ok(!checkChallenge(14, "SELECT name, qty FROM orders").pass,
   "no JOIN fails join level (mustUse)");
ok(!checkChallenge(10, "SELECT 12 AS total FROM products LIMIT 1").pass,
   "hardcoded count fails (mustUse COUNT)");
ok(checkChallenge(2, "SELECT name, price FROM products WHERE category IN ('Drink')").pass,
   "different correct query also passes");
ok(!checkChallenge(0, "SELECT name FROM products").pass, "missing columns fails level 1");
ok(checkChallenge(0, "SELECT id, name, category, price, stock FROM products").pass,
   "explicit column list equals star");

// --- examples all run ---
EXAMPLES.forEach(e => {
  const r = runQuery(e.sql);
  ok(r.rowCount > 0, "example runs: " + e.label);
});
const rev = runQuery(EXAMPLES[2].sql);
eq(rev.rows.reduce((a, r) => a + r[1], 0), 6770, "revenue per customer sums to total");
eq(runQuery(EXAMPLES[3].sql).rows.filter(r => r[2] === "EMPTY").length, 2, "2 empty shelves");

// --- quiz & belts sanity ---
eq(QUIZ.length, 8, "8 quiz questions");
QUIZ.forEach((q, i) => {
  ok(q.answer >= 0 && q.answer < q.opts.length, "quiz " + (i + 1) + " answer in range");
  ok(q.why.length > 20, "quiz " + (i + 1) + " has explanation");
});
eq(api.beltFor(0), "White belt road", "belt 0");
ok(api.beltFor(16).includes("Black"), "belt 16 black");

// --- data integrity: every order points at real rows ---
const custIds = new Set(api.TABLES.customers.rows.map(r => r[0]));
const prodIds = new Set(api.TABLES.products.rows.map(r => r[0]));
ok(api.TABLES.orders.rows.every(r => custIds.has(r[1]) && prodIds.has(r[2])),
   "all orders reference real customer/product");

console.log(pass + "/" + (pass + fail) + " tests passed");
if (fail) process.exit(1);
