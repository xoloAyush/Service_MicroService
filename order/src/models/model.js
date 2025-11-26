const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema({
    street: String,
    city: String,
    state: String,
    pincode: String,
    country: String,
})

const orderSchema = new mongoose.Schema({
    user: {
        type: String,
        required: true
    },

    items: [{
        product: {
            type: String,
            required: true
        },
        
        quantity: {
            type: Number,
            required: true,
            min: 1
        },
        price: {
            amount: {
                type: Number,
                required: true
            },
            currency: {
                type: String,
                required: true,
                default: 'INR'
            }
        }
        // price: {
        //     amount:{
        //         type: Number,
        //         required: true
        //     },
        // currency: {
        //         type: String,
        //         required: true
        //     }
        // },
    }],

    status: {
        type: String,
        required: true,
        enum: ['pending', 'processing', 'completed', 'cancelled'],
        default: 'pending'
    },
   

    totalPrice: {
        amount: {
            type: Number,
            required: false
        },
        currency: {
            type: String,
            required: false
        }
    },

    // subtotal: {
    //     type: Number,
    //     required: false
    // },

    // tax: {
    //     type: Number,
    //     required: false
    // },

    // shipping: {
    //     type: Number,
    //     required: false
    // },

    // total: {
    //     type: Number,
    //     required: false
    // },

    // inventoryReserved: {
    //     type: Boolean,
    //     default: false
    // },

    // cancelledAt: {
    //     type: Date,
    //     required: false
    // },


    shippingAddress: {
        type: addressSchema,
        required: false
    }
}, { 
    timestamps: true,
    
});

module.exports = mongoose.model('order', orderSchema);