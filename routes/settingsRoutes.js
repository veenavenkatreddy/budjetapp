const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  getSettings,
  updateSettings,
  getCurrencies
} = require('../controllers/settingsController');

// Mock auth middleware for development
const mockAuth = (req, res, next) => {
  req.user = { _id: '507f1f77bcf86cd799439011', username: 'testuser' };
  next();
};

// All routes require authentication
router.use(process.env.NODE_ENV === 'production' ? protect : mockAuth);

// Test route
router.get('/test', (req, res) => {
  res.json({
    success: true,
    message: 'Settings API is working',
    user: req.user
  });
});

// Settings routes
router.route('/')
  .get(getSettings)
  .put(updateSettings);

// Get available currencies
router.get('/currencies', getCurrencies);

module.exports = router;