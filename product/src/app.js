const express = require('express')
const cookieParser = require('cookie-parser')
const productRoutes = require('../src/routes/product.routes')

const app = express()

app.use(express.json())
app.use(cookieParser())

app.get('/', (req, res) => {
  res.status(200).json('Product Service is running');
});

app.use('/api/products', productRoutes)

module.exports = app