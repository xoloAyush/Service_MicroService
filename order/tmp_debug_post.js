const request = require('supertest');
const app = require('./src/app');
const jwt = require('jsonwebtoken');

(async () => {
  const authToken = jwt.sign({ userId: 'user123', role: 'user' }, process.env.JWT_SECRET || 'test-secret');
  const mockCart = {
    items: [
      { productId: '123', name: 'Test Product', price: 29.99, quantity: 2 }
    ],
    subtotal: 59.98
  };

  const res = await request(app)
    .post('/api/orders')
    .set('Cookie', [`token=${authToken}`])
    .send({ cart: mockCart });

  console.log('STATUS', res.status);
  console.log('BODY', res.body);
})();