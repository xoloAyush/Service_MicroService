const jwt = require('jsonwebtoken');

function createAuthMiddleware(roles = ['user']) {
  return function authMiddleware(req, res, next) {
     const token =
      req.cookies?.token || req.headers?.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ message: 'Unauthorized: No token provided' });
    }

    try {
      const secret = process.env.JWT_SECRET || 'test-secret';
      const decoded = jwt.verify(token, secret);

      // Store the decoded token in the request
      req.user = decoded;

      next();
    } catch (err) {
      return res.status(401).json({ message: 'Unauthorized: Invalid token' });
    }
  };
}

// ✅ helper for tests
function generateTestToken(payload = { id: 'testUser', role: 'seller' }) {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });
}

module.exports = { createAuthMiddleware, generateTestToken };
