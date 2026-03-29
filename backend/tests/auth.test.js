const { app, request } = require('./helpers');
const { closeDb } = require('../src/models/db');

afterAll(() => closeDb());

describe('POST /api/auth/register', () => {
  it('cria um usuário novo', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'alice', masterPassword: 'senha1234' });

    expect(res.status).toBe(201);
    expect(res.body.user.username).toBe('alice');
  });

  it('rejeita username duplicado', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ username: 'bob', masterPassword: 'senha1234' });

    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'bob', masterPassword: 'outrasenha' });

    expect(res.status).toBe(409);
    expect(res.body.error).toBeDefined();
  });

  it('rejeita username com menos de 3 caracteres', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'ab', masterPassword: 'senha1234' });

    expect(res.status).toBe(400);
  });

  it('rejeita senha mestra com menos de 8 caracteres', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'carol', masterPassword: '123' });

    expect(res.status).toBe(400);
  });

  it('rejeita body sem campos obrigatórios', async () => {
    const res = await request(app).post('/api/auth/register').send({});
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  beforeAll(async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ username: 'loginuser', masterPassword: 'senhaforte1' });
  });

  it('retorna token com credenciais válidas', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'loginuser', masterPassword: 'senhaforte1' });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(typeof res.body.token).toBe('string');
  });

  it('rejeita senha incorreta', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'loginuser', masterPassword: 'errada' });

    expect(res.status).toBe(401);
  });

  it('rejeita usuário inexistente', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'naoexiste', masterPassword: 'senha1234' });

    expect(res.status).toBe(401);
  });
});
