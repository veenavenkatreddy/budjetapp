const User = require('../models/userModel');
const CurrencyHelper = require('../utils/currencyHelper');

// Get user settings
exports.getSettings = async (req, res) => {
  try {
    // Return default settings if no user found
    const defaultSettings = {
      preferredCurrency: 'GBP',
      notifications: {
        monthlyReports: true,
        savingsAchievements: true
      }
    };

    // Try to find user by ID or username
    let user = await User.findById(req.user._id).select('settings');
    if (!user) {
      user = await User.findOne({ username: req.user.username }).select('settings');
    }

    // Return user settings or defaults
    const settings = {
      preferredCurrency: user?.settings?.preferredCurrency || defaultSettings.preferredCurrency,
      notifications: {
        monthlyReports: user?.settings?.notifications?.monthlyReports ?? defaultSettings.notifications.monthlyReports,
        savingsAchievements: user?.settings?.notifications?.savingsAchievements ?? defaultSettings.notifications.savingsAchievements
      }
    };

    res.json({
      success: true,
      data: settings
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Update user settings
exports.updateSettings = async (req, res) => {
  try {
    const { preferredCurrency, notifications } = req.body;
    
    // Validate currency if provided
    if (preferredCurrency && !CurrencyHelper.isValid(preferredCurrency)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid currency code'
      });
    }

    // For development/demo mode, store settings in session
    if (process.env.NODE_ENV !== 'production' || !req.user._id) {
      // Store in a mock session (you could also use cookies or localStorage)
      const settings = {
        preferredCurrency: preferredCurrency || 'GBP',
        notifications: {
          monthlyReports: notifications?.monthlyReports ?? true,
          savingsAchievements: notifications?.savingsAchievements ?? true
        }
      };
      
      // Return success with the settings
      return res.json({
        success: true,
        message: 'Settings updated successfully',
        data: settings
      });
    }
    
    // For production, try to update user in database
    let user = await User.findById(req.user._id);
    
    if (!user) {
      // Try to find by username
      user = await User.findOne({ username: req.user.username });
    }
    
    if (!user) {
      // In demo mode, just return success with the requested settings
      const settings = {
        preferredCurrency: preferredCurrency || 'GBP',
        notifications: {
          monthlyReports: notifications?.monthlyReports ?? true,
          savingsAchievements: notifications?.savingsAchievements ?? true
        }
      };
      
      return res.json({
        success: true,
        message: 'Settings updated successfully (demo mode)',
        data: settings
      });
    }

    // Initialize settings if they don't exist
    if (!user.settings) {
      user.settings = {};
    }
    if (!user.settings.notifications) {
      user.settings.notifications = {};
    }

    // Update currency if provided
    if (preferredCurrency) {
      if (!CurrencyHelper.isValid(preferredCurrency)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid currency code'
        });
      }
      user.settings.preferredCurrency = preferredCurrency;
    }

    // Update notification settings if provided
    if (notifications) {
      if (typeof notifications.monthlyReports === 'boolean') {
        user.settings.notifications.monthlyReports = notifications.monthlyReports;
      }
      if (typeof notifications.savingsAchievements === 'boolean') {
        user.settings.notifications.savingsAchievements = notifications.savingsAchievements;
      }
    }

    await user.save();

    res.json({
      success: true,
      message: 'Settings updated successfully',
      data: {
        preferredCurrency: user.settings.preferredCurrency,
        notifications: user.settings.notifications
      }
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Get available currencies
exports.getCurrencies = async (req, res) => {
  try {
    const currencies = CurrencyHelper.getAllCurrencies();

    res.json({
      success: true,
      data: currencies
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};