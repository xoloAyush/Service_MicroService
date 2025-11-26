const express = require('express');

const router = express.Router();

const createPayment = require('../controllers/payment.controller');
const { createAuthMiddleware } = require('../middlewares/auth.middleware');

router.post(
  '/create/:orderId',
  createAuthMiddleware(['user']), // only authenticated users with 'user' role can create payments
  createPayment.createPayment
);

router.post('/verify/:paymentId',createAuthMiddleware(['user']), createPayment.verifyPayment)

module.exports = router;