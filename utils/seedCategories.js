require('dotenv').config();
const mongoose = require('mongoose');
const Category = require('../models/categoryModel');

const seedCategories = async () => {
  try {
    // Connect to database
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Create default categories
    await Category.createDefaultCategories();

    console.log('Categories seeded successfully');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding categories:', error);
    process.exit(1);
  }
};

// Run if this file is executed directly
if (require.main === module) {
  seedCategories();
}

module.exports = seedCategories;