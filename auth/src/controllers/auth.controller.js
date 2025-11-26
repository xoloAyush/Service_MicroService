const userModel = require('../model/user.model')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { validationResult } = require('express-validator') // ✅ add this
const { get } = require('mongoose')

const redis = require('../db/redis')

const {publishToQueue} = require('../broker/broker');

async function registerUser(req, res) {
  try {
    // ✅ Check for validation errors first
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      })
    }

    // ✅ destructure body after validation passes
    const {
      username,
      email,
      password,
      fullName: { firstName, lastName },
      role
    } = req.body

    // ✅ Duplicate user check
    const isUserAlreadyExists = await userModel.findOne({
      $or: [{ username }, { email }]
    })

    if (isUserAlreadyExists) {
      return res.status(409).json({
        message: 'Username or email already exists'
      })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const user = await userModel.create({
      username,
      email,
      password: hashedPassword,
      fullName: { firstName, lastName },
      role: role || 'user' // default to 'user' if not provided
    })

    await Promise.all([
       publishToQueue('AUTH-NOTIFICATION.USER_CREATED', {

      id: user._id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
   
    }),
    
    publishToQueue('AUTH_SELLER_DASHBOARD.USER_CREATED', user)

  ])

    const token = jwt.sign(
      {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role
      },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    )

    res.cookie('token', token, {
      httpOnly: true,
      secure: true,
      maxAge: 60 * 60 * 1000 * 24
    })

    res.status(201).json({
      message: 'User registered successfully',
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        addresses: user.addresses
      }
    })
  } catch (err) {
    console.error('Error in registerUser:', err)
    res.status(500).json({
      message: 'Internal server error'
    })
  }
}


async function loginUser(req, res) {
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      })
    }

    const { username, email, password } = req.body
    const loginIdentifier = email || username

    if (!loginIdentifier || !password) {
      return res.status(400).json({ message: 'Email/Username and password required' })
    }

    // ✅ Apply select('+password') here on the query
    const user = await userModel
      .findOne({
        $or: [{ email: loginIdentifier }, { username: loginIdentifier }]
      })
      .select('+password') // <--- MUST be here

    if (!user || !user.password) {
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    // ✅ Now compare password safely
    const isMatch = await bcrypt.compare(password, user.password)
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid password' })
    }

    const token = jwt.sign(
      { id: user._id, username: user.username, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    )

    res.cookie('token', token, {
      httpOnly: true,
      secure: false, // false for local dev
      maxAge: 60 * 60 * 1000 * 24
    })

    res.status(200).json({
      message: 'Login successful',
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        addresses: user.addresses
      },
      // token
    })
  } catch (err) {
    console.error('Error in loginUser:', err)
    res.status(500).json({ message: 'Internal server error' })
  }
}


// controllers/authController.js
async function getCurrentUser(req, res) {
  const userObj = req.user.toObject();
  userObj.id = userObj._id;
  delete userObj._id;

  res.status(200).json({
    message: 'User profile fetched successfully',
    user: userObj
  });
}

async function logoutUser(req, res) {
  const token = req.cookies.token

  if(token){
    await redis.set(`blacklist_${token}`, 'true', 'EX', 60 * 60 * 24) // 1 day
  }

  res.clearCookie('token',{
    httpOnly: true,
    secure: true,
  })

  return res.status(200).json({ message: 'Logged out successfully' })
}

async function getUserAddresses(req, res) {
  try {
    const id = req.user._id
    const user = await userModel.findById(id).select('addresses')

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      })
    }

    // ✅ send only addresses
    return res.status(200).json({ addresses: user.addresses })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Server error' })
  }
}

async function addUserAddress(req, res) {

  const id = req.user._id
  const { street, city, state, country, pincode, phone, isDefault } = req.body

  const user = await userModel.findOneAndUpdate({_id: id}, {
    $push:{
      addresses: { street, city, state, country, pincode, phone, isDefault }
    }
  }, { new: true }) 

  if(!user){
    return res.status(404).json({ message: 'User not found' })
  }

 return res.status(201).json({ 
  message: 'Address added successfully',
  addresses: [user.addresses[user.addresses.length - 1]] // ✅ wrap in array
})

}

async function deleteUserAddress(req, res) {
  const id = req.user._id;
  const { addressId } = req.params;

  // 1. Use $pull with a condition that only matches if the address exists
  const result = await userModel.updateOne(
    { _id: id, 'addresses._id': addressId }, // must have this address

    { $pull: { addresses: { _id: addressId } } }
  );

  // 2. If nothing matched, the user or address wasn’t found
  if (result.matchedCount === 0) {
    return res.status(404).json({ message: 'User or Address not found' });
  }

  // 3. Fetch updated user after deletion
  const user = await userModel.findById(id);

  return res.status(200).json({
    message: 'Address removed',
    addresses: user.addresses
  });
}



module.exports = { registerUser,
  loginUser, getCurrentUser, logoutUser , getUserAddresses, addUserAddress, deleteUserAddress}
