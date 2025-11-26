// Tests for POST /api/products using multer + ImageKit (ImageKit is mocked, DB is in-memory)

// Mock ImageKit before app is required (virtual mock - no real package required)
jest.mock('imagekit', () => {
  return jest.fn().mockImplementation(() => ({
    upload: jest.fn().mockResolvedValue({
      fileId: 'mock-file-id',
      url: 'https://imagekit.test/mock-file.jpg',
      thumbnail: 'https://imagekit.test/mock-file-thumb.jpg'
    })
  }));
}, { virtual: true });

const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const Product = require('../src/models/product.model');

let mongoServer;
jest.setTimeout(30000);

let token; // ✅ our test token

const { generateTestToken } = require('../src/middlewares/auth.middleware');

beforeAll(async () => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'testsecret';
token = generateTestToken({ id: 'testUser', role: 'seller' });

  process.env.JWT_SECRET = process.env.JWT_SECRET || 'testsecret'; // fallback secret

  // ✅ create a token once for all tests
  // token = jwt.sign({ id: 'testUser', role: 'user' }, process.env.JWT_SECRET, {
  //   expiresIn: '1h'
  // });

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

function smallImageBuffer() {
  return Buffer.from([
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
    0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52
  ]);
}

describe('POST /api/products', () => {
  it('creates a product with uploaded images and returns 201', async () => {
    const sellerId = new mongoose.Types.ObjectId().toString();

    const res = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`) // ✅ send token
      .field('title', 'Test Product')
      .field('description', 'A product for testing')
      .field('price[amount]', '199')
      .field('price[currency]', 'INR')
      .field('seller', sellerId)
      .attach('images', smallImageBuffer(), 'test-image.png')
      .expect(201);

    expect(res.body).toHaveProperty('product');
    expect(res.body.product).toHaveProperty('title', 'Test Product');
    expect(res.body.product).toHaveProperty('images');
    expect(Array.isArray(res.body.product.images)).toBe(true);
    expect(res.body.product.images.length).toBeGreaterThanOrEqual(1);
    const img = res.body.product.images[0];
    expect(img).toHaveProperty('url', expect.stringContaining('https://imagekit.test'));
    expect(img).toHaveProperty('id', 'mock-file-id');

    const db = await Product.findOne({ title: 'Test Product' }).lean();
    expect(db).not.toBeNull();
    expect(db.images.length).toBeGreaterThanOrEqual(1);
    expect(db.images[0].url).toBeDefined();
  });

  it('returns 400 when required fields are missing', async () => {
  const sellerId = new mongoose.Types.ObjectId().toString();

  const res = await request(app)
    .post('/api/products')
    .set('Authorization', `Bearer ${token}`)
    .field('price[amount]', '100')
    .field('seller', sellerId)
    .attach('images', smallImageBuffer(), 'test-image.png')
    .expect(400);

  // ✅ check errors array instead of message
  expect(res.body).toHaveProperty('errors');
  expect(Array.isArray(res.body.errors)).toBe(true);
  expect(res.body.errors.length).toBeGreaterThan(0);
  // optional: check specific error
  expect(res.body.errors[0]).toHaveProperty('msg');
});

it('returns 400 for invalid price amount', async () => {
  const sellerId = new mongoose.Types.ObjectId().toString();

  const res = await request(app)
    .post('/api/products')
    .set('Authorization', `Bearer ${token}`)
    .field('title', 'Bad Price')
    .field('description', 'Invalid price amount')
    .field('price[amount]', 'not-a-number')
    .field('seller', sellerId)
    .attach('images', smallImageBuffer(), 'test-image.png')
    .expect(400);

  expect(res.body).toHaveProperty('errors');
  expect(Array.isArray(res.body.errors)).toBe(true);
  expect(res.body.errors.length).toBeGreaterThan(0);
  expect(res.body.errors[0]).toHaveProperty('msg', 'price.amount must be a number');
});


  it('handles multiple image uploads', async () => {
    const sellerId = new mongoose.Types.ObjectId().toString();

    const res = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .field('title', 'Multi Image Product')
      .field('description', 'Product with multiple images')
      .field('price[amount]', '299')
      .field('seller', sellerId)
      .attach('images', smallImageBuffer(), 'img1.png')
      .attach('images', smallImageBuffer(), 'img2.png')
      .expect(201);

    expect(res.body.product.images.length).toBeGreaterThanOrEqual(2);

    const db = await Product.findOne({ title: 'Multi Image Product' }).lean();
    expect(db.images.length).toBeGreaterThanOrEqual(2);
  });
});
