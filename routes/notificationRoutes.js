const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { mongoIdValidation, queryValidationRules } = require('../middleware/validation');
const {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  archiveNotification,
  deleteNotification
} = require('../controllers/notificationController');

// All routes require authentication
router.use(protect);

// Notification routes
router.get('/', [...queryValidationRules.pagination], getNotifications);
router.get('/unread-count', getUnreadCount);
router.put('/mark-all-read', markAllAsRead);

router.route('/:id')
  .put(mongoIdValidation(), markAsRead)
  .delete(mongoIdValidation(), deleteNotification);

router.put('/:id/archive', mongoIdValidation(), archiveNotification);

module.exports = router;