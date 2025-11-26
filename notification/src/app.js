const express = require('express');

const {connect, subscribeToQueue} = require('./broker/broker');

const setListeners = require('./broker/listeners');

const app = express(); 

connect().then(()=>{
    setListeners()
})

app.get('/', async (req, res) => {

    res.send('Notification Service is running');
})



module.exports = app;