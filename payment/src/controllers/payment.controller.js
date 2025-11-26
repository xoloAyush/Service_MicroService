const paymentModel = require('../models/payment.model');
const axios = require('axios');

require('dotenv').config();
const Razorpay = require('razorpay');

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const {publishToQueue} = require('../broker/broker');

async function createPayment(req, res) {
    const token = req.cookies?.token;

    try{
        const orderId = req.params.orderId

        const paymentResponse = await axios.get('http://localhost:3003/api/orders/' + orderId, {
      headers: {
        'Content-Type': 'application/json',
        'Cookie': `token=${token}`
      },
      withCredentials: true, // same as `credentials: 'include'`
    });

    // const paymentData = await paymentResponse.json();
    // console.log(paymentResponse.data.order.totalPrice)

    const price = paymentResponse.data.order.totalPrice
    // difference backend video 24 - razorpay

    const order = await razorpay.orders.create(price);

    const payment = await paymentModel.create({
      order: orderId,
      razorpayOrderId: order.id,
      user: req.user.id,
      price: {
        amount: order.amount,
        currency: order.currency
      }
    })

    await publishToQueue('PAYMENT_SELLER_DASHBOARD.PAYMENT_CREATED', payment)

    await publishToQueue('PAYMENT_NOTIFICATION.PAYMENT_INITIATED',{
      email: req.user.email,
      orderId: orderId,
      amount: order.amount,
      currency: order.currency,
      // fullName: req.user.fullName,
      username: req.user.username,
    }

    )

    return res.status(201).json({
        message: 'Payment created successfully',
        payment: payment,
    })
    }
    catch(err){
        console.error('Error creating payment:', err);
        res.status(500).json({ message: 'Internal server error' });
    }
}

async function verifyPayment(req, res) {
  const { razorpayOrderId, paymentId, signature } = req.body;

  const secret = process.env.RAZORPAY_KEY_SECRET;

  try{
    const { validatePaymentVerification } = require('../node_modules/razorpay/dist/utils/razorpay-utils.js')

    const isValid = validatePaymentVerification({
      order_id: razorpayOrderId,
      payment_id: paymentId,
    }, signature, secret);

    if(!isValid){
      return res.status(400).json({ message: 'Invalid payment signature' });
    }
    
    const payment = await paymentModel.findOne({ razorpayOrderId, status: 'PENDING' });

    if(!payment){
      return res.status(404).json({ message: 'Payment not found or already processed' });
    }

    payment.paymentId = paymentId;
    payment.signature = signature;
    payment.status = 'COMPLETED';

    await payment.save();

    await publishToQueue('PAYMENT_NOTIFICATION.PAYMENT_COMPLETED', { 
      email: req.user.email,
      orderId: payment.order,
      paymentId: payment.paymentId,
      amount: payment.price.amount ,
      // /100,
      currency: payment.price.currency,
    });

    await publishToQueue('PAYMENT_SELLER_DASHBOARD.PAYMENT_VERIFIED', payment)

    res.status(200).json({ message: 'Payment verified successfully', payment });
    

  }catch(err){
    console.error('Error verifying payment:', err);
 
    await publishToQueue('PAYMENT_NOTIFICATION.PAYMENT_COMPLETED', { 
      email: req.user.email,
      paymentId: paymentId,
      orderId: razorpayOrderId,
      fullName: req.user.fullName,
    })

    res.status(500).json({ message: 'Internal server error' });

  }
}

module.exports = {
    createPayment,
    verifyPayment
};