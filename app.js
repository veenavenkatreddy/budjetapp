const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const CurrencyHelper = require('./utils/currencyHelper');

// Import routes
const viewRoutes = require('./routes/viewRoutes');
const authRoutes = require('./routes/authRoutes');
const budgetRoutes = require('./routes/budgetRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const itemRoutes = require('./routes/itemRoutes');
const tipsRoutes = require('./routes/tipsRoutes');
const exportRoutes = require('./routes/exportRoutes');
const historyRoutes = require('./routes/historyRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const settingsRoutes = require('./routes/settingsRoutes');
const testRoutes = require('./routes/testRoutes');

const app = express();

// View engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'pug');

// Middleware
app.use(cors({
  origin: true,
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// Make currency helper available in all templates
app.use((req, res, next) => {
  res.locals.CurrencyHelper = CurrencyHelper;
  next();
});

// View Routes (must come before API routes)
app.use('/', viewRoutes);

// API Routes
console.log('Registering auth routes at /api/auth');
app.use('/api/auth', authRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/tips', tipsRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/notifications', notificationRoutes);
console.log('Registering settings routes at /api/settings');
app.use('/api/settings', settingsRoutes);
app.use('/api/test', testRoutes);

// Debug route to test
app.get('/api/test', (req, res) => {
  res.json({ message: 'API routes are working' });
});

// Debug settings route
app.get('/api/settings/debug', (req, res) => {
  res.json({ message: 'Settings route is working' });
});

// 404 handler
app.use((req, res, next) => {
  const error = new Error('Not Found');
  error.status = 404;
  next(error);
});

// Error handler
app.use((err, req, res, next) => {
  res.status(err.status || 500);
  
  // If it's an API request, return JSON
  if (req.path.startsWith('/api/')) {
    res.json({
      message: err.message,
      error: process.env.NODE_ENV === 'development' ? err : {}
    });
  } else {
    // Otherwise render error page
    res.render('error', {
      title: 'Error - Grocery Budget App',
      message: err.message,
      error: process.env.NODE_ENV === 'development' ? err : {},
      status: err.status || 500
    });
  }
});

module.exports = app;