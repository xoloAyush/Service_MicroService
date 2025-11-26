const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const Product = require('../src/models/product.model');
const { generateTestToken } = require('../src/middlewares/auth.middleware');

let mongoServer;
jest.setTimeout(30000);

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'testsecret';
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

describe('DELETE /api/products/:id', () => {
  it('allows the owner seller to delete product', async () => {
    const sellerId = new mongoose.Types.ObjectId();
    const product = await Product.create({ title: 'ToDelete', description: 'Del', price: { amount: 10, currency: 'USD' }, seller: sellerId, images: [] });

    const token = generateTestToken({ id: sellerId.toString(), role: 'seller' });

    await request(app)
      .delete(`/api/products/${product._id.toString()}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const db = await Product.findById(product._id);
    expect(db).toBeNull();
  });

  it('returns 401 when no token provided', async () => {
    const sellerId = new mongoose.Types.ObjectId();
    const product = await Product.create({ title: 'ToDelete', description: 'Del', price: { amount: 10, currency: 'USD' }, seller: sellerId, images: [] });

    await request(app)
      .delete(`/api/products/${product._id.toString()}`)
      .expect(401);
  });

  it('returns 403 if another seller tries to delete', async () => {
    const sellerId = new mongoose.Types.ObjectId();
    const otherSeller = new mongoose.Types.ObjectId();
    const product = await Product.create({ title: 'ToDelete', description: 'Del', price: { amount: 10, currency: 'USD' }, seller: sellerId, images: [] });

    const token = generateTestToken({ id: otherSeller.toString(), role: 'seller' });

    await request(app)
      .delete(`/api/products/${product._id.toString()}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
  });

  it('returns 400 for invalid id', async () => {
    const token = generateTestToken({ id: 'someid', role: 'seller' });

    await request(app)
      .delete('/api/products/invalid-id')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
  });

  it('returns 404 for non-existing id', async () => {
    const sellerId = new mongoose.Types.ObjectId();
    const fakeId = new mongoose.Types.ObjectId();
    const token = generateTestToken({ id: sellerId.toString(), role: 'seller' });

    await request(app)
      .delete(`/api/products/${fakeId.toString()}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });
});
