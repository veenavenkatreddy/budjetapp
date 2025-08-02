const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const Budget = require('../models/budgetModel');
const Item = require('../models/itemModel');
const Category = require('../models/categoryModel');
const tipGenerator = require('../utils/tipGenerator');
const User = require('../models/userModel');

// Public routes
router.get('/', (req, res) => {
  res.render('landing', { 
    title: 'CartWise - Smart Grocery Budgeting for Students',
    user: null 
  });
});

router.get('/login', async (req, res) => {
  // Check if user already has a valid cookie/token
  if (req.cookies.token) {
    try {
      // Verify the token
      const jwt = require('jsonwebtoken');
      const decoded = jwt.verify(req.cookies.token, process.env.JWT_SECRET || 'your-secret-key');
      
      // If token is valid, redirect to dashboard
      return res.redirect('/dashboard');
    } catch (error) {
      // Token is invalid, clear it and show login page
      res.clearCookie('token');
    }
  }
  
  res.render('login', { title: 'Login - Grocery Budget App' });
});

router.get('/register', async (req, res) => {
  // Check if user already has a valid cookie/token
  if (req.cookies.token) {
    try {
      // Verify the token
      const jwt = require('jsonwebtoken');
      const decoded = jwt.verify(req.cookies.token, process.env.JWT_SECRET || 'your-secret-key');
      
      // If token is valid, redirect to dashboard
      return res.redirect('/dashboard');
    } catch (error) {
      // Token is invalid, clear it and show register page
      res.clearCookie('token');
    }
  }
  
  res.render('register', { title: 'Register - Grocery Budget App' });
});

router.get('/offline', (req, res) => {
  res.render('offline', { title: 'Offline - Grocery Budget App' });
});

// Use real authentication middleware - redirect to login on failure
const mockAuth = async (req, res, next) => {
  try {
    // Check for token in cookies or headers
    let token;
    
    if (req.cookies.token) {
      token = req.cookies.token;
    } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }
    
    if (!token) {
      return res.redirect('/login');
    }
    
    // Call the protect middleware
    await protect(req, res, async (err) => {
      if (err) {
        return res.redirect('/login');
      }
      
      // Get user settings for currency
      try {
        const user = await User.findById(req.user._id).select('settings');
        
        // Check for currency in cookies first (from localStorage)
        const cookieCurrency = req.cookies.preferredCurrency;
        
        if (user) {
          req.user.settings = user.settings || { preferredCurrency: cookieCurrency || 'GBP' };
          res.locals.userCurrency = cookieCurrency || user.settings?.preferredCurrency || 'GBP';
        } else {
          req.user.settings = { preferredCurrency: cookieCurrency || 'GBP' };
          res.locals.userCurrency = cookieCurrency || 'GBP';
        }
      } catch (error) {
        console.error('Error fetching user settings:', error);
        const cookieCurrency = req.cookies.preferredCurrency;
        req.user.settings = { preferredCurrency: cookieCurrency || 'GBP' };
        res.locals.userCurrency = cookieCurrency || 'GBP';
      }
      
      next();
    });
  } catch (error) {
    console.error('Auth error:', error);
    return res.redirect('/login');
  }
};

router.get('/dashboard', mockAuth, async (req, res) => {
  try {
    // Get active budget
    const budget = await Budget.findOne({ 
      userId: req.user._id, 
      isActive: true 
    }).populate('categories.categoryId');
    
    let alerts = [];
    let tips = [];
    let recentItems = [];
    let categorySpending = [];
    let weeklySpending = [];
    
    if (budget) {
      // Generate alerts
      const percentageSpent = budget.percentageSpent;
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
      
      // Get recent items
      recentItems = await Item.find({ 
        userId: req.user._id,
        budgetId: budget._id 
      })
        .populate('categoryId')
        .sort('-purchaseDate')
        .limit(5);
      
      // Generate tips
      if (percentageSpent >= 50) {
        tips = await tipGenerator.generateBudgetThresholdTips(budget._id);
      }
      
      // Mock category spending data
      categorySpending = [
        { category: 'Produce', amount: 45.50 },
        { category: 'Dairy', amount: 32.75 },
        { category: 'Meat', amount: 55.20 },
        { category: 'Bakery', amount: 18.90 },
        { category: 'Snacks', amount: 25.40 }
      ];
      
      // Mock weekly spending data
      weeklySpending = [
        { week: 'Week 1', amount: 120 },
        { week: 'Week 2', amount: 145 },
        { week: 'Week 3', amount: 110 },
        { week: 'Week 4', amount: 135 }
      ];
    }
    
    res.render('dashboard-modern', {
      title: 'Dashboard - CartWise',
      user: req.user,
      budget,
      alerts,
      tips: tips.slice(0, 3),
      recentItems,
      categorySpending,
      weeklySpending,
      activeTab: 'dashboard'
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.render('dashboard-modern', {
      title: 'Dashboard - CartWise',
      user: req.user,
      budget: null,
      alerts: [],
      tips: [],
      recentItems: [],
      categorySpending: [],
      weeklySpending: [],
      activeTab: 'dashboard'
    });
  }
});

router.get('/budgets', mockAuth, async (req, res) => {
  try {
    const activeBudget = await Budget.findOne({ 
      userId: req.user._id, 
      isActive: true 
    }).populate('categories.categoryId');
    
    const budgets = await Budget.find({ 
      userId: req.user._id 
    })
      .populate('categories.categoryId')
      .sort('-createdAt');
    
    const categories = await Category.find({ 
      $or: [
        { isSystem: true },
        { userId: req.user._id }
      ]
    });
    
    res.render('budgets-modern', {
      title: 'Budgets - CartWise',
      user: req.user,
      activeBudget,
      budgets,
      categories,
      activeTab: 'budgets'
    });
  } catch (error) {
    console.error('Budgets error:', error);
    res.render('budgets-modern', {
      title: 'Budgets - CartWise',
      user: req.user,
      activeBudget: null,
      budgets: [],
      categories: [],
      activeTab: 'budgets'
    });
  }
});

router.get('/budgets/:id', mockAuth, async (req, res) => {
  try {
    const budgetId = req.params.id;
    
    // Validate MongoDB ObjectId format
    if (!budgetId.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(404).render('error', {
        title: 'Invalid Budget ID - CartWise',
        message: 'Invalid budget ID format',
        status: 404
      });
    }
    
    // Get the specific budget
    const budget = await Budget.findOne({
      _id: budgetId,
      userId: req.user._id
    }).populate('categories.categoryId');
    
    if (!budget) {
      return res.status(404).render('error', {
        title: 'Budget Not Found - CartWise',
        message: 'Budget not found',
        status: 404
      });
    }
    
    // Get items for this budget
    const items = await Item.find({
      budgetId: budgetId,
      userId: req.user._id
    }).populate('categoryId').sort('-purchaseDate');
    
    // Calculate category spending
    const categorySpending = {};
    items.forEach(item => {
      const categoryName = item.categoryId ? item.categoryId.name : 'Uncategorized';
      if (!categorySpending[categoryName]) {
        categorySpending[categoryName] = 0;
      }
      categorySpending[categoryName] += item.price * (item.quantity || 1);
    });
    
    // Convert to array for chart
    const categorySpendingArray = Object.entries(categorySpending).map(([category, amount]) => ({
      category,
      amount
    }));
    
    // Generate alerts
    const alerts = [];
    const percentageSpent = budget.percentageSpent;
    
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
    
    res.render('budget-detail', {
      title: `${budget.name} - CartWise`,
      user: req.user,
      budget,
      items,
      categorySpending: categorySpendingArray,
      alerts,
      activeTab: 'budgets'
    });
  } catch (error) {
    console.error('Budget detail error:', error);
    res.status(500).render('error', {
      title: 'Error - CartWise',
      message: 'An error occurred while loading the budget',
      status: 500
    });
  }
});

router.get('/items', mockAuth, async (req, res) => {
  try {
    const activeBudget = await Budget.findOne({ 
      userId: req.user._id, 
      isActive: true 
    });
    
    const categories = await Category.find({ 
      $or: [
        { isSystem: true },
        { userId: req.user._id }
      ]
    });
    
    res.render('items-modern', {
      title: 'Items - CartWise',
      user: req.user,
      activeBudget,
      categories,
      activeTab: 'items'
    });
  } catch (error) {
    console.error('Items error:', error);
    res.render('items-modern', {
      title: 'Items - CartWise',
      user: req.user,
      activeBudget: null,
      categories: [],
      activeTab: 'items'
    });
  }
});

// Add item route - redirect to items page with modal trigger
router.get('/items/add', mockAuth, async (req, res) => {
  try {
    const activeBudget = await Budget.findOne({ 
      userId: req.user._id, 
      isActive: true 
    });
    
    const categories = await Category.find({ 
      $or: [
        { isSystem: true },
        { userId: req.user._id }
      ]
    });
    
    res.render('items-modern', {
      title: 'Add Item - CartWise',
      user: req.user,
      activeBudget,
      categories,
      activeTab: 'items',
      showAddModal: true // Flag to auto-open the modal
    });
  } catch (error) {
    console.error('Add item error:', error);
    res.redirect('/items');
  }
});

router.get('/tips', mockAuth, async (req, res) => {
  try {
    const tipGenerator = require('../utils/tipGenerator');
    const activeBudget = await Budget.findOne({ 
      userId: req.user._id, 
      isActive: true 
    });
    
    let tips = [];
    if (activeBudget) {
      tips = await tipGenerator.generateTipsForUser(req.user._id, activeBudget._id);
    }
    
    res.render('tips', {
      title: 'Tips - CartWise',
      user: req.user,
      tips,
      activeTab: 'tips'
    });
  } catch (error) {
    console.error('Tips error:', error);
    res.render('tips', {
      title: 'Tips - CartWise',
      user: req.user,
      tips: [],
      activeTab: 'tips'
    });
  }
});

router.get('/export', mockAuth, async (req, res) => {
  try {
    const budgets = await Budget.find({ 
      userId: req.user._id 
    }).sort('-createdAt');
    
    res.render('export', {
      title: 'Export - CartWise',
      user: req.user,
      budgets,
      activeTab: 'export'
    });
  } catch (error) {
    console.error('Export error:', error);
    res.render('export', {
      title: 'Export - CartWise',
      user: req.user,
      budgets: [],
      activeTab: 'export'
    });
  }
});

router.get('/notifications', mockAuth, async (req, res) => {
  try {
    res.render('notifications', {
      title: 'Notifications - CartWise',
      user: req.user,
      activeTab: 'notifications'
    });
  } catch (error) {
    console.error('Notifications error:', error);
    res.render('notifications', {
      title: 'Notifications - CartWise',
      user: req.user,
      activeTab: 'notifications'
    });
  }
});

router.get('/settings', mockAuth, async (req, res) => {
  try {
    res.render('settings', {
      title: 'Settings - CartWise',
      user: req.user,
      activeTab: 'settings'
    });
  } catch (error) {
    console.error('Settings error:', error);
    res.render('settings', {
      title: 'Settings - CartWise',
      user: req.user,
      activeTab: 'settings'
    });
  }
});

router.get('/profile', mockAuth, async (req, res) => {
  try {
    res.render('profile', {
      title: 'Profile - CartWise',
      user: req.user,
      activeTab: 'profile'
    });
  } catch (error) {
    console.error('Profile error:', error);
    res.render('profile', {
      title: 'Profile - CartWise',
      user: req.user,
      activeTab: 'profile'
    });
  }
});

module.exports = router;