const express = require('express');
const { Pool } = require('pg');

const app = express();
app.use(express.json());

const pool = new Pool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

// Wait for Postgres to be ready, then create the table
async function setup() {
  for (let i = 1; i <= 15; i++) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS expenses (
          id SERIAL PRIMARY KEY,
          description TEXT NOT NULL,
          amount NUMERIC(10,2) NOT NULL,
          category TEXT NOT NULL,
          spent_on DATE NOT NULL
        )`);
      console.log('Database ready');
      return;
    } catch (err) {
      console.log(`Waiting for database (${i}/15)...`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error('Could not connect to database');
}

app.get('/api/expenses', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, description, amount, category, to_char(spent_on, 'YYYY-MM-DD') AS spent_on
     FROM expenses ORDER BY spent_on DESC, id DESC`
  );
  res.json(rows);
});

app.post('/api/expenses', async (req, res) => {
  const { description, amount, category, spent_on } = req.body;
  if (!description || !(Number(amount) > 0) || !spent_on) {
    return res.status(400).json({ error: 'Missing or invalid fields' });
  }
  await pool.query(
    'INSERT INTO expenses (description, amount, category, spent_on) VALUES ($1, $2, $3, $4)',
    [description, amount, category || 'Other', spent_on]
  );
  res.status(201).json({ ok: true });
});

app.delete('/api/expenses/:id', async (req, res) => {
  await pool.query('DELETE FROM expenses WHERE id = $1', [req.params.id]);
  res.status(204).end();
});

setup()
  .then(() => app.listen(3000, () => console.log('API running on port 3000')))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });