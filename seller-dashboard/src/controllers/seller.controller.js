const userModel = require('../model/user.model');
const productModel = require('../model/product.model');
const orderModel = require('../model/model');
const paymentModel = require('../model/payment.model');

/**
 * GET /api/seller/metrics
 * Returns sales (quantity), revenue, and topProducts for the authenticated seller.
 * Optional query params: from (ISO date), to (ISO date)
 */
async function getMetrics(req, res) {
    try {
        const seller = req.user;
        if (!seller) return res.status(401).json({ error: 'Unauthorized' });

        const sellerId = seller.id || seller._id || seller.userId || seller;

        // Parse optional date range
        const { from, to } = req.query;
        const matchDate = {};
        if (from) matchDate.$gte = new Date(from);
        if (to) matchDate.$lte = new Date(to);

        // Find seller products
        const products = await productModel.find({ seller: sellerId }).lean();
        const productIdStrings = products.map((p) => String(p._id));

        // If seller has no products return zeros
        if (!productIdStrings.length) {
            return res.json({ sales: 0, revenue: 0, topProducts: [] });
        }

        // Build aggregation pipeline to compute per-product totals
        const pipeline = [
            { $unwind: '$items' },
            { $match: { 'items.product': { $in: productIdStrings }, status: 'completed' } },
        ];

        if (from || to) {
            pipeline.push({ $match: { createdAt: matchDate } });
        }

        pipeline.push({
            $group: {
                _id: '$items.product',
                totalQuantity: { $sum: '$items.quantity' },
                revenue: { $sum: { $multiply: ['$items.price.amount', '$items.quantity'] } }
            }
        });

        // Sort by revenue desc and also compute totals
        pipeline.push({ $sort: { revenue: -1 } });

        const stats = await orderModel.aggregate(pipeline);

        const sales = stats.reduce((s, g) => s + (g.totalQuantity || 0), 0);
        const revenue = stats.reduce((s, g) => s + (g.revenue || 0), 0);

        // Attach product metadata (title, price) to top products
        const productMap = products.reduce((m, p) => {
            m[String(p._id)] = p;
            return m;
        }, {});

        const topProducts = stats.slice(0, 10).map((g) => ({
            productId: g._id,
            title: productMap[g._id]?.title || null,
            totalQuantity: g.totalQuantity,
            revenue: g.revenue
        }));

        return res.json({ sales, revenue, topProducts });
    } catch (err) {
        console.error('getMetrics error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
}

async function getOrders(req, res){
    try{
        const seller = req.user

        const products = await productModel.find({seller: seller.id}).lean()

        const productIdStrings = products.map(p => String(p._id))

        const orders = await orderModel.find({'items.product': {$in: productIdStrings}}).lean()
        return res.json({data: orders});


    }catch(err){
        return res.status(500).json({ error: 'Internal server error' });
    }
}

async function getProducts(req, res) {
    try{

        const seller = req.user

        const products = await productModel.find({seller: seller.id}).lean()

        return res.json({data: products});

    }catch(err){
        return res.status(500).json({ error: 'Internal server error' });
    }
}

module.exports = { getMetrics, getOrders , getProducts};