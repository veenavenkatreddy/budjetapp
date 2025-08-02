const express = require('express');
const app = express();

app.use(express.json());

// Test route
app.get('/', (req, res) => {
  res.json({ message: 'Test server working' });
});

// Auth routes
app.post('/api/auth/register', (req, res) => {
  res.json({ 
    success: true, 
    message: 'Register endpoint working',
    body: req.body 
  });
});

app.listen(3001, () => {
  console.log('Test server running on port 3001');
});