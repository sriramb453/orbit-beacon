
const fs = require('fs');
const path = require('path');
const pool = require('./db');

async function run() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename TEXT PRIMARY KEY,
        executed_at TIMESTAMPTZ DEFAULT now()
      )
    `);

    const dir = path.join(__dirname, '..', 'migrations');

    const files = fs.readdirSync(dir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const result = await pool.query(
        'SELECT filename FROM schema_migrations WHERE filename = $1',
        [file]
      );

      if (result.rowCount > 0) {
        console.log('Skipping:', file);
        continue;
      }

      console.log('Running:', file);

      const sql = fs.readFileSync(path.join(dir, file), 'utf8');

      const client = await pool.connect();

      try {
        await client.query('BEGIN');
        await client.query(sql);

        await client.query(
          'INSERT INTO schema_migrations (filename) VALUES ($1)',
          [file]
        );

        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    }

    console.log('All migrations completed.');
  } catch (error) {
    console.error('Migration failed:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

run();
