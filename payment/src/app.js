const express = require('express');
const app = express();
const cookieParser = require('cookie-parser');

app.use(cookieParser());

app.use(express.json());

app.get('/', (req, res) => {
  res.status(200).json('Payment Service is running');
});

const paymentRoutes = require('./routes/payment.routes');
app.use('/api/payments', paymentRoutes);

module.exports = app;