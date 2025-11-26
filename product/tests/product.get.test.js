// Provide ImageKit env vars so controller can initialize without error during tests
process.env.IMAGEKIT_PUBLIC_KEY = process.env.IMAGEKIT_PUBLIC_KEY || 'test_public';
process.env.IMAGEKIT_PRIVATE_KEY = process.env.IMAGEKIT_PRIVATE_KEY || 'test_private';
process.env.IMAGEKIT_URL_ENDPOINT = process.env.IMAGEKIT_URL_ENDPOINT || 'https://test.imagekit.io/';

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

describe('GET /api/products', () => {
  it('returns empty list when no products', async () => {
    const res = await request(app).get('/api/products').expect(200);
    expect(res.body).toHaveProperty('data');
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBe(0);
  });

  it('returns products and supports pagination', async () => {
    // create 5 products
    for (let i = 1; i <= 5; i++) {
      await Product.create({
        title: `P${i}`,
        description: `Product ${i}`,
        price: { amount: i * 10, currency: 'USD' },
        seller: new mongoose.Types.ObjectId(),
        images: []
      });
    }

    const res = await request(app).get('/api/products?skip=1&limit=2').expect(200);
    expect(res.body.data.length).toBe(2);
    expect(res.body.data[0].title).toBe('P2');
  });

  it('supports text search with q param', async () => {
    await Product.create({ title: 'Apple iPhone', description: 'Phone by Apple', price: { amount: 999, currency: 'USD' }, seller: new mongoose.Types.ObjectId(), images: [] });
    await Product.create({ title: 'Samsung Galaxy', description: 'Phone by Samsung', price: { amount: 799, currency: 'USD' }, seller: new mongoose.Types.ObjectId(), images: [] });

    const res = await request(app).get('/api/products?q=Apple').expect(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].title).toContain('Apple');
  });

  it('filters by price range', async () => {
    await Product.create({ title: 'Cheap', description: 'Cheap item', price: { amount: 10, currency: 'USD' }, seller: new mongoose.Types.ObjectId(), images: [] });
    await Product.create({ title: 'Mid', description: 'Mid item', price: { amount: 50, currency: 'USD' }, seller: new mongoose.Types.ObjectId(), images: [] });
    await Product.create({ title: 'Expensive', description: 'Expensive item', price: { amount: 200, currency: 'USD' }, seller: new mongoose.Types.ObjectId(), images: [] });

    const res = await request(app).get('/api/products?minprice=20&maxprice=100').expect(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].title).toBe('Mid');
  });
});
