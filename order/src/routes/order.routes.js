const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const orderController = require('../controllers/order.controller');
const router = express.Router();

const { createOrderValidations } = require('../middlewares/validation.middleware');
// Create new order
router.post(
    '/',
    authMiddleware.createAuthMiddleware(['user']),
    createOrderValidations,
    orderController.createOrder
);

// Get all orders for user
router.get(
    '/',
    authMiddleware.createAuthMiddleware(['user']),
    orderController.getOrders
);

// Get specific order by ID
router.get(
    '/:id',
    authMiddleware.createAuthMiddleware(['user','admin']),
    orderController.getOrderById
);

// Update order status
router.patch(
    '/:id',
    authMiddleware.createAuthMiddleware(['user']),
    orderController.updateOrder
);

// Delete an order (only allowed if cancelled)
router.delete(
    '/:id',
    authMiddleware.createAuthMiddleware(['user']),
    orderController.deleteOrder
);

module.exports = router;