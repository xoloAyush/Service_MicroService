const mongoose = require('mongoose');

async function connectDB() {
    try{
        await mongoose.connect(process.env.MONGOOSE_URI)
        .then(() => console.log('✅ Connected to MongoDB'))
    }
        catch(err)  {
            console.error('❌ MongoDB connection error:', err);
            // process.exit(1);
        }
    
}

module.exports = connectDB;