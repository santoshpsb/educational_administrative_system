import React from "react";
import "./report-searchbar.css";

// Import your image file
// IMPORTANT: Adjust this path to where your arrow_down.png (or .svg) is located
import ArrowDownIcon from '/arrow-down.png'; // Example: if it's in the same directory as searchbar.jsx


const SearchBar = ({
  dropdownOptions = [],
  selectedOption,
  onOptionChange,
  value,
  onChange,
  onSearch,
  onClear,
}) => {
  const handleInputChange = (e) => {
    const newValue = e.target.value;
    onChange(newValue);

    // Automatically clear results if input becomes empty
    if (newValue.trim() === "") {
      onClear();
    }
  };

  return (
    <div className="search-component__wrapper">
      {/* New: Dropdown Label with Icon */}
      <div className="search-component__dropdown-label">
        <i className="fas fa-filter search-component__dropdown-icon"></i>
        <span>Search by:</span>
      </div>

      {/* NEW WRAPPER: For the select and its custom image arrow */}
      <div className="search-component__select-wrapper">
        {/* Dropdown for selecting search criteria (ID/Name) */}
        <select
          value={selectedOption}
          onChange={(e) => onOptionChange(e.target.value)}
          className="search-component__dropdown"
        >
          {dropdownOptions.map((opt) => (
            <option key={opt} value={opt}>
              {/* Display text based on option value */}
              {opt === "id" ? "ID" : "Name"}
            </option>
          ))}
        </select>
        {/* Custom image arrow icon positioned with CSS */}
        <img
          src={ArrowDownIcon}
          alt="Dropdown arrow"
          className="search-component__custom-arrow-img"
        />
      </div>

      {/* Input field and clear button wrapper */}
      <div className="search-component__input-container">
        <input
          type="text"
          value={value}
          onChange={handleInputChange}
          onKeyDown={(e) => e.key === "Enter" && onSearch()} // Trigger search on Enter key
          placeholder={`Enter ${selectedOption}`} // Dynamic placeholder text
          className="search-component__input-field"
        />
        {/* Clear button (X icon) only visible when input has a value */}
        {value && (
          <span className="search-component__clear-button" onClick={onClear}>
            &times; {/* HTML entity for a multiplication sign (looks like an 'x') */}
          </span>
        )}
      </div>

      {/* Search button */}
      <button onClick={onSearch} className="search-component__search-button">
        <i className="fas fa-search"></i> {/* Font Awesome search icon */}
      </button>
    </div>
  );
};

export default SearchBar;