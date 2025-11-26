const { body, validationResult } = require('express-validator')

const productCreateValidations = [
  body('title')
    .isString().withMessage('Title must be a string')
    .notEmpty().withMessage('Title is required')
    .trim(),

  body('description')
    .isString().withMessage('Description must be a string')
    .notEmpty().withMessage('Description is required')
    .trim(),

  // support form fields price[amount] or JSON price.amount
  body('price[amount]')
    .optional()
    .isNumeric().withMessage('price.amount must be a number'),

  body('price.amount')
    .optional()
    .isNumeric().withMessage('price.amount must be a number'),

  body('price[currency]')
    .optional()
    .isIn(['USD', 'INR']).withMessage('price.currency must be USD or INR'),

  body('price.currency')
    .optional()
    .isIn(['USD', 'INR']).withMessage('price.currency must be USD or INR'),

  body('seller')
    .notEmpty().withMessage('Seller is required')
    .isMongoId().withMessage('Seller must be a valid mongo id'),

  // final handler to collect errors
  (req, res, next) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() })
    }
    next()
  }
]

module.exports = { productCreateValidations }
