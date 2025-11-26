const orderModel = require('../models/model');
const mongoose = require('mongoose');

const {publishToQueue} = require('../broker/broker')
;
// Create a new order
async function createOrder(req, res) {
  try {
    const token = req.cookies?.token;

    const cartResponse = await fetch('http://localhost:3002/api/cart', {
      headers: {
        'Content-Type': 'application/json',
        'Cookie': `token=${token}`
      },
      credentials: 'include'
    });

    if (!cartResponse.ok) {
      console.error('Cart service responded with:', cartResponse.status, cartResponse.statusText);
      return res.status(cartResponse.status).json({ error: 'Failed to fetch cart' });
    }

    const cartData = await cartResponse.json();
    console.log('Cart response:', cartData.items);

    // Fetch product details for each cart item
    const products = await Promise.all(
      cartData.items.map(async (item) => {
        const productResponse = await fetch(`http://localhost:3001/api/products/${item.productId}`, {
          headers: { 
            'Content-Type': 'application/json',
            'Cookie': `token=${token}`
          },
          credentials: 'include'
        });

        if (!productResponse.ok) {
          throw new Error(`Failed to fetch product ${item.productId}`);
        }
        const productData = await productResponse.json();

        console.log('Product data:', productData);

        return productData.product
        
      })
    );

    let priceAmount = 0

    const orderItems = cartData.items.map((item, index)=>{
        const product = products.find(p => String(p._id) === String(item.productId));
        // const product = products.find(p => String(p._id) === String(item.productId));


        if (!product || !product.price) {
    throw new Error(`Product or price not found for productId: ${item.productId}`);
  }

       if(product.inStock < item.quantity){
        throw new Error(`Product ${product.title} is out of stock or does not have enough stock.`);
       }

        const itemTotal = product.price.amount * item.quantity
        priceAmount += itemTotal

        return{
            product: item.productId,
            quantity: item.quantity,
            price:{
                amount: itemTotal,
                currency: product.price.currency
            }
        }
    })

    console.log('Total price amount:', priceAmount);
    console.log('Order items:', orderItems);

    const order = await orderModel.create({
      user: cartData.user,
      items: orderItems,
      totalPrice: {
        amount: priceAmount,
        currency: 'INR' // Assuming USD, adjust as necessary
      },
      shippingAddress: req.body.shippingAddress
    })

    publishToQueue('ORDER_SELLER_DASHBOARD.ORDER_CREATED', order)

    res.status(200).json({ message: 'Ordered successfully', cart: cartData, products,order });

  } catch (error) {
    console.error('Create order error:', error.message);
    res.status(500).json({ error: 'Internal server error' });
  }
}

// Get all orders for user
async function getOrders(req, res) {
    try {
        const orders = await orderModel.find({ userId: req.user.userId });
        res.json({ orders });
    } catch (error) {
        console.error('Get orders error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

// Get specific order by ID
async function getOrderById(req, res) {
    try {
        const { id } = req.params;

        // Validate MongoDB ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: 'Invalid order ID' });
        }

        const order = await orderModel.findById(id);

        // Check if order exists
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }

        // Check authorization
        if (String(order.user) !== String(req.user.id)){
            return res.status(403).json({ error: 'Not authorized to access this order' });
        }

        res.json({ order });
    } catch (error) {
        console.error('Get order by ID error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

// Update order status
async function updateOrder(req, res) {
    try {
        const { id } = req.params;
        const { status } = req.body;

        // Validate MongoDB ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: 'Invalid order ID' });
        }

        // Validate status
        const validStatuses = ['pending', 'processing', 'completed', 'cancelled'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ error: 'Invalid status' });
        }

        const order = await orderModel.findById(id);

        // Check if order exists
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }

        // Check authorization
        if (String(order.user) !== String(req.user.id)) {
            return res.status(403).json({ error: 'Not authorized to modify this order' });
        }

        // Update order
        const updates = { status };
        if (status === 'cancelled') {
            updates.cancelledAt = new Date();
        }

        const updatedOrder = await orderModel.findByIdAndUpdate(
            id,
            updates,
            { new: true }
        );

        res.json({ order: updatedOrder });
    } catch (error) {
        console.error('Update order error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

// Delete an order if it's cancelled and belongs to the requesting user
async function deleteOrder(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid order ID' });
    }

    const order = await orderModel.findById(id);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    // Support both stored shapes
    const owner = order.user;
    if (String(owner) !== String(req.user.id)) {
      return res.status(403).json({ error: 'Not authorized to delete this order' });
    }

    if (order.status !== 'cancelled') {
      return res.status(400).json({ error: 'Only cancelled orders can be deleted' });
    }

    await orderModel.deleteOne({ _id: id });
    return res.status(200).json({ message: 'Order deleted' });
  } catch (err) {
    console.error('deleteOrder error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

module.exports = {
    createOrder,
  deleteOrder,
    getOrders,
    getOrderById,
    updateOrder
};