require('dotenv').config()

const app = require('./src/app')

const connectdb = require('./src/db/db')

connectdb()

app.listen(3002, ()=>{
    console.log("Cart service is running on port 3002")
})