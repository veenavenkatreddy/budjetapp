const express = require('express');
const router = express.Router();
const { register, login, logout, updateProfile, changePassword, updateSettings, verifyToken } = require('../controllers/authController');
const { userValidationRules } = require('../middleware/validation');
const auditLoggers = require('../middleware/auditLogger');
const { protect } = require('../middleware/auth');

console.log('Auth routes file loaded');

// Auth routes
router.post('/register', userValidationRules.register, auditLoggers.userRegister, register);
router.post('/login', userValidationRules.login, auditLoggers.userLogin, login);
router.post('/logout', auditLoggers.userLogout, logout);

// Protected profile routes
router.put('/users/profile', protect, updateProfile);
router.put('/users/change-password', protect, changePassword);
router.put('/users/settings', protect, updateSettings);
router.get('/auth/verify', protect, verifyToken);

// Test route
router.get('/test', (req, res) => {
  res.json({ message: 'Auth routes are working' });
});

console.log('Auth routes registered');

module.exports = router;