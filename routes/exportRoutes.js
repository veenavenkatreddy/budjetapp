const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { mongoIdValidation, queryValidationRules } = require('../middleware/validation');
const auditLoggers = require('../middleware/auditLogger');
const {
  exportBudgetPDF,
  exportBudgetSummary,
  exportItems,
  exportCategoryBreakdown,
  exportComprehensiveReport
} = require('../controllers/exportController');

// All routes require authentication
router.use(protect);

// Export budget as PDF
router.get('/budget/:budgetId/pdf', mongoIdValidation('budgetId'), auditLoggers.exportData, exportBudgetPDF);

// Export budget summary
router.get('/budget/:budgetId/summary', mongoIdValidation('budgetId'), auditLoggers.exportData, exportBudgetSummary);

// Export items for a budget
router.get('/budget/:budgetId/items', [
  mongoIdValidation('budgetId'),
  ...queryValidationRules.dateRange,
  auditLoggers.exportData
], exportItems);

// Export category breakdown
router.get('/budget/:budgetId/categories', mongoIdValidation('budgetId'), auditLoggers.exportData, exportCategoryBreakdown);

// Export comprehensive report
router.get('/comprehensive', queryValidationRules.dateRange, auditLoggers.exportData, exportComprehensiveReport);

module.exports = router;