const express = require('express');
const router = express.Router();
const multer = require('multer');

const { productCreateValidations } = require('../middlewares/product.validator');
const productController = require('../controllers/product.controller');
const { createAuthMiddleware } = require('../middlewares/auth.middleware');

const upload = multer({ storage: multer.memoryStorage() });

// POST /api/products
router.post(
  '/',
  createAuthMiddleware(['admin', 'seller','user']),   // ✅ require admin or seller
  upload.array('images', 5),                   // ✅ upload first
  productCreateValidations,                    // ✅ then validate form fields
  productController.createProduct
);

// GET /api/products
router.get('/', productController.getProducts)
// seller-specific list must be declared before the param route so it isn't captured as :id
router.get('/seller', createAuthMiddleware(['seller']), productController.getProductsBySeller)
router.get('/:id', productController.getProductsByid)
router.patch('/:id', createAuthMiddleware(['seller']), productController.updateProduct)
router.delete('/:id', createAuthMiddleware(['seller']), productController.deleteProduct)

module.exports = router;
