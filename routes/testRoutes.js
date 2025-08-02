const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const NotificationService = require('../utils/notificationService');
const scheduler = require('../utils/scheduler');

// Only enable in development
if (process.env.NODE_ENV !== 'production') {
  
  // Test savings achievement notification
  router.post('/notifications/savings', protect, async (req, res) => {
    try {
      const { budgetId, amount = 50 } = req.body;
      
      const notification = await NotificationService.createSavingsAchievement(
        req.user._id,
        budgetId,
        amount
      );
      
      res.json({
        success: true,
        message: 'Savings achievement notification created',
        data: notification
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  });

  // Test monthly summary notification
  router.post('/notifications/monthly-summary', protect, async (req, res) => {
    try {
      const now = new Date();
      const { month = now.getMonth() + 1, year = now.getFullYear() } = req.body;
      
      const notification = await NotificationService.createMonthlySummary(
        req.user._id,
        month,
        year
      );
      
      res.json({
        success: true,
        message: 'Monthly summary notification created',
        data: notification
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  });

  // Trigger scheduler tasks manually
  router.post('/scheduler/savings-check', protect, async (req, res) => {
    try {
      await scheduler.checkSavingsAchievements();
      res.json({
        success: true,
        message: 'Savings achievements check completed'
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  });

  router.post('/scheduler/monthly-summaries', protect, async (req, res) => {
    try {
      await scheduler.generateMonthlySummaries();
      res.json({
        success: true,
        message: 'Monthly summaries generation completed'
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  });

}

module.exports = router;