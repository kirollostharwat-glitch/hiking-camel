const { DatabaseSync } = require("node:sqlite");
const db = new DatabaseSync("./data/hiking-camel.db");
console.log(db.prepare("PRAGMA table_info(products)").all());
console.log(db.prepare("SELECT slug, stock, price_cents, active FROM products").all());
console.log(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all());
