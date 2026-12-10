import { DatabaseSync } from "node:sqlite";

const db = new DatabaseSync("/app/data/hiking-camel-prod.db");
db.prepare("DELETE FROM rate_limits").run();
console.log("Rate limits cleared");