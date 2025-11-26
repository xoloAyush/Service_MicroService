

const mongoose = require('mongoose')


// ✅ A single address object
const addressSchema = new mongoose.Schema({
  street: String,
  city: String,
  state: String,
  pincode: String,
  country: String,
  isDefault: { type: Boolean, default: false }
})

// ✅ User schema directly stores array of addresses
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  email:    { type: String, required: true, unique: true },
  password: { type: String, select: false },
  fullName: {
    firstName: { type: String, required: true },
    lastName:  { type: String, required: true }
  },
  role: {
    type: String,
    enum: ['user', 'seller'],
    default: 'user'
  },
  addresses: [addressSchema]   // 👈 directly array of addresses
})

const userModel = mongoose.model('User', userSchema)
module.exports = userModel
