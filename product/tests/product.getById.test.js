const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const Product = require('../src/models/product.model');

let mongoServer;
jest.setTimeout(30000);

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

afterEach(async () => {
  await Product.deleteMany({});
});

describe('GET /api/products/:id', () => {
  it('returns product by id', async () => {
    const p = await Product.create({ title: 'One', description: 'One', price: { amount: 10, currency: 'USD' }, seller: new mongoose.Types.ObjectId(), images: [] });

  const res = await request(app).get(`/api/products/${p._id.toString()}`).expect(200);
  expect(res.body).toHaveProperty('product');
  const data = res.body.product;
  expect(data._id || data.id).toBeDefined();
  expect(data.title).toBe('One');
  });

  it('returns 404 for non-existing id', async () => {
    const fakeId = new mongoose.Types.ObjectId();
    await request(app).get(`/api/products/${fakeId.toString()}`).expect(404);
  });

  it('returns 400 for invalid id format', async () => {
    await request(app).get('/api/products/invalid-id').expect(400);
  });
});
