const Notification = require('../models/notificationModel');
const Budget = require('../models/budgetModel');
const Item = require('../models/itemModel');

class NotificationService {
  
  // Create a savings achievement notification
  static async createSavingsAchievement(userId, budgetId, savedAmount) {
    try {
      // Check user notification preferences
      const User = require('../models/userModel');
      const user = await User.findById(userId);
      
      if (!user || user.settings?.notifications?.savingsAchievements === false) {
        console.log(`Savings achievement notification skipped for user ${userId} - disabled in settings`);
        return null;
      }

      const budget = await Budget.findById(budgetId);
      if (!budget) return null;

      // Get user's preferred currency
      const currency = user.settings?.preferredCurrency || 'GBP';
      const currencySymbol = this.getCurrencySymbol(currency);

      const notification = await Notification.create({
        userId,
        type: 'savings_achievement',
        title: 'Savings Achievement! 🎉',
        message: `Great job! You saved ${currencySymbol}${savedAmount.toFixed(2)} this month`,
        data: {
          amount: savedAmount,
          budgetId: budgetId,
          currency: currency
        },
        priority: 'high'
      });

      return notification;
    } catch (error) {
      console.error('Error creating savings achievement notification:', error);
      return null;
    }
  }

  // Create a monthly summary notification
  static async createMonthlySummary(userId, month, year) {
    try {
      // Check user notification preferences
      const User = require('../models/userModel');
      const user = await User.findById(userId);
      
      if (!user || user.settings?.notifications?.monthlyReports === false) {
        console.log(`Monthly summary notification skipped for user ${userId} - disabled in settings`);
        return null;
      }

      const notification = await Notification.create({
        userId,
        type: 'monthly_summary',
        title: 'Monthly Report Ready 📊',
        message: `Your monthly spending report is ready`,
        data: {
          period: {
            month,
            year
          },
          reportUrl: `/export?month=${month}&year=${year}`
        },
        priority: 'medium'
      });

      return notification;
    } catch (error) {
      console.error('Error creating monthly summary notification:', error);
      return null;
    }
  }

  // Check and create savings achievement for completed budgets
  static async checkSavingsAchievements(userId) {
    try {
      // Find recently completed budgets (ended in last 7 days)
      const recentlyCompleted = await Budget.find({
        userId,
        isActive: false,
        'period.end': {
          $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
          $lte: new Date()
        }
      });

      for (const budget of recentlyCompleted) {
        // Check if we already sent a savings notification for this budget
        const existingNotification = await Notification.findOne({
          userId,
          type: 'savings_achievement',
          'data.budgetId': budget._id
        });

        if (!existingNotification && budget.remainingBudget > 0) {
          await this.createSavingsAchievement(
            userId, 
            budget._id, 
            budget.remainingBudget
          );
        }
      }
    } catch (error) {
      console.error('Error checking savings achievements:', error);
    }
  }

  // Generate monthly summary for all users
  static async generateMonthlySummaries() {
    try {
      const now = new Date();
      const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const month = lastMonth.getMonth() + 1;
      const year = lastMonth.getFullYear();

      // Find all users who had budgets last month
      const budgetsLastMonth = await Budget.find({
        'period.start': {
          $gte: new Date(year, month - 1, 1),
          $lt: new Date(year, month, 1)
        }
      }).distinct('userId');

      for (const userId of budgetsLastMonth) {
        // Check if we already sent a monthly summary for this period
        const existingNotification = await Notification.findOne({
          userId,
          type: 'monthly_summary',
          'data.period.month': month,
          'data.period.year': year
        });

        if (!existingNotification) {
          await this.createMonthlySummary(userId, month, year);
        }
      }

      console.log(`Generated monthly summaries for ${budgetsLastMonth.length} users`);
    } catch (error) {
      console.error('Error generating monthly summaries:', error);
    }
  }

  // Calculate savings for a budget
  static calculateSavings(budget) {
    if (!budget) return 0;
    return Math.max(0, budget.totalLimit - budget.currentSpent);
  }

  // Get notification statistics for a user
  static async getNotificationStats(userId) {
    try {
      const stats = await Notification.aggregate([
        { $match: { userId: userId } },
        {
          $group: {
            _id: '$type',
            count: { $sum: 1 },
            unread: {
              $sum: { $cond: [{ $eq: ['$isRead', false] }, 1, 0] }
            }
          }
        }
      ]);

      const totalUnread = await Notification.countDocuments({
        userId,
        isRead: false,
        isArchived: false
      });

      return {
        byType: stats,
        totalUnread
      };
    } catch (error) {
      console.error('Error getting notification stats:', error);
      return { byType: [], totalUnread: 0 };
    }
  }

  // Clean up old notifications (older than 90 days)
  static async cleanupOldNotifications() {
    try {
      const cutoffDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
      
      const result = await Notification.deleteMany({
        createdAt: { $lt: cutoffDate },
        isArchived: true
      });

      console.log(`Cleaned up ${result.deletedCount} old notifications`);
      return result.deletedCount;
    } catch (error) {
      console.error('Error cleaning up notifications:', error);
      return 0;
    }
  }

  // Get currency symbol
  static getCurrencySymbol(currencyCode) {
    const currencyMap = {
      'GBP': '£',
      'USD': '$',
      'EUR': '€',
      'CAD': 'C$',
      'AUD': 'A$',
      'JPY': '¥',
      'CHF': 'CHF',
      'SEK': 'kr',
      'NOK': 'kr',
      'DKK': 'kr'
    };
    return currencyMap[currencyCode] || currencyCode;
  }
}

module.exports = NotificationService;