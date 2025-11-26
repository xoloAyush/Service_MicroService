const mongoose = require('mongoose');
const { body, validationResult } = require('express-validator');

function validateResult(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
}

const validateAddItemToCart = [
  body('productId')
    .notEmpty().withMessage('Product ID is required')
    .bail()
    .custom(value => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        throw new Error('Product ID must be a valid Mongo ObjectId');
      }
      return true;
    }),

  body('qty')
    .isInt({ gt: 0 })
    .withMessage('Quantity must be an integer greater than 0'),

  validateResult
];

module.exports = { validateAddItemToCart };
