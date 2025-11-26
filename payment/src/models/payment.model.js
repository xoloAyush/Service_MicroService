const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({

    order: { type: mongoose.Schema.Types.ObjectId, required: true},
    paymentId: { type: String }, // ye Razorpay ka payment id hoga

    razorpayOrderId: { type: String, required: true },
    signature: { type: String},

    status: { type: String, enum: ['created', 'paid', 'failed'], default: 'created' },

    // createdAt: { type: Date, default: Date.now }
    user:{ type: mongoose.Schema.Types.ObjectId, required: true },

    price:{
        amount: { type: Number, required: true },
        currency: { type: String, required: true,
            default: 'INR',
            enum: ['INR', 'USD']
         }
    }
},
{ timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);