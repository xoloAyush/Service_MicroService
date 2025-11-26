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
  // ensure ImageKit env vars don't crash controllers that lazy-initialize
  process.env.IMAGEKIT_PUBLIC_KEY = process.env.IMAGEKIT_PUBLIC_KEY || 'test_public';
  process.env.IMAGEKIT_PRIVATE_KEY = process.env.IMAGEKIT_PRIVATE_KEY || 'test_private';
  process.env.IMAGEKIT_URL_ENDPOINT = process.env.IMAGEKIT_URL_ENDPOINT || 'https://test.imagekit.io/';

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

describe('GET /api/products/seller', () => {
  it("returns only the seller's products", async () => {
    const sellerA = new mongoose.Types.ObjectId();
    const sellerB = new mongoose.Types.ObjectId();

    // create products for both sellers
    await Product.create({ title: 'A1', description: 'a', price: { amount: 10, currency: 'USD' }, seller: sellerA, images: [] });
    await Product.create({ title: 'A2', description: 'a', price: { amount: 20, currency: 'USD' }, seller: sellerA, images: [] });
    await Product.create({ title: 'B1', description: 'b', price: { amount: 30, currency: 'USD' }, seller: sellerB, images: [] });

    const token = generateTestToken({ id: sellerA.toString(), role: 'seller' });

    const res = await request(app)
      .get('/api/products/seller')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBe(2);
    res.body.data.forEach(p => {
      expect(p.seller).toBe(sellerA.toString());
    });
  });

  it('supports pagination (skip/limit)', async () => {
    const seller = new mongoose.Types.ObjectId();
    for (let i = 1; i <= 5; i++) {
      await Product.create({ title: `P${i}`, description: 'x', price: { amount: i }, seller, images: [] });
    }

    const token = generateTestToken({ id: seller.toString(), role: 'seller' });

    const res = await request(app)
      .get('/api/products/seller?skip=1&limit=2')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.data.length).toBe(2);
    expect(res.body.data[0].title).toBe('P2');
  });

  it('returns empty array when seller has no products', async () => {
    const seller = new mongoose.Types.ObjectId();
    const token = generateTestToken({ id: seller.toString(), role: 'seller' });

    const res = await request(app)
      .get('/api/products/seller')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBe(0);
  });

  it('returns 401 when no token provided', async () => {
    await request(app)
      .get('/api/products/seller')
      .expect(401);
  });

  it('returns 403 when role is not seller', async () => {
    const seller = new mongoose.Types.ObjectId();
    const token = generateTestToken({ id: seller.toString(), role: 'user' });

    await request(app)
      .get('/api/products/seller')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
  });
});
