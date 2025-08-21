import React, { useState, useEffect } from 'react';
import './App.css';

function App() {
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState('');
  const [cuisines, setCuisines] = useState([]);
  const [selectedRecipe, setSelectedRecipe] = useState(null);

  // Fetch recipes from backend
  const fetchRecipes = async (search = '', cuisine = '') => {
    try {
      setLoading(true);
      let url = 'http://localhost:5000/api/recipes';
      const params = new URLSearchParams();
      
      if (search) params.append('search', search);
      if (cuisine) params.append('cuisine', cuisine);
      
      if (params.toString()) {
        url += '?' + params.toString();
      }
      
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch recipes');
      
      const data = await response.json();
      setRecipes(data.recipes || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Fetch cuisines for filter dropdown
  const fetchCuisines = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/cuisines');
      const data = await response.json();
      setCuisines(data);
    } catch (err) {
      console.error('Error fetching cuisines:', err);
    }
  };

  // Initial load
  useEffect(() => {
    fetchRecipes();
    fetchCuisines();
  }, []);

  // Handle search
  const handleSearch = (e) => {
    e.preventDefault();
    fetchRecipes(searchTerm, selectedCuisine);
  };

  // Handle cuisine filter
  const handleCuisineChange = (cuisine) => {
    setSelectedCuisine(cuisine);
    fetchRecipes(searchTerm, cuisine);
  };

  // Show recipe details
  const showRecipeDetails = (recipe) => {
    setSelectedRecipe(recipe);
  };

  // Close recipe details
  const closeRecipeDetails = () => {
    setSelectedRecipe(null);
  };

  if (loading) {
    return (
      <div className="app">
        <div className="loading">Loading recipes...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="app">
        <div className="error">Error: {error}</div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>🍳 Recipe Collection</h1>
        <p>Discover delicious recipes from around the world</p>
      </header>

      <div className="search-section">
        <form onSubmit={handleSearch} className="search-form">
          <input
            type="text"
            placeholder="Search recipes or ingredients..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
          <button type="submit" className="search-button">Search</button>
        </form>
        
        <div className="filters">
          <select 
            value={selectedCuisine} 
            onChange={(e) => handleCuisineChange(e.target.value)}
            className="cuisine-select"
          >
            <option value="">All Cuisines</option>
            {cuisines.map(cuisine => (
              <option key={cuisine} value={cuisine}>{cuisine}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="recipes-grid">
        {recipes.length === 0 ? (
          <div className="no-recipes">No recipes found. Try adjusting your search.</div>
        ) : (
          recipes.map(recipe => (
            <div key={recipe.id} className="recipe-card" onClick={() => showRecipeDetails(recipe)}>
              <div className="recipe-header">
                <h3 className="recipe-title">{recipe.title}</h3>
                <span className="recipe-cuisine">{recipe.cuisine}</span>
              </div>
              
              <div className="recipe-info">
                <div className="info-item">
                  <span className="info-label">⭐ Rating:</span>
                  <span>{recipe.rating}/5</span>
                </div>
                <div className="info-item">
                  <span className="info-label">⏱️ Time:</span>
                  <span>{recipe.total_time} min</span>
                </div>
                <div className="info-item">
                  <span className="info-label">🍽️ Serves:</span>
                  <span>{recipe.servings}</span>
                </div>
                <div className="info-item">
                  <span className="info-label">🔥 Calories:</span>
                  <span>{recipe.calories}</span>
                </div>
              </div>
              
              <div className="recipe-ingredients">
                <strong>Key Ingredients:</strong>
                <div className="ingredients-list">
                  {recipe.ingredients.slice(0, 3).map((ingredient, index) => (
                    <span key={index} className="ingredient-tag">{ingredient}</span>
                  ))}
                  {recipe.ingredients.length > 3 && (
                    <span className="ingredient-tag">+{recipe.ingredients.length - 3} more</span>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Recipe Detail Modal */}
      {selectedRecipe && (
        <div className="modal-overlay" onClick={closeRecipeDetails}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={closeRecipeDetails}>×</button>
            
            <h2>{selectedRecipe.title}</h2>
            <div className="modal-info">
              <span className="cuisine-badge">{selectedRecipe.cuisine}</span>
              <span>⭐ {selectedRecipe.rating}/5</span>
              <span>⏱️ {selectedRecipe.total_time} min</span>
              <span>🍽️ {selectedRecipe.servings} servings</span>
            </div>
            
            <div className="nutrition-info">
              <h3>Nutrition (per serving)</h3>
              <div className="nutrition-grid">
                <div>🔥 {selectedRecipe.calories} calories</div>
                <div>🥩 {selectedRecipe.protein}g protein</div>
                <div>🍞 {selectedRecipe.carbs}g carbs</div>
                <div>🥑 {selectedRecipe.fat}g fat</div>
              </div>
            </div>
            
            <div className="ingredients-section">
              <h3>Ingredients</h3>
              <ul>
                {selectedRecipe.ingredients.map((ingredient, index) => (
                  <li key={index}>{ingredient}</li>
                ))}
              </ul>
            </div>
            
            <div className="instructions-section">
              <h3>Instructions</h3>
              <p>{selectedRecipe.instructions}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;