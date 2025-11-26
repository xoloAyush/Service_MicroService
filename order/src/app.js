const express = require('express')
const cookieParser = require('cookie-parser')
const app = express()

// Middleware
app.use(express.json())
app.use(cookieParser())

app.get('/', (req, res) => {
  res.status(200).json('Order Service is running');
});

// Routes
const orderRoutes = require('./routes/order.routes')
app.use('/api/orders', orderRoutes)

module.exports = app