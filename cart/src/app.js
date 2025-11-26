const express = require('express')

const app = express()
app.use(express.json())

const cookieParser = require('cookie-parser')
app.use(cookieParser());

app.get('/', (req, res) => {
  res.status(200).json('Cart Service is running');
});

// mount cart routes
const cartRoutes = require('./routes/cart.routes')
app.use('/api/cart', cartRoutes)

module.exports = app