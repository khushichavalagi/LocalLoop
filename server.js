const express = require('express');
const app = express();

// Make frontend files accessible
app.use(express.static('public'));

// Start the server
app.listen(3000, function() {
    console.log("LocalLoop is running at http://localhost:3000");
});