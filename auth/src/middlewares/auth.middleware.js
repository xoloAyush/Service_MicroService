// middleware/auth.js
const jwt = require('jsonwebtoken')
const User = require('../model/user.model')

async function authMiddleware(req, res, next) {
  // 1️⃣ Get token either from cookies or header
  let token = req.cookies?.token;
  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ message: "Unauthorized: No token provided" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 2️⃣ Fetch user from DB using decoded.id
    const user = await User.findById(decoded.id).select('-password'); 
    if (!user) {
      return res.status(401).json({ message: 'Unauthorized: User not found' });
    }

    // 3️⃣ Attach the real user to req.user
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Unauthorized: Invalid token" });
  }
}

module.exports = { authMiddleware };
