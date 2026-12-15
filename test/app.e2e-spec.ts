import { NestFactory } from '@nestjs/core';
import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configure } from '../src/configure.js';

let app: INestApplication<App>;
const origin = 'http://localhost:5173';
const path = '/expenses';
const food = { title: 'Ăn trưa', category: 'food', amount: 45000 };
const ride = { title: 'Grab', category: 'transport', amount: 32000 };
const api = () => request(app.getHttpServer());
beforeEach(async () => {
  app = await NestFactory.create(AppModule, {
    logger: false,
    abortOnError: false,
  });
  configure(app);
  await app.init();
});
afterEach(async () => {
  await app?.close();
});

it('creates, reads, toggles both ways and deletes without recycling ids', async () => {
  const item = { ...food, id: 1, settled: false, paidBy: 'Quỹ', note: '' };
  await api().post(path).send(food).expect(201, item);
  await api().get(path).expect(200, [item]);
  await api()
    .get(path + '/1')
    .expect(200, item);
  for (const settled of [true, false])
    await api()
      .patch(path + '/1')
      .send({ settled })
      .expect(200, { ...item, settled });
  await api()
    .delete(path + '/1')
    .expect(204, '');
  for (const method of ['get', 'patch', 'delete'] as const)
    await api()
      [method](path + '/1')
      .expect(404);
  await api()
    .post(path)
    .send(food)
    .expect(201, { ...item, id: 2 });
});
it('enforces types, required fields and trimmed title boundaries', async () => {
  for (const body of [
    {},
    { title: 'x', amount: 1 },
    { title: 'x', category: 'food' },
    { amount: 1, category: 'food' },
    ...['  ', 'a'.repeat(101), 5, null].map((title) => ({ ...food, title })),
    ...['45000', 1.5, 0, -1, true].map((amount) => ({ ...food, amount })),
    { ...food, category: 'bad' },
  ]) {
    await api()
      .post(path)
      .send(body)
      .expect(400)
      .expect((r) =>
        expect(r.body).toMatchObject({
          statusCode: 400,
          message: expect.any(Array),
          error: 'Bad Request',
        }),
      );
  }
  const title = 'a'.repeat(100);
  await api()
    .post(path)
    .send({ ...food, title: ' ' + title + ' ' })
    .expect(201, {
      ...food,
      title,
      id: 1,
      settled: false,
      paidBy: 'Quỹ',
      note: '',
    });
  for (const patch of [
    { amount: null },
    { title: null },
    { category: null },
    { settled: null },
    { settled: 'false' },
  ])
    await api()
      .patch(path + '/1')
      .send(patch)
      .expect(400);
  await api()
    .get(path + '/abc')
    .expect(400);
});
it('drops client ids, initial settlement and unknown keys', async () => {
  const extra = { id: 99, isAdmin: true };
  await api()
    .post(path)
    .send({ ...food, ...extra, settled: true })
    .expect(201);
  await api()
    .patch(path + '/1')
    .send(extra)
    .expect(200);
  await api()
    .get(path + '/1')
    .expect(200, { ...food, id: 1, settled: false, paidBy: 'Quỹ', note: '' });
});
it('checks duplicates atomically and accepts the current title', async () => {
  await api().post(path).send(food).expect(201);
  await api().post(path).send(ride).expect(201);
  await api()
    .patch(path + '/1')
    .send({ title: food.title })
    .expect(200);
  await api()
    .patch(path + '/1')
    .send({ amount: 1, title: ' GRAB ' })
    .expect(409);
  await api()
    .get(path + '/1')
    .expect(200, { ...food, id: 1, settled: false, paidBy: 'Quỹ', note: '' });
});
it('filters and calculates all summary fields after mutations', async () => {
  const summary = (
    count: number,
    total: number,
    unsettled: number,
    food: number,
    transport: number,
  ) =>
    api()
      .get(path + '/summary')
      .expect(200, {
        count,
        total,
        unsettled,
        byPerson: count ? { Quỹ: total } : {},
        byCategory: { food, transport, study: 0, other: 0 },
      });
  await summary(0, 0, 0, 0, 0);
  await api().post(path).send(food).expect(201);
  await api().post(path).send(ride).expect(201);
  await summary(2, 77000, 77000, 45000, 32000);
  await api()
    .get(path + '?category=food')
    .expect(200, [{ ...food, id: 1, settled: false, paidBy: 'Quỹ', note: '' }]);
  await api()
    .get(path + '?category=other')
    .expect(200, []);
  await api()
    .patch(path + '/1')
    .send({ settled: true })
    .expect(200);
  await summary(2, 77000, 32000, 45000, 32000);
  await api()
    .delete(path + '/2')
    .expect(204);
  await summary(1, 45000, 0, 45000, 0);
});
it('supports preflight, success and error CORS headers', async () => {
  const allow = 'Access-Control-Allow-Origin';
  for (const method of ['POST', 'PATCH', 'DELETE']) {
    await api()
      .options(method === 'POST' ? path : path + '/1')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', method)
      .set('Access-Control-Request-Headers', 'content-type')
      .expect(204)
      .expect(allow, origin)
      .expect('Access-Control-Allow-Methods', new RegExp(method))
      .expect('Access-Control-Allow-Headers', /content-type/i);
  }
  await api()
    .post(path)
    .set('Origin', origin)
    .send(food)
    .expect(201)
    .expect(allow, origin);
  await api()
    .post(path)
    .set('Origin', origin)
    .send(food)
    .expect(409)
    .expect(allow, origin);
  await api()
    .patch(path + '/1')
    .set('Origin', origin)
    .send({ amount: 0 })
    .expect(400)
    .expect(allow, origin);
  await api()
    .delete(path + '/2')
    .set('Origin', origin)
    .expect(404)
    .expect(allow, origin);
});

it('validates paidBy boundaries on create and update', async () => {
  for (const paidBy of ['', '   ', 'x'.repeat(51), null, 5]) {
    await api()
      .post(path)
      .send({ ...food, paidBy })
      .expect(400);
  }
  await api()
    .post(path)
    .send({ ...food, paidBy: 'A' })
    .expect(201);
  for (const paidBy of ['', '   ', 'x'.repeat(51), null, 5]) {
    await api()
      .patch(path + '/1')
      .send({ paidBy })
      .expect(400);
  }
  await api()
    .patch(path + '/1')
    .send({ paidBy: 'x'.repeat(50) })
    .expect(200);
  await api()
    .patch(path + '/1')
    .send({ note: 3 })
    .expect(400);
});
it('filters by payer, combines category and recomputes totals', async () => {
  const first = { ...food, paidBy: 'An', note: 'Ứng trước' };
  await api()
    .post(path)
    .send({ ...first, paidBy: ' An ' })
    .expect(201);
  await api()
    .post(path)
    .send({ ...ride, paidBy: 'an', amount: 20000 })
    .expect(201);
  await api()
    .post(path)
    .send({ ...food, title: 'Khác' })
    .expect(201);
  await api()
    .patch(path + '/1')
    .send({ settled: true })
    .expect(200);
  await api()
    .get(path + '?paidBy=an')
    .expect(200)
    .expect((r) => expect(r.body).toHaveLength(2));
  await api()
    .get(path + '?paidBy=an&category=food')
    .expect(200, [{ ...first, id: 1, settled: true }]);
  const totals = (byPerson: Record<string, number>) =>
    api()
      .get(path + '/summary')
      .expect(200)
      .expect((r) => expect(r.body.byPerson).toEqual(byPerson));
  await totals({ An: 65000, Quỹ: 45000 });
  await api()
    .patch(path + '/1')
    .send({ paidBy: 'Bình', note: '' })
    .expect(200, { ...first, id: 1, settled: true, paidBy: 'Bình', note: '' });
  await api()
    .delete(path + '/2')
    .expect(204);
  await totals({ Bình: 45000, Quỹ: 45000 });
});
