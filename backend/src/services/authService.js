const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const userModel = require('../models/userModel');

const SALT_ROUNDS = 12;

async function register(username, masterPassword) {
  const existing = userModel.findByUsername(username);
  if (existing) {
    throw new Error('Username already taken');
  }
  const hash = await bcrypt.hash(masterPassword, SALT_ROUNDS);
  const id = userModel.create(username, hash);
  return { id, username };
}

async function login(username, masterPassword) {
  const user = userModel.findByUsername(username);
  if (!user) {
    throw new Error('Invalid credentials');
  }
  const valid = await bcrypt.compare(masterPassword, user.master_password_hash);
  if (!valid) {
    throw new Error('Invalid credentials');
  }
  const token = jwt.sign(
    { sub: user.id, username: user.username },
    process.env.JWT_SECRET || 'insecure-secret',
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
  return { token, username: user.username };
}

module.exports = { register, login };
