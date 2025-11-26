const { tool } =  require("@langchain/core/tools")
const {z} = require('zod')
const axios = require('axios')

const searchProduct = tool(async ({ input, token }) => {
  console.log("🔍 search query:", input);

  const response = await axios.get(`http://localhost:3001/api/products?q=${input}`, {
    headers: {
      'Content-Type': 'application/json',
      'Cookie': `token=${token}`
    },
    withCredentials: true,
  });

  return JSON.stringify(response.data);
}, {
  name: 'searchProduct',
  description: 'Search for products based on a query',
  inputSchema: z.object({
    input: z.string().describe('The search term to look for products.')
  })
});


const addProductToCart = tool(async({productId, qty, token})=>{
    const response = await axios.post('http://localhost:3002/api/cart/items',{
        productId,
        qty
    
    },{
    headers:{
        'Content-Type': 'application/json',
        'Cookie': `token=${token}`
    },
    withCredentials: true,
    })
    return JSON.stringify(response.data)
},{
    name: 'addProductToCart',
    description: 'Add a product to the user\'s cart',
    schema: z.object({
        productId: z.string().describe('The ID of the product to add to the cart.'),
        qty: z.number().describe('The quantity of the product to add.'),
        // token: z.string().describe('The user authentication token.')
    })

})

module.exports = {searchProduct, addProductToCart}

