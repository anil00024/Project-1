const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Database connection (SQLite)
const dbPath = path.join(__dirname, 'recipe_app.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Database connection failed:', err);
    process.exit(1);
  }
  console.log('Connected to SQLite database');
});

// Create tables if they don't exist
const createTables = () => {
  const recipesTable = `
    CREATE TABLE IF NOT EXISTS recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      cuisine TEXT,
      rating REAL,
      total_time INTEGER,
      servings INTEGER,
      ingredients TEXT,
      instructions TEXT,
      nutrition TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `;

  db.run(recipesTable, (err) => {
    if (err) console.error('Error creating recipes table:', err);
    else console.log('Recipes table ready');
  });
};

createTables();

// Routes

// Get all recipes with pagination and filtering
app.get('/api/recipes', (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 15;
  const offset = (page - 1) * limit;
  
  const { cuisine, rating, maxTime, search } = req.query;
  
  let query = 'SELECT * FROM recipes WHERE 1=1';
  let queryParams = [];
  
  // Apply filters
  if (cuisine && cuisine !== 'all') {
    query += ' AND cuisine LIKE ?';
    queryParams.push(`%${cuisine}%`);
  }
  
  if (rating) {
    query += ' AND rating >= ?';
    queryParams.push(parseFloat(rating));
  }
  
  if (maxTime) {
    query += ' AND total_time <= ?';
    queryParams.push(parseInt(maxTime));
  }
  
  if (search) {
    query += ' AND (title LIKE ? OR ingredients LIKE ?)';
    queryParams.push(`%${search}%`, `%${search}%`);
  }
  
  // Add pagination
  query += ' ORDER BY rating DESC LIMIT ? OFFSET ?';
  queryParams.push(limit, offset);
  
  db.all(query, queryParams, (err, results) => {
    if (err) {
      console.error('Error fetching recipes:', err);
      return res.status(500).json({ error: 'Failed to fetch recipes' });
    }
    
    // Get total count for pagination
    let countQuery = 'SELECT COUNT(*) as total FROM recipes WHERE 1=1';
    let countParams = [];
    
    if (cuisine && cuisine !== 'all') {
      countQuery += ' AND cuisine LIKE ?';
      countParams.push(`%${cuisine}%`);
    }
    
    if (rating) {
      countQuery += ' AND rating >= ?';
      countParams.push(parseFloat(rating));
    }
    
    if (maxTime) {
      countQuery += ' AND total_time <= ?';
      countParams.push(parseInt(maxTime));
    }
    
    if (search) {
      countQuery += ' AND (title LIKE ? OR ingredients LIKE ?)';
      countParams.push(`%${search}%`, `%${search}%`);
    }
    
    db.get(countQuery, countParams, (countErr, countResult) => {
      if (countErr) {
        console.error('Error getting count:', countErr);
        return res.status(500).json({ error: 'Failed to get recipe count' });
      }
      
      const total = countResult.total;
      const totalPages = Math.ceil(total / limit);
      
      res.json({
        recipes: results,
        pagination: {
          currentPage: page,
          totalPages,
          totalRecipes: total,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        }
      });
    });
  });
});

// Get single recipe by ID
app.get('/api/recipes/:id', (req, res) => {
  const { id } = req.params;
  
  const query = 'SELECT * FROM recipes WHERE id = ?';
  
  db.query(query, [id], (err, results) => {
    if (err) {
      console.error('Error fetching recipe:', err);
      return res.status(500).json({ error: 'Failed to fetch recipe' });
    }
    
    if (results.length === 0) {
      return res.status(404).json({ error: 'Recipe not found' });
    }
    
    res.json(results[0]);
  });
});

// Get unique cuisines for filter dropdown
app.get('/api/cuisines', (req, res) => {
  const query = 'SELECT DISTINCT cuisine FROM recipes WHERE cuisine IS NOT NULL ORDER BY cuisine';
  
  db.query(query, (err, results) => {
    if (err) {
      console.error('Error fetching cuisines:', err);
      return res.status(500).json({ error: 'Failed to fetch cuisines' });
    }
    
    const cuisines = results.map(row => row.cuisine);
    res.json(cuisines);
  });
});

// Import recipes from JSON file
app.post('/api/import-recipes', (req, res) => {
  const jsonPath = path.join(__dirname, '..', 'us_recipes.json');
  
  if (!fs.existsSync(jsonPath)) {
    return res.status(400).json({ error: 'us_recipes.json file not found' });
  }
  
  try {
    const jsonData = fs.readFileSync(jsonPath, 'utf8');
    const recipes = JSON.parse(jsonData);
    
    if (!Array.isArray(recipes)) {
      return res.status(400).json({ error: 'Invalid JSON format - expected array' });
    }
    
    let importedCount = 0;
    let errors = 0;
    
    recipes.forEach((recipe, index) => {
      const {
        title = 'Untitled Recipe',
        cuisine = null,
        rating = null,
        total_time = null,
        servings = null,
        ingredients = null,
        instructions = null,
        nutrition = null
      } = recipe;
      
      const query = `
        INSERT INTO recipes (title, cuisine, rating, total_time, servings, ingredients, instructions, nutrition)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `;
      
      const values = [
        title,
        cuisine,
        rating ? parseFloat(rating) : null,
        total_time ? parseInt(total_time) : null,
        servings ? parseInt(servings) : null,
        ingredients ? JSON.stringify(ingredients) : null,
        instructions ? JSON.stringify(instructions) : null,
        nutrition ? JSON.stringify(nutrition) : null
      ];
      
      db.query(query, values, (err) => {
        if (err) {
          console.error(`Error importing recipe ${index + 1}:`, err);
          errors++;
        } else {
          importedCount++;
        }
        
        // Check if this was the last recipe
        if (index === recipes.length - 1) {
          res.json({
            message: 'Import completed',
            imported: importedCount,
            errors: errors,
            total: recipes.length
          });
        }
      });
    });
    
  } catch (error) {
    console.error('Error reading JSON file:', error);
    res.status(500).json({ error: 'Failed to read or parse JSON file' });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Recipe API is running',
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// Handle 404
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
});

module.exports = app;