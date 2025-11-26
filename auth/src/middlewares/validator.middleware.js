const { body, validationResult } = require('express-validator')

const responseWithValidationErrors = (req, res, next) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: errors.array()
    })
  }
  next()
}

const registerUserValidatons = [
  body('username')
    .isString().withMessage('Username must be a string')
    .isLength({ min: 3 }).withMessage('Username must be at least 3 characters long')
    .trim(),

  body('email')
    .isEmail().withMessage('Invalid email address'),

  body('password')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters long'),

  body('fullName.firstName')
    .isString().notEmpty().withMessage('firstName is required'),

  body('fullName.lastName')
    .isString().notEmpty().withMessage('lastName is required'),

  body('role')
    .optional()
    .isIn(['user', 'seller']).withMessage('Role must be either user or seller'),

  responseWithValidationErrors
]

// ✅ Allow either email OR username
const loginUserValidations = [
  // password always required
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),

  // at least one of username or email required
  body()
    .custom((value, { req }) => {
      if (!req.body.username && !req.body.email) {
        throw new Error('Either email or username is required')
      }
      return true
    }),

  // optional email
  body('email')
    .optional()
    .isEmail()
    .withMessage('Invalid email address'),

  // optional username
  body('username')
    .optional()
    .isString()
    .withMessage('Username must be a string'),

  // always last
  responseWithValidationErrors
]

const addUserAddressValidations = [

  body('street')
  .isString().notEmpty().withMessage('Street is required'),

  body('city')
  .isString().notEmpty().withMessage('City is required'),

  body('state')
  .isString().notEmpty().withMessage('State is required'),
  body('country')
  .isString().notEmpty().withMessage('Country is required'),  
  body('pincode')
  .isString().matches(/^\d{6}$/).withMessage('Pincode must be a 6-digit number'),
  body('phone')
  .isString().matches(/^\d{10}$/).withMessage('Phone must be a 10-digit number'),
  body('isDefault')
  .optional()
  .isBoolean().withMessage('isDefault must be a boolean'),

  responseWithValidationErrors
]
module.exports = {
  registerUserValidatons,
  loginUserValidations,
  addUserAddressValidations
}
