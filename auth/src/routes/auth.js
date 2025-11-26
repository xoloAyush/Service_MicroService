const express = require('express')
const router = express.Router()
const { registerUserValidatons, loginUserValidations, addUserAddressValidations  } = require('../middlewares/validator.middleware')

const { registerUser, loginUser, getCurrentUser, logoutUser, getUserAddresses, addUserAddress, deleteUserAddress } = require('../controllers/auth.controller')

const { authMiddleware } = require('../middlewares/auth.middleware')

// POST /auth/register
router.post('/register', registerUserValidatons, registerUser)

router.post('/login', loginUserValidations, loginUser)

router.get('/me',authMiddleware ,getCurrentUser)

router.get('/logout', logoutUser)

router.get('/users/me/addresses', authMiddleware, getUserAddresses)

router.post('/users/me/addresses', addUserAddressValidations, authMiddleware, addUserAddress)

router.delete('/users/me/addresses/:addressId', authMiddleware, deleteUserAddress)

module.exports = router
