const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { budgetValidationRules, queryValidationRules, mongoIdValidation } = require('../middleware/validation');
const auditLoggers = require('../middleware/auditLogger');
const {
  createBudget,
  getBudgets,
  getBudget,
  updateBudget,
  deleteBudget,
  getBudgetHistory,
  getActiveBudget,
  updateCategoryAllocation
} = require('../controllers/budgetController');

// All routes require authentication
router.use(protect);

// Budget routes
router.route('/')
  .get(queryValidationRules.pagination, getBudgets)
  .post(budgetValidationRules.create, auditLoggers.budgetCreate, createBudget);

router.get('/active', getActiveBudget);
router.get('/history', queryValidationRules.dateRange, getBudgetHistory);

router.route('/:id')
  .get(mongoIdValidation(), auditLoggers.budgetView, getBudget)
  .put(budgetValidationRules.update, auditLoggers.budgetUpdate, updateBudget)
  .delete(mongoIdValidation(), auditLoggers.budgetDelete, deleteBudget);

router.put('/:id/categories', mongoIdValidation(), updateCategoryAllocation);

module.exports = router;