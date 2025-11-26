// Simple product service. In production this would call Product Service over HTTP.
// Tests should mock getProduct and optionally reserveStock.

async function getProduct(productId) {
  // default stub: product with price 10 and plenty of stock
  return { id: productId, price: 10, stock: 100 }
}

async function reserveStock(productId, qty) {
  // noop for now
  return true
}

module.exports = { getProduct, reserveStock }
