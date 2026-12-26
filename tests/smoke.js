// Smoke test: runs the page's whole script against a minimal DOM stub.
// Catches syntax errors and crashes in first paint. It does NOT replace
// opening the page in a real browser (clicks need a real browser).
// Run: node tests/smoke.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const script = html.split("<script>")[1].split("</" + "script>")[0];

const defaults = {
  "play-sql": "SELECT category, COUNT(*) AS products, AVG(price) AS avg_price\nFROM products\nGROUP BY category\nORDER BY avg_price DESC",
  "level-sql": ""
};
function makeEl(id) {
  return {
    id, value: defaults[id] !== undefined ? defaults[id] : "",
    textContent: "", innerHTML: "", className: "", style: {}, dataset: {},
    classList: { add() {}, remove() {} },
    addEventListener() {},
    getAttribute() { return "0"; }
  };
}
const els = {};
const sandbox = { console, setTimeout };
sandbox.document = {
  getElementById: id => (els[id] = els[id] || makeEl(id)),
  querySelectorAll: () => []
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(script, sandbox);

let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; } else { fail++; console.log("FAIL:", name); }
}
function has(id, text, name) {
  ok(els[id] && els[id].innerHTML.includes(text),
    name + " (looking for '" + text + "' in #" + id + ")");
}
// First paint
has("schema-grid", "products", "schema shows products");
has("schema-grid", "Fatima", "schema preview shows rows");
has("schema-grid", "12 rows in total", "schema row count");
has("example-btns", "LEFT JOIN", "example buttons rendered");
has("play-out", "avg_price", "playground auto-ran default query");
has("play-out", "Food", "default result has Food category");
has("play-out", "446.667", "Food avg price 446.667 in first paint");
has("belt-line", "Solved", "belt line rendered");
has("level-btns", "16. Big orders", "16 level buttons");
has("level-task", "Level 1", "level 1 task shown");
has("cheat-box", "GROUP BY", "cheat sheet rendered");
has("learn-grid", "SQL injection", "learn cards rendered");
has("quiz-box", "quizPick", "quiz rendered with handlers");

// Interactive paths the stub can reach
sandbox.loadExample(1); // LEFT JOIN example
has("play-out", "Fatima", "LEFT JOIN example shows Fatima");
has("play-out", "orders_made", "LEFT JOIN example column");
sandbox.document.getElementById("play-sql").value = "DELETE FROM products";
sandbox.runPlayground();
has("play-out", "read-only", "DELETE refused in UI");
sandbox.document.getElementById("play-sql").value = "SELECT name FROM customers WHERE city = 'Kabul'";
sandbox.explainPlayground();
has("play-out", "step by step", "explainer renders");
has("play-out", "WHERE", "explainer names WHERE step");

sandbox.pickLevel(2);
has("level-task", "Drink", "level 3 task");
sandbox.document.getElementById("level-sql").value = "SELECT name, price FROM products WHERE category = 'Drink'";
sandbox.checkLevel();
has("level-out", "✓", "correct level answer marked");
has("belt-line", "1 / 16", "progress counted");
sandbox.document.getElementById("level-sql").value = "SELECT name, price FROM products WHERE category = 'Food'";
sandbox.checkLevel();
has("level-out", "Not yet", "wrong answer rejected in UI");
sandbox.showHint();
has("level-out", "Hint", "hint shows");
sandbox.showSolution();
ok(sandbox.document.getElementById("level-sql").value.includes("Drink"), "solution fills editor");

sandbox.quizPick(0, 1); // correct
ok(els["why0"].textContent.startsWith("✓"), "quiz correct pick marked");
sandbox.quizPick(1, 0); // wrong
ok(els["why1"].textContent.startsWith("✗"), "quiz wrong pick marked");
ok(els["quiz-score"].textContent.includes("Answered 2 / 8"), "quiz score updates");

console.log(pass + "/" + (pass + fail) + " smoke checks passed");
if (fail) process.exit(1);
