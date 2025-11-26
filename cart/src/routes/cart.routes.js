const express = require('express')
const router = express.Router()

// ✅ correct import
const { createAuthMiddleware } = require('../middlewares/auth.middleware')

const cartController = require('../controllers/cart.controller')
const validation = require('../middlewares/cart.validator')

router.post(
  '/items',
  validation.validateAddItemToCart,
  createAuthMiddleware(['user']),
  cartController.addItemCart
)
router.patch('/items/:productId', createAuthMiddleware(['user']), cartController.patchItemCart)

router.delete('/items/:productId', createAuthMiddleware(['user']), cartController.deleteItemCart)

router.delete('/', createAuthMiddleware(['user']), cartController.clearCart)

router.get(
  '/',
  createAuthMiddleware(['user']),
  cartController.getCart
)

module.exports = router
