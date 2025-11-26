const { body, validationResult } = require('express-validator');

const responseWithValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: errors.array()
    });
  }
  next();
};

const createOrderValidations = [
  body('shippingAddress')
    .exists().withMessage('Shipping address is required')
    .isObject().withMessage('Shipping address must be an object'),

  body('shippingAddress.street')
    .isString().notEmpty().withMessage('Street is required'),

  body('shippingAddress.city')
    .isString().notEmpty().withMessage('City is required'),

  body('shippingAddress.state')
    .isString().notEmpty().withMessage('State is required'),

  body('shippingAddress.country')
    .isString().notEmpty().withMessage('Country is required'),

  body('shippingAddress.pincode')
    .isString().matches(/^\d{6}$/).withMessage('Pincode must be a 6-digit number'),

  responseWithValidationErrors
];

module.exports = {
  createOrderValidations
};
