
const express = require('express')

const app = express()
const cookieParser = require('cookie-parser')

const {connect} = require('./broker/broker')

app.use(express.json())
app.use(cookieParser())

connect();
// mount auth routes

app.get('/', (req, res) => {
  res.status(200).json('Auth Service is running');
});

const authRouter = require('./routes/auth')
app.use('/api/auth', authRouter)

module.exports = app