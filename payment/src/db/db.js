const mongoose = require('mongoose')

async function connectDB() {
    try{
        await mongoose.connect(process.env.MONGODB_URI)

        .then(()=>{
            console.log('Payment Service connected to DB');
        })
    }
    catch(err){
        console.error('Database connection error:', err);
    }
}
module.exports = connectDB;