import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import { STATUS_VALUES, bolehPindah } from '../../frontend/src/lib/status.js';

// Uji kontrak HTTP memakai transaksi pengganti, tanpa mengakses data aplikasi.
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/test';
const { db, pool } = await import('../src/db/index.js');
const { bookingsRouter } = await import('../src/routes/bookings.js');
const originalTransaction = db.transaction;
let server, base, current, updateError, updates, locked, audit;

before(async () => {
  db.transaction = async (callback) => callback({
    select: () => ({ from: () => ({ where: () => ({ limit: () => ({
      for: async (mode) => { locked = mode; return current ? [{ id: 'booking-id', status: current }] : []; },
    }) }) }) }),
    execute: async () => { audit++; },
    update: () => ({ set: (data) => ({ where: async () => {
      if (updateError) throw updateError;
      updates.push(data.status);
    } }) }),
  });
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    if (req.headers['x-test-user']) req.user = { id: 'test-user', role: 'admin' };
    next();
  });
  app.use('/api/bookings', bookingsRouter);
  app.use((err, _req, res, _next) => res.status(err.status || 500).json({ error: err.publicMessage || err.message }));
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/bookings/OK-TEST/status`;
});

after(async () => {
  db.transaction = originalTransaction;
  await new Promise(resolve => server.close(resolve));
  await pool.end();
});

function reset(status) {
  current = status; updates = []; audit = 0; locked = undefined; updateError = null;
}

function change(status, alasan, authenticated = true) {
  return fetch(base, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...(authenticated ? { 'x-test-user': 'yes' } : {}) },
    body: JSON.stringify({ status, alasan }),
  });
}

test('semua 12 perpindahan status diterima API dan tombol frontend', async () => {
  for (const from of STATUS_VALUES) {
    for (const to of STATUS_VALUES.filter(value => value !== from)) {
      reset(from);
      assert.equal(bolehPindah(from, to), true);
      const response = await change(to, to === 'Dibatalkan' ? 'Koreksi jadwal' : undefined);
      assert.equal(response.status, 200, `${from} -> ${to}`);
      assert.equal((await response.json()).status, to);
      assert.deepEqual(updates, [to]);
      assert.equal(locked, 'update');
      assert.equal(audit, to === 'Dibatalkan' ? 2 : 1);
    }
  }
});

test('status sama tidak menambah perubahan/riwayat', async () => {
  for (const status of STATUS_VALUES) {
    reset(status);
    assert.equal(bolehPindah(status, status), false);
    assert.equal((await change(status)).status, 200);
    assert.deepEqual(updates, []);
    assert.equal(audit, 0);
  }
});

test('pembatalan wajib alasan, validasi status dan autentikasi tetap berlaku', async () => {
  reset('Selesai');
  assert.equal((await change('Dibatalkan', '  ')).status, 422);
  assert.equal((await change('Tidak dikenal')).status, 400);
  assert.equal((await change('Terjadwal', undefined, false)).status, 401);
  assert.deepEqual(updates, []);
  reset(null);
  assert.equal((await change('Terjadwal')).status, 404);
});

test('pengaktifan kembali pada slot bentrok membalas 409 yang jelas', async () => {
  reset('Dibatalkan');
  updateError = Object.assign(new Error('query failed'), { cause: { code: '23P01' } });
  const response = await change('Terjadwal');
  assert.equal(response.status, 409);
  assert.match((await response.json()).error, /slot sudah dipakai/);
  assert.deepEqual(updates, []);
});
