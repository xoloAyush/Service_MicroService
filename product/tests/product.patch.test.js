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

describe('PATCH /api/products/:id', () => {
  it('allows the seller to update their product', async () => {
    const sellerId = new mongoose.Types.ObjectId();
    const product = await Product.create({ title: 'Old', description: 'Old', price: { amount: 10, currency: 'USD' }, seller: sellerId, images: [] });

    const token = generateTestToken({ id: sellerId.toString(), role: 'seller' });

    const res = await request(app)
      .patch(`/api/products/${product._id.toString()}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'New Title', price: { amount: 20 } })
      .expect(200);

    expect(res.body).toHaveProperty('product');
    expect(res.body.product.title).toBe('New Title');
    expect(res.body.product.price.amount).toBe(20);
  });

  it('returns 401 if no token provided', async () => {
    const sellerId = new mongoose.Types.ObjectId();
    const product = await Product.create({ title: 'Old', description: 'Old', price: { amount: 10, currency: 'USD' }, seller: sellerId, images: [] });

    await request(app)
      .patch(`/api/products/${product._id.toString()}`)
      .send({ title: 'New Title' })
      .expect(401);
  });

  it('returns 403 if seller does not own the product', async () => {
    const sellerId = new mongoose.Types.ObjectId();
    const otherSeller = new mongoose.Types.ObjectId();
    const product = await Product.create({ title: 'Old', description: 'Old', price: { amount: 10, currency: 'USD' }, seller: sellerId, images: [] });

    const token = generateTestToken({ id: otherSeller.toString(), role: 'seller' });

    await request(app)
      .patch(`/api/products/${product._id.toString()}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'New Title' })
      .expect(403);
  });

  it('returns 400 for invalid id format', async () => {
    const token = generateTestToken({ id: 'someid', role: 'seller' });

    await request(app)
      .patch('/api/products/invalid-id')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'New Title' })
      .expect(400);
  });

  it('returns 400 for invalid update payload (e.g., negative price)', async () => {
    const sellerId = new mongoose.Types.ObjectId();
    const product = await Product.create({ title: 'Old', description: 'Old', price: { amount: 10, currency: 'USD' }, seller: sellerId, images: [] });

    const token = generateTestToken({ id: sellerId.toString(), role: 'seller' });

    await request(app)
      .patch(`/api/products/${product._id.toString()}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ price: { amount: -50 } })
      .expect(400);
  });
});
