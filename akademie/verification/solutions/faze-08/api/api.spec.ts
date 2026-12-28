import { test, expect } from '@playwright/test';

test('klient založený přes API má správný e-mail', async ({ request }) => {
  await request.post('/api/test/reset');
  const login = await request.post('/api/auth/login', { data: { login: 'poradce', password: 'Barkleys123!' } });
  expect(login.ok()).toBeTruthy();
  const created = await request.post('/api/clients', {
    data: {
      firstName: 'Iva', lastName: 'Malá', rc: '925301/1240', email: 'iva.mala@example.cz',
      phone: '+420 777 555 666', street: 'Krátká 5', city: 'Praha', psc: '110 00',
    },
  });
  expect(created.status()).toBe(201);
  const { client } = await created.json();
  const detail = await request.get(`/api/clients/${client.id}`);
  expect((await detail.json()).client.email).toBe('iva.mala@example.cz');
});
