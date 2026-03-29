const { app, request, registerAndLogin } = require('./helpers');
const { closeDb } = require('../src/models/db');

let token;

beforeAll(async () => {
  token = await registerAndLogin('creduser', 'senhaforte2');
});

afterAll(() => closeDb());

const sample = {
  title: 'GitHub',
  url: 'https://github.com',
  username: 'creduser',
  password: 'supersecret',
  notes: 'Conta pessoal',
};

describe('GET /api/credentials (sem token)', () => {
  it('retorna 401', async () => {
    const res = await request(app).get('/api/credentials');
    expect(res.status).toBe(401);
  });
});

describe('CRUD de credenciais', () => {
  let credId;

  it('cria uma credencial', async () => {
    const res = await request(app)
      .post('/api/credentials')
      .set('Authorization', `Bearer ${token}`)
      .send(sample);

    expect(res.status).toBe(201);
    expect(res.body.title).toBe('GitHub');
    expect(res.body.password).toBe('supersecret');
    credId = res.body.id;
  });

  it('lista as credenciais', async () => {
    const res = await request(app)
      .get('/api/credentials')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.some((c) => c.id === credId)).toBe(true);
  });

  it('obtém uma credencial por id', async () => {
    const res = await request(app)
      .get(`/api/credentials/${credId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(credId);
  });

  it('atualiza uma credencial', async () => {
    const res = await request(app)
      .put(`/api/credentials/${credId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ ...sample, title: 'GitHub Atualizado', password: 'novaSenha99' });

    expect(res.status).toBe(200);
    expect(res.body.title).toBe('GitHub Atualizado');
    expect(res.body.password).toBe('novaSenha99');
  });

  it('remove uma credencial', async () => {
    const res = await request(app)
      .delete(`/api/credentials/${credId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(204);
  });

  it('retorna 404 após remoção', async () => {
    const res = await request(app)
      .get(`/api/credentials/${credId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });
});

describe('Validações', () => {
  it('rejeita credencial sem título', async () => {
    const res = await request(app)
      .post('/api/credentials')
      .set('Authorization', `Bearer ${token}`)
      .send({ username: 'u', password: 'p' });

    expect(res.status).toBe(400);
  });

  it('rejeita id inválido', async () => {
    const res = await request(app)
      .get('/api/credentials/abc')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
  });

  it('não permite acessar credencial de outro usuário', async () => {
    const otherToken = await registerAndLogin('outro_user', 'outrasenha9');
    const createRes = await request(app)
      .post('/api/credentials')
      .set('Authorization', `Bearer ${otherToken}`)
      .send(sample);
    const otherId = createRes.body.id;

    const res = await request(app)
      .get(`/api/credentials/${otherId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });
});

describe('Export / Import', () => {
  it('exporta as credenciais do usuário', async () => {
    await request(app)
      .post('/api/credentials')
      .set('Authorization', `Bearer ${token}`)
      .send(sample);

    const res = await request(app)
      .get('/api/credentials/export')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body[0].password).toBeDefined();
    expect(res.body[0].encrypted_password).toBeUndefined();
  });

  it('importa credenciais de um array', async () => {
    const importToken = await registerAndLogin('importuser', 'senhaforte3');
    const items = [
      { title: 'Gmail', username: 'user@gmail.com', password: 'pass1' },
      { title: 'Twitter', username: 'twitteruser', password: 'pass2', url: 'https://twitter.com' },
    ];
    const res = await request(app)
      .post('/api/credentials/import')
      .set('Authorization', `Bearer ${importToken}`)
      .send(items);

    expect(res.status).toBe(201);
    expect(res.body.created).toBe(2);
    expect(res.body.skipped).toBe(0);
  });

  it('ignora itens inválidos na importação', async () => {
    const importToken2 = await registerAndLogin('importuser2', 'senhaforte4');
    const items = [
      { title: 'Válido', username: 'u', password: 'p' },
      { title: 'SemSenha', username: 'u' },   // ignorado
      { username: 'u', password: 'p' },        // ignorado (sem título)
    ];
    const res = await request(app)
      .post('/api/credentials/import')
      .set('Authorization', `Bearer ${importToken2}`)
      .send(items);

    expect(res.status).toBe(201);
    expect(res.body.created).toBe(1);
    expect(res.body.skipped).toBe(2);
  });
});
