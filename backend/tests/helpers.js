// Garante que o .env é carregado antes de qualquer require do app
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

// Usa um banco de dados em memória para os testes
process.env.DB_PATH = ':memory:';

const request = require('supertest');
const app = require('../src/app');

async function registerAndLogin(username = 'testuser', password = 'senha1234') {
  await request(app).post('/api/auth/register').send({ username, masterPassword: password });
  const res = await request(app).post('/api/auth/login').send({ username, masterPassword: password });
  return res.body.token;
}

module.exports = { app, request, registerAndLogin };
