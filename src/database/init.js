import { createDatabase } from "./connection.js";
const db = createDatabase();
db.close();
console.log("Vista database initialized.");
