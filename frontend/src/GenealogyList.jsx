import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaTrash,
  FaEye,
  FaPlus,
  FaEdit,
  FaSearch,
  FaFilter,
  FaTimes,
} from "react-icons/fa";
import { getGenealogies, deleteGenealogy, searchGlobal } from "./api";
import "./GenealogyList.css";

function GenealogyList() {
  const [genealogies, setGenealogies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchParams, setSearchParams] = useState({
    query: "",
    year_from: "",
    year_to: "",
    location: "",
  });
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    loadGenealogies();
  }, []);

  const loadGenealogies = async () => {
    try {
      setLoading(true);
      const data = await getGenealogies();
      setGenealogies(data);
      setError(null);
    } catch (err) {
      console.error("Error loading genealogies:", err);
      setError("Failed to load genealogies. Make sure the backend is running.");
    } finally {
      setLoading(false);
    }
  };

  const handleViewTree = (genealogyId) => {
    navigate(`/tree/${genealogyId}`);
  };

  const handleEdit = (genealogyId) => {
    navigate(`/genealogy/edit/${genealogyId}`);
  };

  const handleDelete = async (genealogyId, genealogyName) => {
    if (
      window.confirm(
        `Are you sure you want to delete "${genealogyName}"? This will delete all persons in this genealogy.`
      )
    ) {
      try {
        await deleteGenealogy(genealogyId);
        await loadGenealogies();
      } catch (err) {
        console.error("Error deleting genealogy:", err);
        alert("Failed to delete genealogy. Please try again.");
      }
    }
  };

  const handleNewGenealogy = () => {
    navigate("/genealogy/new");
  };

  const handleSearchChange = (field, value) => {
    setSearchParams((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSearch = async () => {
    // Build search params object, only including non-empty values
    const params = {};
    if (searchParams.query.trim()) {
      params.query = searchParams.query.trim();
    }
    if (searchParams.year_from) {
      params.year_from = parseInt(searchParams.year_from);
    }
    if (searchParams.year_to) {
      params.year_to = parseInt(searchParams.year_to);
    }
    if (searchParams.location.trim()) {
      params.location = searchParams.location.trim();
    }

    // If no search criteria, reset to show genealogies
    if (Object.keys(params).length === 0) {
      setIsSearching(false);
      setSearchResults([]);
      return;
    }

    try {
      setSearchLoading(true);
      const results = await searchGlobal(params);
      setSearchResults(results);
      setIsSearching(true);
      setError(null);
    } catch (err) {
      console.error("Error searching:", err);
      setError("Failed to perform search. Please try again.");
      setSearchResults([]);
    } finally {
      setSearchLoading(false);
    }
  };

  const handleClearSearch = () => {
    setSearchParams({
      query: "",
      year_from: "",
      year_to: "",
      location: "",
    });
    setSearchResults([]);
    setIsSearching(false);
    setShowFilters(false);
  };

  const handleResultClick = (genealogyId, personId) => {
    navigate(`/tree/${genealogyId}?personId=${personId}`);
  };

  if (loading) {
    return (
      <div className="genealogy-list-container">
        <div className="loading-spinner">Loading genealogies...</div>
      </div>
    );
  }

  return (
    <div className="genealogy-list-container">
      <div className="genealogy-list-header">
        <h1>My Genealogies</h1>
        <button className="new-genealogy-btn" onClick={handleNewGenealogy}>
          <FaPlus /> New Genealogy
        </button>
      </div>

      {/* Global Search Panel */}
      <div className="search-panel">
        <div className="search-bar">
          <div className="search-input-wrapper">
            <FaSearch className="search-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Search names or trees..."
              value={searchParams.query}
              onChange={(e) => handleSearchChange("query", e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && handleSearch()}
            />
            {isSearching && (
              <button
                className="clear-search-btn"
                onClick={handleClearSearch}
                title="Clear Search"
              >
                <FaTimes />
              </button>
            )}
          </div>
          <button
            className="filters-toggle-btn"
            onClick={() => setShowFilters(!showFilters)}
            title="Toggle Filters"
          >
            <FaFilter /> Filters
          </button>
          <button
            className="search-btn"
            onClick={handleSearch}
            disabled={searchLoading}
          >
            <FaSearch /> {searchLoading ? "Searching..." : "Search"}
          </button>
        </div>

        {showFilters && (
          <div className="filters-panel">
            <div className="filter-row">
              <div className="filter-group">
                <label>Birth Year From:</label>
                <input
                  type="number"
                  className="filter-input"
                  placeholder="e.g., 1900"
                  value={searchParams.year_from}
                  onChange={(e) =>
                    handleSearchChange("year_from", e.target.value)
                  }
                />
              </div>
              <div className="filter-group">
                <label>Birth Year To:</label>
                <input
                  type="number"
                  className="filter-input"
                  placeholder="e.g., 2000"
                  value={searchParams.year_to}
                  onChange={(e) =>
                    handleSearchChange("year_to", e.target.value)
                  }
                />
              </div>
              <div className="filter-group">
                <label>Location:</label>
                <input
                  type="text"
                  className="filter-input"
                  placeholder="City, Country, etc."
                  value={searchParams.location}
                  onChange={(e) =>
                    handleSearchChange("location", e.target.value)
                  }
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {error && <div className="error-message">{error}</div>}

      {/* Show search results if searching, otherwise show genealogies */}
      {isSearching ? (
        <div>
          <h2 className="results-header">
            Search Results ({searchResults.length})
          </h2>
          {searchResults.length === 0 ? (
            <div className="empty-state">
              <p>No results found. Try adjusting your search criteria.</p>
            </div>
          ) : (
            <div className="genealogy-grid">
              {searchResults.map((result) => (
                <div
                  key={`${result.person_id}-${result.genealogy_id}`}
                  className="genealogy-card search-result-card"
                  onClick={() =>
                    handleResultClick(result.genealogy_id, result.person_id)
                  }
                >
                  <div className="genealogy-card-header">
                    <h2>{result.person_name}</h2>
                  </div>
                  <div className="search-result-content">
                    <div className="result-field">
                      <strong>Family Tree:</strong>{" "}
                      <span className="tree-link">{result.genealogy_name}</span>
                    </div>
                    {result.spouse_name && (
                      <div className="result-field">
                        <strong>Spouse:</strong> {result.spouse_name}
                      </div>
                    )}
                    {result.birth_date && (
                      <div className="result-field">
                        <strong>Born:</strong> {result.birth_date}
                        {result.birth_place && ` in ${result.birth_place}`}
                      </div>
                    )}
                    {result.death_date && (
                      <div className="result-field">
                        <strong>Died:</strong> {result.death_date}
                        {result.death_place && ` in ${result.death_place}`}
                      </div>
                    )}
                  </div>
                  <div className="search-result-footer">
                    <span className="click-hint">Click to view in tree</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {genealogies.length === 0 ? (
            <div className="empty-state">
              <p>
                No genealogies found. Create a new genealogy to get started!
              </p>
            </div>
          ) : (
            <div className="genealogy-grid">
              {genealogies.map((genealogy) => (
                <div key={genealogy.id} className="genealogy-card">
                  <div className="genealogy-card-header">
                    <h2>{genealogy.name}</h2>
                    <div className="genealogy-actions">
                      <button
                        className="action-icon-btn view-btn"
                        onClick={() => handleViewTree(genealogy.id)}
                        title="View Tree"
                      >
                        <FaEye />
                      </button>
                      <button
                        className="action-icon-btn edit-btn"
                        onClick={() => handleEdit(genealogy.id)}
                        title="Edit"
                      >
                        <FaEdit />
                      </button>
                      <button
                        className="action-icon-btn delete-btn"
                        onClick={() =>
                          handleDelete(genealogy.id, genealogy.name)
                        }
                        title="Delete"
                      >
                        <FaTrash />
                      </button>
                    </div>
                  </div>
                  {genealogy.description && (
                    <p className="genealogy-description">
                      {genealogy.description}
                    </p>
                  )}
                  <div className="genealogy-meta">
                    <span className="meta-item">
                      Created:{" "}
                      {new Date(genealogy.created_at).toLocaleDateString()}
                    </span>
                    <span className="meta-item">
                      Updated:{" "}
                      {new Date(genealogy.updated_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default GenealogyList;
