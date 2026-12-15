// Chạy riêng: npm run test:e2e -- test/expenses-cases.e2e-spec.ts --reporter=verbose
// Mỗi test dùng một ứng dụng Nest riêng, không gọi server demo hoặc script BTC.
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configure } from '../src/configure.js';

const url = '/expenses';
const food = { title: 'Ăn trưa', amount: 45000, category: 'food' };
const advance = { ...food, paidBy: 'An', note: 'Ứng trước' };
const saved = { ...advance, id: 1, settled: false };
let app: INestApplication<App>;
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

describe('Hợp lệ', () => {
  it('Thiếu paidBy và note nhận Quỹ và chuỗi rỗng, bỏ trường lạ', async () => {
    const expected = {
      ...food,
      id: 1,
      settled: false,
      paidBy: 'Quỹ',
      note: '',
    };
    await api()
      .post(url)
      .send({ ...food, id: 88, settled: true, isAdmin: true })
      .expect(201, expected);
    await api()
      .get(url + '?paidBy=' + encodeURIComponent('quỹ'))
      .expect(200, [expected]);
  });

  it.each([1, 50])(
    'Chấp nhận tên người ứng dài %i ký tự sau trim khi tạo và sửa',
    async (length) => {
      const paidBy = 'Đ'.repeat(length);
      const item = { ...saved, paidBy };
      await api()
        .post(url)
        .send({ ...advance, paidBy: ' ' + paidBy + ' ' })
        .expect(201, item);
      await api()
        .patch(url + '/1')
        .send({ paidBy: 'Bình' })
        .expect(200);
      await api()
        .patch(url + '/1')
        .send({ paidBy })
        .expect(200, item);
    },
  );

  it('Tên khoản 100 ký tự, số tiền 1 đồng, ghi chú có dấu và xuống dòng', async () => {
    const input = {
      title: 'a'.repeat(100),
      amount: 1,
      category: 'other',
      note: 'Bút\nVở',
      paidBy: 'Hà',
    };
    await api()
      .post(url)
      .send(input)
      .expect(201, { ...input, id: 1, settled: false });
  });

  it('PATCH không làm mất trường cũ, cho xoá ghi chú và đổi true về false', async () => {
    await api().post(url).send(advance).expect(201);
    await api()
      .patch(url + '/1')
      .send({ settled: true })
      .expect(200, { ...saved, settled: true });
    await api()
      .patch(url + '/1')
      .send({ note: '', settled: false, id: 99 })
      .expect(200, { ...saved, note: '' });
    await api()
      .get(url + '/1')
      .expect(200, { ...saved, note: '' });
  });

  it('Lọc an khớp An và AN, loại Anh, kết hợp được category', async () => {
    const ride = {
      title: 'Xe',
      category: 'transport',
      amount: 20000,
      paidBy: 'AN',
    };
    await api().post(url).send(advance).expect(201);
    await api().post(url).send(ride).expect(201);
    await api()
      .post(url)
      .send({ ...food, title: 'Nước', paidBy: 'Anh' })
      .expect(201);
    await api()
      .get(url + '?paidBy=an')
      .expect(200, [saved, { ...ride, id: 2, note: '', settled: false }]);
    await api()
      .get(url + '?paidBy=an&category=food')
      .expect(200, [saved]);
    await api()
      .get(url + '?paidBy=an&category=study')
      .expect(200, []);
  });

  it('An ứng 65.000 đồng, tính lại khi thanh toán, đổi người, sửa tiền và xoá', async () => {
    const summary = (
      total: number,
      unsettled: number,
      byPerson: Record<string, number>,
    ) =>
      api()
        .get(url + '/summary')
        .expect(200)
        .expect((r) => {
          expect(r.body).toMatchObject({ total, unsettled });
          expect(r.body.byPerson).toEqual(byPerson);
          expect(Object.values(byPerson).reduce((a, b) => a + b, 0)).toBe(
            total,
          );
        });
    await summary(0, 0, {});
    await api().post(url).send(advance).expect(201);
    await api()
      .post(url)
      .send({
        ...food,
        title: 'Xe',
        amount: 20000,
        category: 'transport',
        paidBy: 'an',
      })
      .expect(201);
    await summary(65000, 65000, { An: 65000 });
    await api()
      .patch(url + '/1')
      .send({ settled: true })
      .expect(200);
    await summary(65000, 20000, { An: 65000 });
    await api()
      .patch(url + '/2')
      .send({ paidBy: 'Quỹ', amount: 30000 })
      .expect(200);
    await summary(75000, 30000, { An: 45000, Quỹ: 30000 });
    await api()
      .delete(url + '/1')
      .expect(204);
    await summary(30000, 30000, { Quỹ: 30000 });
    await api()
      .delete(url + '/2')
      .expect(204);
    await summary(0, 0, {});
  });
});

const badFields: [string, Record<string, unknown>][] = [
  ['paidBy rỗng', { paidBy: '' }],
  ['paidBy toàn khoảng trắng', { paidBy: '  \t ' }],
  ['paidBy 51 ký tự', { paidBy: 'x'.repeat(51) }],
  ['paidBy null', { paidBy: null }],
  ['paidBy kiểu số', { paidBy: 123 }],
  ['paidBy là mảng', { paidBy: ['An'] }],
  ['note null', { note: null }],
  ['note kiểu số', { note: 1 }],
  ['note là object', { note: { text: 'x' } }],
  ['title trắng', { title: '   ' }],
  ['title dài 101 ký tự', { title: 'a'.repeat(101) }],
  ['amount là chuỗi', { amount: '45000' }],
  ['amount bằng 0', { amount: 0 }],
  ['amount âm', { amount: -1 }],
  ['amount thập phân', { amount: 1.5 }],
  ['category lạ', { category: 'game' }],
];

describe('Không hợp lệ', () => {
  it.each(badFields)(
    'POST từ chối %s và không cấp ID',
    async (_label, fields) => {
      await api()
        .post(url)
        .send({ ...advance, ...fields })
        .expect(400)
        .expect((r) => {
          expect(r.body).toMatchObject({
            statusCode: 400,
            error: 'Bad Request',
            message: expect.any(Array),
          });
        });
      await api().get(url).expect(200, []);
      await api().post(url).send(advance).expect(201, saved);
    },
  );

  it.each(badFields)(
    'PATCH từ chối %s và giữ nguyên bản ghi',
    async (_label, fields) => {
      await api().post(url).send(advance).expect(201);
      await api()
        .patch(url + '/1')
        .send({ settled: true, ...fields })
        .expect(400);
      await api()
        .get(url + '/1')
        .expect(200, saved);
    },
  );

  it('PATCH settled dạng chuỗi bị từ chối', async () => {
    await api().post(url).send(advance).expect(201);
    await api()
      .patch(url + '/1')
      .send({ settled: 'false' })
      .expect(400);
  });

  it('Tên trùng trả 409 dù khác người ứng, không ghi dở dang', async () => {
    await api().post(url).send(advance).expect(201);
    const duplicate = { title: ' ĂN TRƯA ', paidBy: 'Bình' };
    await api()
      .post(url)
      .send({ ...food, ...duplicate })
      .expect(409);
    const other = { ...food, title: 'Cà phê' };
    await api().post(url).send(other).expect(201);
    await api()
      .patch(url + '/2')
      .send(duplicate)
      .expect(409);
    await api()
      .get(url + '/2')
      .expect(200, {
        ...other,
        id: 2,
        paidBy: 'Quỹ',
        note: '',
        settled: false,
      });
  });

  it('Phân biệt ID sai định dạng 400 và ID không tồn tại 404', async () => {
    for (const method of ['get', 'patch', 'delete'] as const) {
      await api()
        [method](url + '/abc')
        .expect(400);
      await api()
        [method](url + '/999')
        .expect(404);
    }
  });
});
