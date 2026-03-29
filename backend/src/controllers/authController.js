const authService = require('../services/authService');

async function register(req, res) {
  const { username, masterPassword } = req.body;

  if (!username || typeof username !== 'string' || username.trim().length < 3) {
    return res.status(400).json({ error: 'username must be at least 3 characters' });
  }
  if (!masterPassword || typeof masterPassword !== 'string' || masterPassword.length < 8) {
    return res.status(400).json({ error: 'masterPassword must be at least 8 characters' });
  }
  if (username.trim().length > 64 || masterPassword.length > 128) {
    return res.status(400).json({ error: 'Fields exceed maximum length' });
  }

  try {
    const user = await authService.register(username.trim(), masterPassword);
    return res.status(201).json({ message: 'User created', user });
  } catch (err) {
    return res.status(409).json({ error: err.message });
  }
}

async function login(req, res) {
  const { username, masterPassword } = req.body;

  if (!username || !masterPassword) {
    return res.status(400).json({ error: 'username and masterPassword are required' });
  }

  try {
    const { token, username: name } = await authService.login(username.trim(), masterPassword);
    return res.json({ token, username: name });
  } catch (err) {
    return res.status(401).json({ error: err.message });
  }
}

module.exports = { register, login };
