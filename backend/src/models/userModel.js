const { getDb } = require('./db');

function findByUsername(username) {
  return getDb().prepare('SELECT * FROM users WHERE username = ?').get(username);
}

function findById(id) {
  return getDb().prepare('SELECT id, username, created_at FROM users WHERE id = ?').get(id);
}

function create(username, masterPasswordHash) {
  const stmt = getDb().prepare(
    'INSERT INTO users (username, master_password_hash) VALUES (?, ?)'
  );
  const result = stmt.run(username, masterPasswordHash);
  return result.lastInsertRowid;
}

module.exports = { findByUsername, findById, create };
