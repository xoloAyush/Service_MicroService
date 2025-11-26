const {subscribeToQueue} = require('../broker/broker');
const productModel = require('../model/product.model');
const userModel = require('../model/user.model')
const orderModel = require('../model/model');

module.exports = async function(){
    
    subscribeToQueue('AUTH_SELLER_DASHBOARD.USER_CREATED',async(user)=>{

        await userModel.create(user);
    })

    subscribeToQueue('PRODUCT-SELLER_DASHBOARD.PRODUCT_CREATED', async (product)=>{
        
        await productModel.create(product);
    })

    subscribeToQueue('ORDER_SELLER_DASHBOARD.ORDER_CREATED', async(order)=>{
        await orderModel.create(order);
    })

    subscribeToQueue('PAYMENT_SELLER_DASHBOARD.PAYMENT_CREATED', async(payment)=>{
        await paymentModel.create(payment)
    })

    subscribeToQueue('PAYMENT_SELLER_DASHBOARD.PAYMENT_VERIFIED', async(payment)=>{
        await paymentModel.findOneAndUpdate({ orderId: payment.orderId})
    })

}