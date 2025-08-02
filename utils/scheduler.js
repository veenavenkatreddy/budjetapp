const NotificationService = require('./notificationService');

class Scheduler {
  constructor() {
    this.intervals = new Map();
  }

  // Start all scheduled tasks
  start() {
    console.log('Starting notification scheduler...');
    
    // Check for savings achievements every hour
    this.scheduleTask('savings-check', () => {
      this.checkSavingsAchievements();
    }, 60 * 60 * 1000); // 1 hour

    // Generate monthly summaries daily at 9 AM
    this.scheduleTask('monthly-summaries', () => {
      const now = new Date();
      if (now.getHours() === 9 && now.getMinutes() === 0) {
        this.generateMonthlySummaries();
      }
    }, 60 * 1000); // Check every minute

    // Cleanup old notifications weekly
    this.scheduleTask('cleanup', () => {
      const now = new Date();
      if (now.getDay() === 0 && now.getHours() === 2) { // Sunday at 2 AM
        this.cleanupNotifications();
      }
    }, 60 * 60 * 1000); // Check every hour
  }

  // Stop all scheduled tasks
  stop() {
    console.log('Stopping notification scheduler...');
    this.intervals.forEach((interval, name) => {
      clearInterval(interval);
      console.log(`Stopped task: ${name}`);
    });
    this.intervals.clear();
  }

  // Schedule a recurring task
  scheduleTask(name, task, interval) {
    if (this.intervals.has(name)) {
      clearInterval(this.intervals.get(name));
    }

    const intervalId = setInterval(async () => {
      try {
        await task();
      } catch (error) {
        console.error(`Error in scheduled task ${name}:`, error);
      }
    }, interval);

    this.intervals.set(name, intervalId);
    console.log(`Scheduled task: ${name} (every ${interval}ms)`);
  }

  // Check for savings achievements for all users
  async checkSavingsAchievements() {
    try {
      const Budget = require('../models/budgetModel');
      
      // Find all users with recently completed budgets
      const recentlyCompleted = await Budget.find({
        isActive: false,
        'period.end': {
          $gte: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
          $lte: new Date()
        }
      }).distinct('userId');

      for (const userId of recentlyCompleted) {
        await NotificationService.checkSavingsAchievements(userId);
      }

      if (recentlyCompleted.length > 0) {
        console.log(`Checked savings achievements for ${recentlyCompleted.length} users`);
      }
    } catch (error) {
      console.error('Error checking savings achievements:', error);
    }
  }

  // Generate monthly summaries
  async generateMonthlySummaries() {
    try {
      await NotificationService.generateMonthlySummaries();
    } catch (error) {
      console.error('Error generating monthly summaries:', error);
    }
  }

  // Cleanup old notifications
  async cleanupNotifications() {
    try {
      const deletedCount = await NotificationService.cleanupOldNotifications();
      console.log(`Cleaned up ${deletedCount} old notifications`);
    } catch (error) {
      console.error('Error cleaning up notifications:', error);
    }
  }

  // Manually trigger monthly summary generation (for testing)
  async triggerMonthlySummary(userId) {
    try {
      const now = new Date();
      await NotificationService.createMonthlySummary(
        userId,
        now.getMonth() + 1,
        now.getFullYear()
      );
      console.log(`Generated monthly summary for user ${userId}`);
    } catch (error) {
      console.error('Error generating manual monthly summary:', error);
    }
  }

  // Manually trigger savings achievement (for testing)
  async triggerSavingsAchievement(userId, budgetId, amount) {
    try {
      await NotificationService.createSavingsAchievement(userId, budgetId, amount);
      console.log(`Generated savings achievement for user ${userId}`);
    } catch (error) {
      console.error('Error generating manual savings achievement:', error);
    }
  }
}

// Export singleton instance
const scheduler = new Scheduler();
module.exports = scheduler;