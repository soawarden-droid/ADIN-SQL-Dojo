"""Cross-checks the in-page SQL engine against real SQLite (Python stdlib).
Same sample data, same queries — results must match row for row.
Run: python3 tests/sqlite-crosscheck.py"""
import sqlite3, json, subprocess, sys, os, tempfile
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
TMP = tempfile.mkdtemp()
# dump tables + run queries through the JS engine
js = """
const fs=require('fs');
const html=fs.readFileSync('index.html','utf8');
const core=html.split('// CORE-START')[1].split('// CORE-END')[0];
const api=new Function(core+'return {TABLES,runQuery,CHALLENGES,EXAMPLES};')();
const queries=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const out={tables:api.TABLES, results:queries.map(q=>{try{return api.runQuery(q)}catch(e){return {error:e.message}}})};
fs.writeFileSync(process.argv[3], JSON.stringify(out));
"""
queries = [
 "SELECT * FROM products",
 "SELECT name, price FROM products WHERE category='Drink' ORDER BY price DESC",
 "SELECT category, COUNT(*) AS n, AVG(price) AS a, SUM(stock) AS s FROM products GROUP BY category ORDER BY category",
 "SELECT customers.name, COUNT(orders.id) AS n FROM customers LEFT JOIN orders ON orders.customer_id=customers.id GROUP BY customers.name ORDER BY n DESC, customers.name",
 "SELECT customers.name AS c, SUM(orders.qty*products.price) AS spent FROM orders JOIN customers ON orders.customer_id=customers.id JOIN products ON orders.product_id=products.id GROUP BY customers.name ORDER BY spent DESC",
 "SELECT name FROM customers WHERE name LIKE '%a%' ORDER BY name",
 "SELECT DISTINCT city FROM customers ORDER BY city",
 "SELECT name, CASE WHEN stock=0 THEN 'EMPTY' WHEN stock<15 THEN 'LOW' ELSE 'OK' END AS shelf FROM products ORDER BY id",
 "SELECT COUNT(DISTINCT category), SUM(price), MIN(price), MAX(price) FROM products",
 "SELECT name FROM products WHERE price BETWEEN 100 AND 250 AND category NOT IN ('Tech') ORDER BY price",
 "SELECT city, COUNT(*) AS n FROM customers GROUP BY city HAVING COUNT(*)>1 ORDER BY city",
 "SELECT UPPER(name), LENGTH(name) FROM customers WHERE id IN (1,3,9) ORDER BY id",
 "SELECT 10/0, NULL=NULL, 1 IN (2,NULL), NOT NULL FROM products LIMIT 1",
 "SELECT name FROM products ORDER BY price DESC LIMIT 3 OFFSET 2",
]
json.dump(queries, open(TMP+'/queries.json','w'))
open(TMP+'/run.js','w').write(js)
subprocess.run(['node',TMP+'/run.js',TMP+'/queries.json',TMP+'/js-out.json'],check=True)
data=json.load(open(TMP+'/js-out.json'))
con=sqlite3.connect(':memory:')
for name,t in data['tables'].items():
    cols=','.join(t['columns'])
    con.execute(f"CREATE TABLE {name} ({cols})")
    con.executemany(f"INSERT INTO {name} VALUES ({','.join('?'*len(t['columns']))})", t['rows'])
def norm(v):
    if isinstance(v,float) and v==int(v): return int(v)
    return v
fails=0
for q,jsres in zip(queries,data['results']):
    cur=con.execute(q)
    sqlrows=[[norm(v) for v in r] for r in cur.fetchall()]
    jsrows=[[norm(v) for v in r] for r in jsres['rows']]
    # booleans: sqlite returns 1/0/null for comparisons; js true/false/null
    jsrows=[[ (1 if v is True else 0 if v is False else v) for v in r] for r in jsrows]
    ok = sqlrows==jsrows
    print(('OK  ' if ok else 'DIFF'), q[:70])
    if not ok:
        fails+=1; print('  sqlite:',sqlrows); print('  js    :',jsrows)
print(f"{len(queries)-fails}/{len(queries)} match real SQLite")
sys.exit(1 if fails else 0)
