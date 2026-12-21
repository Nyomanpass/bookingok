import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';

// Tidak memakai database aplikasi: seluruh kasus harus berhenti sebelum query.
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/test';
const { masterRouter, skemaMaster } = await import('../src/routes/master.js');
const { pool } = await import('../src/db/index.js');
let server;
let base;
before(async () => {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const role = req.headers['x-test-role'];
    if (role) req.user = { role };
    next();
  });
  app.use('/api/master', masterRouter);
  app.use((err, _req, res, _next) => res.status(err.status || 500).json({ error: err.publicMessage || err.message }));
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/master`;
});
after(async () => {
  await new Promise(resolve => server.close(resolve));
  await pool.end();
});

for (const jenis of ['units', 'specialties', 'payers', 'operating-rooms']) {
  test(`${jenis}: semua operasi menolak tamu dan akun unit`, async () => {
    for (const [method, suffix] of [['GET', ''], ['POST', ''], ['PUT', '/1'], ['PATCH', '/1/toggle'], ['DELETE', '/1']]) {
      for (const role of [null, 'unit']) {
        const res = await fetch(`${base}/${jenis}${suffix}`, { method, headers: role ? { 'x-test-role': role } : {} });
        assert.equal(res.status, role ? 403 : 401, `${method} ${jenis} ${role}`);
      }
    }
  });
  test(`${jenis}: admin menerima galat validasi untuk body kosong`, async () => {
    for (const method of ['POST', 'PUT']) {
      const res = await fetch(`${base}/${jenis}${method === 'PUT' ? '/1' : ''}`, {
        method, headers: { 'x-test-role': 'admin', 'Content-Type': 'application/json' }, body: '{}',
      });
      assert.equal(res.status, 400);
    }
  });
}

test('jenis master tidak dikenal ditolak, termasuk nama properti prototype', async () => {
  for (const jenis of ['unknown', 'constructor', 'toString']) {
    const res = await fetch(`${base}/${jenis}`, { headers: { 'x-test-role': 'admin' } });
    assert.equal(res.status, 404);
  }
});

test('validasi nama, urutan, jenis unit, dan jam kamar', () => {
  for (const jenis of ['specialties', 'payers']) {
    assert.equal(skemaMaster[jenis].safeParse({ name: ' ', sortOrder: 0 }).success, false);
    assert.equal(skemaMaster[jenis].safeParse({ name: 'Baru', sortOrder: 32768 }).success, false);
    assert.equal(skemaMaster[jenis].safeParse({ name: 'Baru', sortOrder: 1.5 }).success, false);
    assert.equal(skemaMaster[jenis].parse({ name: ' Baru ', sortOrder: 0 }).name, 'Baru');
  }
  assert.equal(skemaMaster.units.safeParse({ name: 'Unit', kind: 'invalid', sortOrder: 0 }).success, false);
  const room = { name: 'OK Baru', shortName: 'OK', specialty: 'Umum', colorToken: 'green', sortOrder: 0, slotStart: 7, slotEnd: 21 };
  assert.equal(skemaMaster['operating-rooms'].safeParse(room).success, true);
  for (const changes of [{ slotStart: 6 }, { slotEnd: 22 }, { slotStart: 10, slotEnd: 10 }, { slotStart: 11, slotEnd: 9 }, { colorToken: 'invalid' }]) {
    assert.equal(skemaMaster['operating-rooms'].safeParse({ ...room, ...changes }).success, false);
  }
  assert.equal(skemaMaster.payers.parse({ name: 'A', sortOrder: 0, active: false, id: 999 }).active, undefined);
});

test('id numerik invalid dan kode kamar invalid ditolak sebelum akses database', async () => {
  const invalid = await fetch(`${base}/units/invalid`, { method: 'DELETE', headers: { 'x-test-role': 'admin' } });
  assert.equal(invalid.status, 404);
  const res = await fetch(`${base}/operating-rooms`, {
    method: 'POST', headers: { 'x-test-role': 'admin', 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: 'kode tidak sah', name: 'OK', shortName: 'OK', specialty: 'Umum', colorToken: 'green', sortOrder: 0, slotStart: 7, slotEnd: 21 }),
  });
  assert.equal(res.status, 400);
});
