const cartModel = require('../models/cart.model')

async function addItemCart(req, res){
    const { productId, qty } = req.body
    // prefer req.user (set by auth middleware); fall back to global.user for tests
    const userId = req.user?. _id || req.user?.id || global.user?._id

    let cart = await cartModel.findOne({ user: userId })

    if(!cart){
        cart = new cartModel({ user: userId, items: [] })
    }

    const existingItemIndex = cart.items.findIndex(
        item => String(item.productId) === String(productId)
    )

    if(existingItemIndex >= 0){
        cart.items[existingItemIndex].quantity += qty
    }
    else{
        cart.items.push({ productId, quantity: qty})
    }

    await cart.save()

    res.status(200).json({ message: 'Item added to cart', cart })
}

async function patchItemCart(req, res) {
    const { productId } = req.params
    const { qty } = req.body
    const userId = req.user?._id || req.user?.id || global.user?._id

    let cart = await cartModel.findOne({ user: userId })
    if (!cart) {
        cart = new cartModel({ user: userId, items: [] })
    }

    const idx = cart.items.findIndex(i => String(i.productId) === String(productId))

    if (typeof qty !== 'number') {
        return res.status(400).json({ error: 'qty number required' })
    }

    if (qty <= 0) {
        if (idx >= 0) cart.items.splice(idx, 1)
    } else {
        if (idx >= 0) cart.items[idx].quantity = qty
        else cart.items.push({ productId, quantity: qty })
    }

    await cart.save()

    const totals = {
        itemCount: cart.items.length,
        totalQuantity: cart.items.reduce((s, it) => s + it.quantity, 0)
    }

    res.status(200).json({ items: cart.items, totals })
}


async function getCart(req, res) {
  try {
    const userId = req.user?._id || req.user?.id || global.user?._id;


    if (!userId) {
      return res.status(401).json({ message: "Unauthorized: No user ID found" });
    }

    let cart = await cartModel.findOne({ user: userId });

    if (!cart) {
      cart = new cartModel({ user: userId, items: [] });
      await cart.save();
    }

    res.status(200).json({
      _id: cart._id,
      user: cart.user,
      items: cart.items,
      totals: {
        itemCount: cart.items.length,
        totalQuantity: cart.items.reduce((sum, item) => sum + item.quantity, 0),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server Error", error: err.message });
  }
}


async function deleteItemCart(req, res) {
    const { productId } = req.params
    const userId = req.user?._id || req.user?.id || global.user?._id

    let cart = await cartModel.findOne({ user: userId })
    if (!cart) return res.status(200).json({ items: [], totals: { itemCount: 0, totalQuantity: 0 } })

    cart.items = cart.items.filter(i => String(i.productId) !== String(productId))
    await cart.save()

    const totals = {
        itemCount: cart.items.length,
        totalQuantity: cart.items.reduce((s, it) => s + it.quantity, 0)
    }

    res.status(200).json({ items: cart.items, totals })
}

async function clearCart(req, res) {
    const userId = req.user?._id || req.user?.id || global.user?._id
    await cartModel.findOneAndDelete({ user: userId })
    res.status(200).json({ items: [], totals: { itemCount: 0, totalQuantity: 0 } })
}

module.exports = {
        addItemCart,
        patchItemCart,
        deleteItemCart,
        clearCart,
        getCart
}

