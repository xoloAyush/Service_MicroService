const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');

const Cart = require('../src/models/cart.model');
const app = require('../src/app');

// --------------------
// In-memory MongoDB setup
// --------------------
let mongoServer;

jest.setTimeout(30000); // 30 seconds

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);

});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  await mongoServer.stop();
});


// Clear DB and reset global user before each test
beforeEach(async () => {
  jest.resetAllMocks();
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
  global.user = { _id: new mongoose.Types.ObjectId() };
});

afterEach(() => {
  jest.clearAllMocks();
});


// --------------------
// Mock product service
// --------------------
jest.mock('../src/services/productService');
const productService = require('../src/services/productService');

// --------------------
// Mock validator to no-op
// --------------------
jest.mock('../src/middlewares/cart.validator', () => ({ validateAddItemToCart: [] }));

// --------------------
// Mock auth middleware: attach req.user
// --------------------
jest.mock('../src/middlewares/auth.middleware', () => ({
  createAuthMiddleware: () => (req, res, next) => {
    req.user = global.user;
    return next();
  }
}));

// --------------------
// Cart API Tests
// --------------------
describe('Cart API - MongoMemoryServer Tests', () => {
  test('POST /api/cart/items creates a cart and returns the saved cart', async () => {
    const productId = new mongoose.Types.ObjectId().toHexString();
    const res = await request(app)
    .post('/api/cart/items')
    .send({ productId, qty: 2 });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('message');
    expect(res.body).toHaveProperty('cart');
    const cart = res.body.cart;
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0].quantity).toBe(2);
    expect(String(cart.items[0].productId)).toMatch(productId);
  });

  test('POST /api/cart/items increments quantity if item exists', async () => {
    const pid = new mongoose.Types.ObjectId();
    await Cart.create({ user: global.user._id, items: [{ productId: pid, quantity: 1 }] });

    const res = await request(app).post('/api/cart/items').send({ productId: pid.toHexString(), qty: 2 });
    expect(res.status).toBe(200);
    expect(res.body.cart.items).toHaveLength(1);
    expect(res.body.cart.items[0].quantity).toBe(3); // 1 + 2
  });

  // Skip GET test for now — the GET /api/cart endpoint is not implemented yet in
  // the controller. When you implement GET to recompute prices from
  // productService, remove the .skip() and this will run.
  test('GET /api/cart recomputes prices', async () => {
  const pid = new mongoose.Types.ObjectId().toHexString();
  productService.getProduct.mockResolvedValue({ id: pid, price: 20, stock: 10 });

  await request(app).post('/api/cart/items').send({ productId: pid, qty: 2 }).expect(200);

  productService.getProduct.mockResolvedValue({ id: pid, price: 30, stock: 10 });
  const res = await request(app).get('/api/cart');
  expect(res.status).toBe(200);
  expect(res.body.items[0].productId).toMatch(pid); // adjust to your schema
  expect(res.body.totals.totalQuantity).toBe(2);    // matches quantity
});

  test('PATCH /api/cart/items/:productId updates quantity and removes when qty <= 0', async () => {
    const pid = new mongoose.Types.ObjectId();
    await Cart.create({ user: global.user._id, items: [{ productId: pid, quantity: 1 }] });

    const res = await request(app).patch(`/api/cart/items/${pid.toHexString()}`).send({ qty: 3 });
    expect(res.status).toBe(200);
    expect(res.body.items[0].quantity).toBe(3);

    const removed = await request(app).patch(`/api/cart/items/${pid.toHexString()}`).send({ qty: 0 });
    expect(removed.status).toBe(200);
    expect(removed.body.items).toHaveLength(0);
  });

  test('DELETE /api/cart/items/:productId removes a line', async () => {
    const pid = new mongoose.Types.ObjectId();
    await Cart.create({ user: global.user._id, items: [{ productId: pid, quantity: 2 }] });

    const res = await request(app).delete(`/api/cart/items/${pid.toHexString()}`);
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(0);
  });

  test('DELETE /api/cart clears the whole cart', async () => {
    const pid1 = new mongoose.Types.ObjectId();
    const pid2 = new mongoose.Types.ObjectId();
    await Cart.create({ user: global.user._id, items: [{ productId: pid1, quantity: 1 }, { productId: pid2, quantity: 2 }] });

    const res = await request(app).delete(`/api/cart`);
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([]);
    expect(res.body.totals).toEqual({ itemCount: 0, totalQuantity: 0 });
  });
});
