const { getDb } = require('./db');

function findAllByUser(userId) {
  return getDb()
    .prepare('SELECT * FROM credentials WHERE user_id = ? ORDER BY title ASC')
    .all(userId);
}

function findById(id, userId) {
  return getDb()
    .prepare('SELECT * FROM credentials WHERE id = ? AND user_id = ?')
    .get(id, userId);
}

function create({ userId, title, url, username, encryptedPassword, iv, notes }) {
  const stmt = getDb().prepare(`
    INSERT INTO credentials (user_id, title, url, username, encrypted_password, iv, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(userId, title, url || null, username, encryptedPassword, iv, notes || null);
  return result.lastInsertRowid;
}

function update(id, userId, { title, url, username, encryptedPassword, iv, notes }) {
  const stmt = getDb().prepare(`
    UPDATE credentials
    SET title = ?, url = ?, username = ?, encrypted_password = ?, iv = ?, notes = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND user_id = ?
  `);
  const result = stmt.run(title, url || null, username, encryptedPassword, iv, notes || null, id, userId);
  return result.changes > 0;
}

function remove(id, userId) {
  const result = getDb()
    .prepare('DELETE FROM credentials WHERE id = ? AND user_id = ?')
    .run(id, userId);
  return result.changes > 0;
}

module.exports = { findAllByUser, findById, create, update, remove };
