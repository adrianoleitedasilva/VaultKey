const credentialService = require('../services/credentialService');

function validateCredentialBody(body) {
  const { title, username, password, url, notes } = body;
  if (!title || typeof title !== 'string' || title.trim().length === 0) {
    return 'title is required';
  }
  if (!username || typeof username !== 'string' || username.trim().length === 0) {
    return 'username is required';
  }
  if (!password || typeof password !== 'string' || password.length === 0) {
    return 'password is required';
  }
  if (title.length > 128 || username.length > 256 || password.length > 1024) {
    return 'Fields exceed maximum length';
  }
  if (url && typeof url === 'string' && url.length > 2048) {
    return 'url exceeds maximum length';
  }
  if (notes && typeof notes === 'string' && notes.length > 4096) {
    return 'notes exceed maximum length';
  }
  return null;
}

function list(req, res) {
  const credentials = credentialService.list(req.userId);
  return res.json(credentials);
}

function getOne(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid id' });
  }
  const credential = credentialService.getById(id, req.userId);
  if (!credential) return res.status(404).json({ error: 'Credential not found' });
  return res.json(credential);
}

function create(req, res) {
  const error = validateCredentialBody(req.body);
  if (error) return res.status(400).json({ error });

  const { title, url, username, password, notes } = req.body;
  const credential = credentialService.create(req.userId, {
    title: title.trim(), url, username: username.trim(), password, notes,
  });
  return res.status(201).json(credential);
}

function update(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid id' });
  }
  const error = validateCredentialBody(req.body);
  if (error) return res.status(400).json({ error });

  const { title, url, username, password, notes } = req.body;
  const credential = credentialService.update(id, req.userId, {
    title: title.trim(), url, username: username.trim(), password, notes,
  });
  if (!credential) return res.status(404).json({ error: 'Credential not found' });
  return res.json(credential);
}

function remove(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid id' });
  }
  const deleted = credentialService.remove(id, req.userId);
  if (!deleted) return res.status(404).json({ error: 'Credential not found' });
  return res.status(204).send();
}

function exportAll(req, res) {
  const data = credentialService.exportAll(req.userId);
  res.setHeader('Content-Disposition', 'attachment; filename="vaultkey-export.json"');
  return res.json(data);
}

function importAll(req, res) {
  const items = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Body must be a non-empty array of credentials' });
  }
  if (items.length > 1000) {
    return res.status(400).json({ error: 'Maximum 1000 items per import' });
  }
  const result = credentialService.importAll(req.userId, items);
  return res.status(201).json(result);
}

module.exports = { list, getOne, create, update, remove, exportAll, importAll };
