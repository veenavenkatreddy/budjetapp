const Budget = require('../models/budgetModel');
const Category = require('../models/categoryModel');
const tipGenerator = require('../utils/tipGenerator');
const NotificationService = require('../utils/notificationService');

// Create new budget
exports.createBudget = async (req, res) => {
  try {
    const { name, totalLimit, period, categories } = req.body;
    
    // Check if user already has an active budget
    const existingBudget = await Budget.findOne({
      userId: req.user._id,
      isActive: true
    });

    if (existingBudget) {
      // Deactivate the existing budget
      existingBudget.isActive = false;
      await existingBudget.save();
    }

    // Create budget
    const budget = await Budget.create({
      userId: req.user._id,
      name,
      totalLimit,
      period: {
        start: new Date(period.start),
        end: new Date(period.end)
      },
      categories: categories || []
    });

    await budget.populate('categories.categoryId');

    res.status(201).json({
      success: true,
      data: budget
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Get all budgets for user
exports.getBudgets = async (req, res) => {
  try {
    const { active, page = 1, limit = 10 } = req.query;
    
    const query = { userId: req.user._id };
    if (active !== undefined) {
      query.isActive = active === 'true';
    }

    const budgets = await Budget.find(query)
      .populate('categories.categoryId')
      .sort('-createdAt')
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Budget.countDocuments(query);

    res.json({
      success: true,
      data: budgets,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Get single budget
exports.getBudget = async (req, res) => {
  try {
    const budget = await Budget.findOne({
      _id: req.params.id,
      userId: req.user._id
    }).populate('categories.categoryId');

    if (!budget) {
      return res.status(404).json({
        success: false,
        message: 'Budget not found'
      });
    }

    // Generate spending alerts
    const alerts = [];
    const percentageSpent = budget.percentageSpent;
    
    // Check budget thresholds
    if (percentageSpent >= 90) {
      alerts.push({
        type: 'critical',
        message: 'Critical: You have used 90% or more of your budget!',
        percentage: percentageSpent
      });
    } else if (percentageSpent >= 75) {
      alerts.push({
        type: 'warning',
        message: 'Warning: You have used 75% of your budget',
        percentage: percentageSpent
      });
    } else if (percentageSpent >= 50) {
      alerts.push({
        type: 'info',
        message: 'Info: You have used 50% of your budget',
        percentage: percentageSpent
      });
    }
    
    // Generate tips based on spending
    let tips = [];
    if (percentageSpent >= 50) {
      tips = await tipGenerator.generateTipsForUser(req.user._id, budget._id);
    }
    
    res.json({
      success: true,
      data: budget,
      alerts,
      tips: tips.slice(0, 3)
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Update budget
exports.updateBudget = async (req, res) => {
  try {
    const { name, totalLimit, categories, isActive } = req.body;

    const budget = await Budget.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!budget) {
      return res.status(404).json({
        success: false,
        message: 'Budget not found'
      });
    }

    // Update fields if provided
    if (name !== undefined) budget.name = name;
    if (totalLimit !== undefined) budget.totalLimit = totalLimit;
    if (categories !== undefined) budget.categories = categories;
    if (isActive !== undefined) {
      // If deactivating a budget, check for savings achievement
      if (budget.isActive && !isActive && budget.remainingBudget > 0) {
        await NotificationService.createSavingsAchievement(
          req.user._id,
          budget._id,
          budget.remainingBudget
        );
      }
      budget.isActive = isActive;
    }

    await budget.save();
    await budget.populate('categories.categoryId');

    res.json({
      success: true,
      data: budget
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Delete budget
exports.deleteBudget = async (req, res) => {
  try {
    const budget = await Budget.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!budget) {
      return res.status(404).json({
        success: false,
        message: 'Budget not found'
      });
    }

    // Check if budget has items
    const Item = require('../models/itemModel');
    const itemCount = await Item.countDocuments({ budgetId: budget._id });

    if (itemCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete budget with existing items. Delete all items first.'
      });
    }

    await budget.deleteOne();

    res.json({
      success: true,
      message: 'Budget deleted successfully'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Get budget history
exports.getBudgetHistory = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const query = { 
      userId: req.user._id,
      isActive: false
    };

    if (startDate || endDate) {
      query['period.start'] = {};
      if (startDate) query['period.start'].$gte = new Date(startDate);
      if (endDate) query['period.start'].$lte = new Date(endDate);
    }

    const budgets = await Budget.find(query)
      .populate('categories.categoryId')
      .sort('-period.start');

    // Calculate statistics
    const stats = {
      totalBudgets: budgets.length,
      totalSpent: budgets.reduce((sum, b) => sum + b.currentSpent, 0),
      totalLimit: budgets.reduce((sum, b) => sum + b.totalLimit, 0),
      averageSpent: budgets.length > 0 ? 
        budgets.reduce((sum, b) => sum + b.currentSpent, 0) / budgets.length : 0
    };

    res.json({
      success: true,
      data: budgets,
      stats
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Get active budget
exports.getActiveBudget = async (req, res) => {
  try {
    const budget = await Budget.findOne({
      userId: req.user._id,
      isActive: true,
      'period.start': { $lte: new Date() },
      'period.end': { $gte: new Date() }
    }).populate('categories.categoryId');

    res.json({
      success: true,
      data: budget
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Update category allocation
exports.updateCategoryAllocation = async (req, res) => {
  try {
    const { categories } = req.body;

    const budget = await Budget.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!budget) {
      return res.status(404).json({
        success: false,
        message: 'Budget not found'
      });
    }

    // Validate total category limits don't exceed budget limit
    const totalCategoryLimits = categories.reduce((sum, cat) => sum + (cat.limit || 0), 0);
    if (totalCategoryLimits > budget.totalLimit) {
      return res.status(400).json({
        success: false,
        message: 'Total category limits exceed budget limit'
      });
    }

    budget.categories = categories;
    await budget.save();
    await budget.populate('categories.categoryId');

    res.json({
      success: true,
      data: budget
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};