import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import pkg from "pg";
const { Pool } = pkg;

const app = express();
app.use(express.json());
app.use(cors());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// --- INITIAL SETUP TABLES ---
async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users(
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE,
      password TEXT
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS transactions(
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id),
      date TEXT,
      type TEXT,
      account TEXT,
      amount NUMERIC,
      description TEXT
    );
  `);
}
init();

// --- REGISTER ---
app.post("/register", async (req, res) => {
  try {
    const { username, password } = req.body;
    const hashed = bcrypt.hashSync(password, 10);

    await pool.query(
      "INSERT INTO users(username, password) VALUES($1, $2)",
      [username, hashed]
    );

    res.json({ status: "ok" });
  } catch (e) {
    res.json({ status: "error", message: e.message });
  }
});

// --- LOGIN ---
app.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    const result = await pool.query(
      "SELECT * FROM users WHERE username=$1",
      [username]
    );

    if (result.rowCount === 0)
      return res.json({ status: "error", message: "User not found" });

    const user = result.rows[0];

    if (!bcrypt.compareSync(password, user.password))
      return res.json({ status: "error", message: "Wrong password" });

    res.json({ status: "ok", userId: user.id });
  } catch (e) {
    res.json({ status: "error", message: e.message });
  }
});

// --- SAVE TRANSACTION ---
app.post("/add-transaction", async (req, res) => {
  try {
    const { userId, date, type, account, amount, description } = req.body;

    await pool.query(
      `INSERT INTO transactions(user_id, date, type, account, amount, description)
       VALUES($1,$2,$3,$4,$5,$6)`,
      [userId, date, type, account, amount, description]
    );

    res.json({ status: "ok" });
  } catch (e) {
    res.json({ status: "error", message: e.message });
  }
});

// --- GET ALL TRANSACTIONS ---
app.get("/transactions/:userId", async (req, res) => {
  const userId = req.params.userId;

  const result = await pool.query(
    "SELECT * FROM transactions WHERE user_id=$1 ORDER BY id DESC",
    [userId]
  );

  res.json(result.rows);
});

app.listen(10000, () =>
  console.log("Server running on port 10000")
);
