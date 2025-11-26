const mongoose = require('mongoose')

function connectDB(){
    mongoose.connect(process.env.MONGOOSE_URI)
    .then(()=>{
        console.log("DB is connected")
    })
    .catch((error)=>{
        console.log(error,"")
    })
}

module.exports = connectDB