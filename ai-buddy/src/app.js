const express = require('express');
const app = express();

app.get('/', (req, res) => {
  res.status(200).json('AI service is running');
});

module.exports = app;