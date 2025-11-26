const mongoose = require('mongoose')

async function connectdb(){

    try{
        await mongoose.connect(process.env.MONGOOSE_URI)

        console.log("Connected to the database")

    }catch(err){
        console.error("error", err)
    }
}

module.exports = connectdb