const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { mongoIdValidation } = require('../middleware/validation');
const {
  generateTips,
  getTips,
  markTipHelpful,
  analyzeSpending,
  getThresholdTips,
  getSeasonalTips,
  initializeTips
} = require('../controllers/tipsController');

// All routes require authentication
router.use(protect);

// Get all tips with optional filters
router.get('/', getTips);

// Get seasonal tips
router.get('/seasonal', getSeasonalTips);

// Initialize default tips (admin only - add role check in production)
router.post('/initialize', initializeTips);

// Budget-specific tips
router.get('/budget/:budgetId', mongoIdValidation('budgetId'), generateTips);

// Get threshold tips for a budget
router.get('/budget/:budgetId/threshold', mongoIdValidation('budgetId'), getThresholdTips);

// Analyze spending patterns
router.get('/budget/:budgetId/analyze', mongoIdValidation('budgetId'), analyzeSpending);

// Mark tip as helpful
router.post('/:id/helpful', mongoIdValidation(), markTipHelpful);

module.exports = router;