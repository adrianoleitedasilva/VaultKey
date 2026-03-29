const credentialModel = require('../models/credentialModel');
const { encrypt, decrypt } = require('./cryptoService');

function list(userId) {
  const rows = credentialModel.findAllByUser(userId);
  return rows.map(({ encrypted_password, iv, ...rest }) => ({
    ...rest,
    password: decrypt(encrypted_password, iv),
  }));
}

function getById(id, userId) {
  const row = credentialModel.findById(id, userId);
  if (!row) return null;
  const { encrypted_password, iv, ...rest } = row;
  return { ...rest, password: decrypt(encrypted_password, iv) };
}

function create(userId, { title, url, username, password, notes }) {
  const { encryptedPassword, iv } = encrypt(password);
  const id = credentialModel.create({ userId, title, url, username, encryptedPassword, iv, notes });
  return getById(id, userId);
}

function update(id, userId, { title, url, username, password, notes }) {
  const { encryptedPassword, iv } = encrypt(password);
  const updated = credentialModel.update(id, userId, { title, url, username, encryptedPassword, iv, notes });
  if (!updated) return null;
  return getById(id, userId);
}

function remove(id, userId) {
  return credentialModel.remove(id, userId);
}

function exportAll(userId) {
  return list(userId).map(({ id, user_id, created_at, updated_at, ...rest }) => rest);
}

function importAll(userId, items) {
  const results = { created: 0, skipped: 0, errors: [] };
  for (const item of items) {
    const { title, url, username, password, notes } = item;
    if (!title || !username || !password) {
      results.skipped++;
      continue;
    }
    try {
      create(userId, { title, url, username, password, notes });
      results.created++;
    } catch (err) {
      results.errors.push(`${title}: ${err.message}`);
    }
  }
  return results;
}

module.exports = { list, getById, create, update, remove, exportAll, importAll };
