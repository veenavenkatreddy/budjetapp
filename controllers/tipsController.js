const Tips = require('../models/tipsModel');
const tipGenerator = require('../utils/tipGenerator');

// Generate tips for a user
exports.generateTips = async (req, res) => {
  try {
    const { budgetId } = req.params;
    const userId = req.user._id;

    // Generate all types of tips
    const tips = await tipGenerator.generateTipsForUser(userId, budgetId);

    res.status(200).json({
      success: true,
      count: tips.length,
      tips
    });
  } catch (error) {
    console.error('Error generating tips:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating tips',
      error: error.message
    });
  }
};

// Get all tips with filters
exports.getTips = async (req, res) => {
  try {
    const { category, triggerType, tags, limit = 5 } = req.query;

    const filters = {
      category,
      triggerType,
      tags: tags ? tags.split(',') : undefined,
      limit: parseInt(limit)
    };

    const tips = await Tips.getRelevantTips(filters);

    res.status(200).json({
      success: true,
      count: tips.length,
      tips
    });
  } catch (error) {
    console.error('Error fetching tips:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching tips',
      error: error.message
    });
  }
};

// Mark tip as helpful
exports.markTipHelpful = async (req, res) => {
  try {
    const { id } = req.params;

    const tip = await Tips.findById(id);
    if (!tip) {
      return res.status(404).json({
        success: false,
        message: 'Tip not found'
      });
    }

    await tip.incrementHelpfulCount();

    res.status(200).json({
      success: true,
      helpfulCount: tip.helpfulCount
    });
  } catch (error) {
    console.error('Error marking tip helpful:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating tip',
      error: error.message
    });
  }
};

// Analyze spending patterns
exports.analyzeSpending = async (req, res) => {
  try {
    const { budgetId } = req.params;
    const userId = req.user._id;

    const patterns = await tipGenerator.analyzeSpendingPatterns(userId, budgetId);

    res.status(200).json({
      success: true,
      patterns
    });
  } catch (error) {
    console.error('Error analyzing spending:', error);
    res.status(500).json({
      success: false,
      message: 'Error analyzing spending patterns',
      error: error.message
    });
  }
};

// Get budget threshold tips
exports.getThresholdTips = async (req, res) => {
  try {
    const { budgetId } = req.params;

    const tips = await tipGenerator.generateBudgetThresholdTips(budgetId);

    res.status(200).json({
      success: true,
      count: tips.length,
      tips
    });
  } catch (error) {
    console.error('Error getting threshold tips:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting threshold tips',
      error: error.message
    });
  }
};

// Get seasonal tips
exports.getSeasonalTips = async (req, res) => {
  try {
    const tips = await tipGenerator.getSeasonalTips();

    res.status(200).json({
      success: true,
      count: tips.length,
      tips
    });
  } catch (error) {
    console.error('Error getting seasonal tips:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting seasonal tips',
      error: error.message
    });
  }
};

// Initialize default tips in database
exports.initializeTips = async (req, res) => {
  try {
    await Tips.createDefaultTips();

    res.status(200).json({
      success: true,
      message: 'Default tips initialized successfully'
    });
  } catch (error) {
    console.error('Error initializing tips:', error);
    res.status(500).json({
      success: false,
      message: 'Error initializing tips',
      error: error.message
    });
  }
};