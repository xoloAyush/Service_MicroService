const productModel = require('../models/product.model');
const mongoose = require('mongoose');
const fs = require('fs');
const {v4: uuidv4} = require('uuid')

const { publishToQueue } = require('../broker/broker');

async function uploadFileBuffer(file, folder = '/microservice_products') {
  // Lazy-require ImageKit so controllers that don't upload (e.g. GET) don't need env vars
  const ImageKit = require('imagekit');
  const imageKit = new ImageKit({
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT
  });

  // Works with multer memoryStorage
  return await imageKit.upload({
    file: file.buffer,       // file buffer from multer
    fileName: "Microservice",
    folder: folder           // folder in ImageKit
  });
}

async function createProduct(req, res) {
  try {
    const { title, description, seller } = req.body;

    const priceAmount =
      req.body['price[amount]'] || (req.body.price && req.body.price.amount);

    const priceCurrency =
      req.body['price[currency]'] ||
      (req.body.price && req.body.price.currency) ||
      'USD';

    // Basic validation
    if (!title || !description || !priceAmount || !seller) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const amount = Number(priceAmount);
    if (Number.isNaN(amount)) {
      return res.status(400).json({ message: 'Invalid price amount' });
    }

    // const images = [];
    // const files = req.files || [];

    // for (const file of files) {
    //   const uploaded = await uploadFileBuffer(file);
    //   images.push({
    //     url: uploaded.url,
    //     thumbnail: uploaded.thumbnailUrl || uploaded.url,
    //     id: uploaded.fileId
    //   });
    // }  YE EK EK KARKE LOAD HO RHA THA  
    // NEECHE WALA SATH MEIN HOTA HAI

    const files = req.files || [];

const images = await Promise.all(
  files.map(async (file) => {
    const uploaded = await uploadFileBuffer(file,'/microservice_products'); // upload each file
    return {
      url: uploaded.url,
      thumbnail: uploaded.thumbnailUrl || uploaded.url,
      id: uploaded.fileId
    };
  })
);

    const product = new productModel({
      title,
      description,
      price: { amount, currency: priceCurrency },
      seller,
      images
    });

    await product.save();

    await publishToQueue('PRODUCT-SELLER_DASHBOARD.PRODUCT_CREATED', product);

    await publishToQueue('PRODUCT_NOTIFICATION.PRODUCT_CREATED', {
      email: req.user.email,
      productId: product._id,
      sellerId: seller,
      username: req.user.username,
    })

    return res.status(201).json({ product });
  } catch (err) {
    console.error('createProduct error:', err);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function getProducts(req, res) {
  try {
    const { q, minprice, maxprice, skip = 0, limit = 20 } = req.query;
    const filter = {};  // ✅ define filter object

    // ✅ text search
    if (q) {
      filter.$text = { $search: q };
    }

    // ✅ price range
    if (minprice || maxprice) {
      filter['price.amount'] = {};
      if (minprice) filter['price.amount'].$gte = Number(minprice);
      if (maxprice) filter['price.amount'].$lte = Number(maxprice);
    }

    const products = await productModel
      .find(filter)
      .skip(Number(skip))
      .limit(Math.min(Number(limit), 20));

    return res.status(200).json({ data: products });

  } catch (err) {
    console.error('getProducts error:', err);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function getProductsBySeller(req, res) {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ message: 'Unauthorized' });
    if (user.role !== 'seller') return res.status(403).json({ message: 'Forbidden' });

    const { skip = 0, limit = 20 } = req.query;
    const products = await productModel.find({ seller: user.id }).skip(Number(skip)).limit(Math.min(Number(limit), 50));
    return res.status(200).json({ data: products });
  } catch (err) {
    console.error('getProductsBySeller error', err);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function getProductsByid(req, res){
  const { id } = req.params

  // validate ObjectId
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid product id' })
  }

  const product = await productModel.findById(id)

  if(!product){
    return res.status(404).json({
      message: "Product not found"
    })
  }

  return res.status(200).json({
    product: product
  })
}

async function updateProduct(req, res) {
  try {
    const { id } = req.params;

    // validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid product id' });
    }

    const product = await productModel.findById({
      _id: id,
      seller : req.user.id
    })
    if (!product) return res.status(404).json({ message: 'Product not found' });

    // auth: ensure user is present
    const user = req.user;
    if (!user) return res.status(401).json({ message: 'Unauthorized' });

    // only seller who owns the product may update
    if (user.role !== 'seller' || product.seller.toString() !== String(user.id)) {
      return res.status(403).json({ message: 'Forbidden: not product owner' });
    }

    // validate payload: price.amount if present must be positive
    if (req.body.price && typeof req.body.price.amount !== 'undefined') {
      const amt = Number(req.body.price.amount);
      if (Number.isNaN(amt) || amt <= 0) {
        return res.status(400).json({ message: 'Invalid price amount' });
      }
      product.price.amount = amt;
    }

    if (req.body.title) product.title = req.body.title;
    if (req.body.description) product.description = req.body.description;
    if (req.body.price && req.body.price.currency) product.price.currency = req.body.price.currency;

    await product.save();
    return res.status(200).json({ product });
  } catch (err) {
    console.error('updateProduct error', err);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function deleteProduct(req, res) {
  try {
    const { id } = req.params;

    // validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid product id' });
    }

    const product = await productModel.findById(id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    // auth: ensure user is present
    const user = req.user;
    if (!user) return res.status(401).json({ message: 'Unauthorized' });

    // only seller who owns the product may delete
    if (user.role !== 'seller' || product.seller.toString() !== String(user.id)) {
      return res.status(403).json({ message: 'Forbidden: not product owner' });
    }

    await product.deleteOne();
    return res.status(200).json({ message: 'Product deleted' });
  } catch (err) {
    console.error('deleteProduct error', err);
    return res.status(500).json({ message: 'Internal server error' });
  }
}


module.exports = { createProduct, getProducts, getProductsBySeller, getProductsByid, updateProduct, deleteProduct };
