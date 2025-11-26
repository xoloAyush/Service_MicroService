const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const Order = require('../src/models/model');
const jwt = require('jsonwebtoken');

// ------------------------------
// 🧠 In-memory MongoDB setup
// ------------------------------
let mongod;

const connect = async () => {
  try {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri);
  } catch (error) {
    console.error('MongoDB connection error:', error);
    throw error;
  }
};

const closeDatabase = async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  if (mongod) await mongod.stop();
};

const clearDatabase = async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany();
  }
};

// ------------------------------
// 🧪 Test Suite for /api/orders
// ------------------------------
describe('POST /api/orders', () => {
  // Connect before all tests
  let authToken;
  beforeAll(async () => {
    await connect();
    // generate auth token used for authenticated POST requests
    authToken = jwt.sign({ userId: 'user123', role: 'user' }, process.env.JWT_SECRET || 'test-secret');
  }, 30000); // Increase timeout to 30 seconds

  // Clear data after each test
  afterEach(async () => {
    await clearDatabase();
  });

  // Disconnect after all tests
  afterAll(async () => {
    await closeDatabase();
  });

  const mockCart = {
    items: [
      {
        productId: '123',
        name: 'Test Product',
        price: 29.99,
        currency: 'INR',
        quantity: 2,
      },
    ],
    subtotal: 59.98,
  };

  const validShippingAddress = {
    street: '1 Test St',
    city: 'Testville',
    state: 'TS',
    country: 'Testland',
    pincode: '123456'
  };

  it('should create a new order from cart items', async () => {
    const reqBody = { cart: mockCart };

    const response = await request(app)
      .post('/api/orders')
      .set('Cookie', [`token=${authToken}`])
      .send({ cart: mockCart, shippingAddress: validShippingAddress })
      .expect(201);

    expect(response.body.order).toMatchObject({
      items: mockCart.items.map(item => ({
        product: item.productId,
        quantity: item.quantity,
        price: {
          amount: item.price,
          currency: item.currency || 'INR'
        }
      })),
      status: 'pending',
      subtotal: mockCart.subtotal,
      tax: expect.any(Number),
      shipping: expect.any(Number),
      total: expect.any(Number),
      totalPrice: {
        amount: expect.any(Number),
        currency: 'INR'
      }
    });

    const savedOrder = await Order.findById(response.body.order._id);
    expect(savedOrder).toBeTruthy();
    expect(savedOrder.status).toBe('pending');
    expect(savedOrder.items).toHaveLength(mockCart.items.length);
  });

  it('should return 400 if cart is empty', async () => {
    const reqBody = { cart: { items: [], subtotal: 0 } };

    await request(app)
      .post('/api/orders')
      .set('Cookie', [`token=${authToken}`])
      .send({ cart: reqBody.cart, shippingAddress: validShippingAddress })
      .expect(400);
  });

  it('should calculate correct tax and shipping', async () => {
    const reqBody = { cart: mockCart };

    const response = await request(app)
      .post('/api/orders')
      .set('Cookie', [`token=${authToken}`])
      .send({ cart: mockCart, shippingAddress: validShippingAddress })
      .expect(201);

    const order = response.body.order;
    expect(order.tax).toBeDefined();
    expect(order.shipping).toBeDefined();
    
    // Calculate expected values with same precision as controller
    const expectedTax = parseFloat((order.subtotal * 0.1).toFixed(2));
    const expectedShipping = 10;
    const expectedTotal = parseFloat((order.subtotal + expectedTax + expectedShipping).toFixed(2));
    
    expect(order.tax).toBe(expectedTax);
    expect(order.shipping).toBe(expectedShipping);
    expect(order.total).toBe(expectedTotal);
    expect(order.totalPrice.amount).toBe(expectedTotal);

    const savedOrder = await Order.findById(order._id);
    expect(savedOrder.total).toBe(expectedTotal);
  });

  it('should verify inventory reservation', async () => {
    const reqBody = { cart: mockCart };

    const response = await request(app)
      .post('/api/orders')
      .set('Cookie', [`token=${authToken}`])
      .send({ cart: mockCart, shippingAddress: validShippingAddress })
      .expect(201);

    const savedOrder = await Order.findById(response.body.order._id);
    expect(savedOrder.inventoryReserved).toBe(true);
  });

  it('should validate cart item properties', async () => {
    const reqBody = {
      cart: {
        items: [{ productId: '123' }], // Missing required fields
      },
    };

    await request(app)
      .post('/api/orders')
      .set('Cookie', [`token=${authToken}`])
      .send({ cart: reqBody.cart, shippingAddress: validShippingAddress })
      .expect(400);

    const count = await Order.countDocuments();
    expect(count).toBe(0);
  });

  it('should require authentication', async () => {
    const reqBody = { cart: mockCart };

    await request(app)
      .post('/api/orders')
      .send(reqBody)
      .expect(401);
  });
});

// ------------------------------
// 🧪 Test Suite for GET /api/orders
// ------------------------------
describe('GET /api/orders', () => {
  let testOrder;
  let authToken;

  beforeAll(async () => {
    await connect();
  // Create auth token
  authToken = jwt.sign({ userId: 'user123', role: 'user' }, process.env.JWT_SECRET || 'test-secret');
  });

  beforeEach(async () => {
    // Create a test order before each test
    testOrder = await Order.create({
      user: 'user123',
      items: [{
        product: '123',
        quantity: 2,
        price: { amount: 29.99, currency: 'INR' }
      }],
      status: 'pending',
      subtotal: 59.98,
      tax: 5.99,
      shipping: 10,
      total: 75.97,
      totalPrice: { amount: 75.97, currency: 'INR' },
      inventoryReserved: true,
      shippingAddress: { street: '1 Test St', city: 'Testville' }
    });
  });

  afterEach(async () => {
    await clearDatabase();
  });

  afterAll(async () => {
    await closeDatabase();
  });

  it('should get all orders for authenticated user', async () => {
    const response = await request(app)
      .get('/api/orders')
      .set('Cookie', [`token=${authToken}`])
      .expect(200);

    expect(response.body.orders).toBeInstanceOf(Array);
    expect(response.body.orders).toHaveLength(1);
    expect(response.body.orders[0]._id).toBe(testOrder._id.toString());
  });

  it('should require authentication for listing orders', async () => {
    await request(app)
      .get('/api/orders')
      .expect(401);
  });
});

// ------------------------------
// 🧪 Test Suite for GET /api/orders/:id
// ------------------------------
describe('GET /api/orders/:id', () => {
  let testOrder;
  let authToken;

  beforeAll(async () => {
    await connect();
    authToken = jwt.sign({ userId: 'user123', role: 'user' }, process.env.JWT_SECRET || 'test-secret');
  });

  beforeEach(async () => {
    testOrder = await Order.create({
      user: 'user123',
      items: [{
        product: '123',
        quantity: 2,
        price: { amount: 29.99, currency: 'INR' }
      }],
      status: 'pending',
      subtotal: 59.98,
      tax: 5.99,
      shipping: 10,
      total: 75.97,
      totalPrice: { amount: 75.97, currency: 'INR' },
      inventoryReserved: true,
      shippingAddress: { street: '1 Test St', city: 'Testville', state: 'TS', country: 'Testland', pincode: '123456' }
    });
  });

  afterEach(async () => {
    await clearDatabase();
  });

  afterAll(async () => {
    await closeDatabase();
  });

  it('should get a specific order by id', async () => {
    const response = await request(app)
      .get(`/api/orders/${testOrder._id}`)
      .set('Cookie', [`token=${authToken}`])
      .expect(200);

    expect(response.body.order._id).toBe(testOrder._id.toString());
    expect(response.body.order.status).toBe('pending');
  });

  it('should return 404 for non-existent order', async () => {
    const fakeId = new mongoose.Types.ObjectId();
    await request(app)
      .get(`/api/orders/${fakeId}`)
      .set('Cookie', [`token=${authToken}`])
      .expect(404);
  });

  it('should return 400 for invalid order id', async () => {
    await request(app)
      .get('/api/orders/invalid-id')
      .set('Cookie', [`token=${authToken}`])
      .expect(400);
  });

  it('should not allow access to other user\'s order', async () => {
    const otherUserToken = jwt.sign({ userId: 'other123' }, process.env.JWT_SECRET || 'test-secret');
    await request(app)
      .get(`/api/orders/${testOrder._id}`)
      .set('Cookie', [`token=${otherUserToken}`])
      .expect(403);
  });
});

// ------------------------------
// 🧪 Test Suite for PATCH /api/orders/:id
// ------------------------------
describe('PATCH /api/orders/:id', () => {
  let testOrder;
  let authToken;

  beforeAll(async () => {
    await connect();
    authToken = jwt.sign({ userId: 'user123', role: 'user' }, process.env.JWT_SECRET || 'test-secret');
  });

  beforeEach(async () => {
    testOrder = await Order.create({
      user: 'user123',
      items: [{
        product: '123',
        quantity: 2,
        price: { amount: 29.99, currency: 'INR' }
      }],
      status: 'pending',
      subtotal: 59.98,
      tax: 5.99,
      shipping: 10,
      total: 75.97,
      inventoryReserved: true
    });
  });

  afterEach(async () => {
    await clearDatabase();
  });

  afterAll(async () => {
    await closeDatabase();
  });

  it('should update order status', async () => {
    const response = await request(app)
      .patch(`/api/orders/${testOrder._id}`)
      .set('Cookie', [`token=${authToken}`])
      .send({ status: 'completed' })
      .expect(200);

    expect(response.body.order.status).toBe('completed');
    
    const updatedOrder = await Order.findById(testOrder._id);
    expect(updatedOrder.status).toBe('completed');
  });

  it('should not allow invalid status values', async () => {
    await request(app)
      .patch(`/api/orders/${testOrder._id}`)
      .set('Cookie', [`token=${authToken}`])
      .send({ status: 'invalid-status' })
      .expect(400);
  });

  it('should not allow status update by other users', async () => {
    const otherUserToken = jwt.sign({ userId: 'other123' }, process.env.JWT_SECRET || 'test-secret');
    await request(app)
      .patch(`/api/orders/${testOrder._id}`)
      .set('Cookie', [`token=${otherUserToken}`])
      .send({ status: 'completed' })
      .expect(403);
  });

  it('should handle cancellation properly', async () => {
    const response = await request(app)
      .patch(`/api/orders/${testOrder._id}`)
      .set('Cookie', [`token=${authToken}`])
      .send({ status: 'cancelled' })
      .expect(200);

    expect(response.body.order.status).toBe('cancelled');
    
    const updatedOrder = await Order.findById(testOrder._id);
    expect(updatedOrder.status).toBe('cancelled');
    expect(updatedOrder.cancelledAt).toBeDefined();
  });

  it('should allow deleting a cancelled order', async () => {
    // First cancel the order
    await request(app)
      .patch(`/api/orders/${testOrder._id}`)
      .set('Cookie', [`token=${authToken}`])
      .send({ status: 'cancelled' })
      .expect(200);

    // Then delete it
    await request(app)
      .delete(`/api/orders/${testOrder._id}`)
      .set('Cookie', [`token=${authToken}`])
      .expect(200);

    const found = await Order.findById(testOrder._id);
    expect(found).toBeNull();
  });
});
