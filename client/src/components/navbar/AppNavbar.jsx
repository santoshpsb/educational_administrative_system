// /frontend/src/components/navbar/AppNavbar.jsx

import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./app-navbar.css"; 
import logo from "/school-logo.png"; 

// Import your useAuth hook and authApi service
import { useAuth } from "../../context/AuthContext";
import { authApi } from "../../services/apiService";

// IMPORTANT: For these Font Awesome icons to display, you'll need to link a Font Awesome
// CDN in your index.html or install their React components.
// Example CDN in public/index.html:
// <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css">


// The AppNavbar component now receives userRole, userName, and handleLogout directly
// from AuthConsumerNavbar (which gets them from useAuth).
const AppNavbar = ({ userRole, userName, handleLogout }) => {
  const [studentDropdownOpen, setStudentDropdownOpen] = useState(false);
  const [teacherDropdownOpen, setTeacherDropdownOpen] = useState(false);
  const [feeDropdownOpen, setFeeDropdownOpen] = useState(false);
  const [expenseDropdownOpen, setExpenseDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navigate = useNavigate();

  // Define roles for clarity and consistency (should match backend roles)
  const ROLES = {
    SUPERADMIN: "superadmin",
    ADMIN: "admin",
    TEACHER: "teacher",
  };

  // Helper function to check if the current user has any of the required roles
  const hasAccess = (allowedRoles) => {
    if (!userRole || !allowedRoles || allowedRoles.length === 0) {
      return false; // No role or no allowed roles specified
    }
    return allowedRoles.includes(userRole);
  };

  const closeAllDropdowns = () => {
    setStudentDropdownOpen(false);
    setTeacherDropdownOpen(false);
    setFeeDropdownOpen(false);
    setExpenseDropdownOpen(false);
  };

  const handleLinkClick = () => {
    closeAllDropdowns();
    setMobileMenuOpen(false); // Close mobile menu on link click
  };
  
  const toggleMobileMenu = () => {
    setMobileMenuOpen(prev => !prev);
    closeAllDropdowns(); // Close dropdowns when opening/closing main menu
  };

  // Helper function for dropdown toggling logic
  const handleDropdownToggle = (setter, currentState) => {
    if (mobileMenuOpen) {
      setter(prev => !prev);
      // Close other dropdowns
      if (setter !== setStudentDropdownOpen) setStudentDropdownOpen(false);
      if (setter !== setTeacherDropdownOpen) setTeacherDropdownOpen(false);
      if (setter !== setFeeDropdownOpen) setFeeDropdownOpen(false);
      if (setter !== setExpenseDropdownOpen) setExpenseDropdownOpen(false);
    } else {
      setter(prev => !prev);
    }
  };

  // Determine if a dropdown category itself should be visible based on its children's access
  const showStudentDropdown = hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER]);
  const showTeacherDropdown = hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER]);
  const showFeeDropdown = hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER]); // Teachers might need to see tuition status
  const showExpenseDropdown = hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN]);


  return (
    <nav className="main-navbar__container">
      <div className="main-navbar__left-section">
        <Link to="/user-dashboard" className="main-navbar__logo-link" onClick={handleLinkClick}>
          <img src={logo} alt="School Logo" className="main-navbar__logo-img" />
        </Link>
      </div>

      {/* Hamburger menu icon for mobile */}
      <button
        className={`main-navbar__hamburger-icon ${mobileMenuOpen ? 'main-navbar__hamburger-icon--open' : ''}`}
        onClick={toggleMobileMenu}
        aria-label="Toggle navigation menu"
      >
        <span className="main-navbar__hamburger-bar"></span>
        <span className="main-navbar__hamburger-bar"></span>
        <span className="main-navbar__hamburger-bar"></span>
      </button>

      <div
        className={`main-navbar__center-section ${
          mobileMenuOpen ? "main-navbar__center-section--open" : ""
        }`}
      >
        <ul className="main-navbar__links-list">
          {/* Dashboard - Accessible by all authenticated roles */}
          {hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER]) && (
            <li className="main-navbar__item">
              <Link to="/user-dashboard" className="main-navbar__link" onClick={handleLinkClick}>
                <i className="fas fa-home main-navbar__icon"></i> Dashboard
              </Link>
            </li>
          )}

          {/* Student Dropdown - Accessible by SuperAdmin, Admin, Teacher */}
          {showStudentDropdown && ( // Check if the parent dropdown should be visible at all
            <li
              className={`main-navbar__item main-navbar__dropdown ${studentDropdownOpen ? 'main-navbar__dropdown--open' : ''}`}
              onMouseEnter={() => !mobileMenuOpen && setStudentDropdownOpen(true)}
              onMouseLeave={() => !mobileMenuOpen && setStudentDropdownOpen(false)}
              onClick={() => handleDropdownToggle(setStudentDropdownOpen, studentDropdownOpen)}
            >
              <button className="main-navbar__dropdown-toggle">
                <i className="fas fa-user-graduate main-navbar__icon"></i> Student
              </button>
              {studentDropdownOpen && (
                <ul className="main-navbar__dropdown-menu">
                  {hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER]) && (
                    <li>
                      <Link to="/student-view" className="main-navbar__dropdown-link" onClick={handleLinkClick}>
                        <i className="fas fa-eye main-navbar__icon"></i> View Students
                      </Link>
                    </li>
                  )}
                  {hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN]) && ( // Only Admin and SuperAdmin can add
                    <li>
                      <Link to="/student-add" className="main-navbar__dropdown-link" onClick={handleLinkClick}>
                        <i className="fas fa-plus main-navbar__icon"></i> Add Students
                      </Link>
                    </li>
                  )}
                </ul>
              )}
            </li>
          )}

          {/* Teacher Dropdown - Accessible by SuperAdmin, Admin, Teacher */}
          {showTeacherDropdown && ( // Check if the parent dropdown should be visible at all
            <li
              className={`main-navbar__item main-navbar__dropdown ${teacherDropdownOpen ? 'main-navbar__dropdown--open' : ''}`}
              onMouseEnter={() => !mobileMenuOpen && setTeacherDropdownOpen(true)}
              onMouseLeave={() => !mobileMenuOpen && setTeacherDropdownOpen(false)}
              onClick={() => handleDropdownToggle(setTeacherDropdownOpen, teacherDropdownOpen)}
            >
              <button className="main-navbar__dropdown-toggle">
                <i className="fas fa-chalkboard-teacher main-navbar__icon"></i> Teacher
              </button>
              {teacherDropdownOpen && (
                <ul className="main-navbar__dropdown-menu">
                  {hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER]) && (
                    <li>
                      <Link to="/teacher-view" className="main-navbar__dropdown-link" onClick={handleLinkClick}>
                        <i className="fas fa-eye main-navbar__icon"></i> View Teachers
                      </Link>
                    </li>
                  )}
                  {hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN]) && (
                    <li>
                      <Link to="/teacher-add" className="main-navbar__dropdown-link" onClick={handleLinkClick}>
                        <i className="fas fa-plus main-navbar__icon"></i> Add Teacher
                      </Link>
                    </li>
                  )}
                  {hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN]) && (
                    <li>
                      <Link to="/teacher-salary-add" className="main-navbar__dropdown-link" onClick={handleLinkClick}>
                        <i className="fas fa-money-check-alt main-navbar__icon"></i> Record Salary
                      </Link>
                    </li>
                  )}
                  {hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN]) && (
                    <li>
                      <Link to="/teacher-salary-view" className="main-navbar__dropdown-link" onClick={handleLinkClick}>
                        <i className="fas fa-search-dollar main-navbar__icon"></i> View Salaries
                      </Link>
                    </li>
                  )}
                </ul>
              )}
            </li>
          )}

          {/* Fee Dropdown - Accessible by SuperAdmin, Admin, Teacher */}
          {showFeeDropdown && ( // Check if the parent dropdown should be visible at all
            <li
              className={`main-navbar__item main-navbar__dropdown ${feeDropdownOpen ? 'main-navbar__dropdown--open' : ''}`}
              onMouseEnter={() => !mobileMenuOpen && setFeeDropdownOpen(true)}
              onMouseLeave={() => !mobileMenuOpen && setFeeDropdownOpen(false)}
              onClick={() => handleDropdownToggle(setFeeDropdownOpen, feeDropdownOpen)}
            >
              <button className="main-navbar__dropdown-toggle">
                <i className="fas fa-money-bill-wave main-navbar__icon"></i> Fee
              </button>
              {feeDropdownOpen && (
                <ul className="main-navbar__dropdown-menu">
                  {hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER]) && (
                    <li>
                      <Link to="/fee/tution" className="main-navbar__dropdown-link" onClick={handleLinkClick}>
                        <i className="fas fa-eye main-navbar__icon"></i> View Tuition
                      </Link>
                    </li>
                  )}
                  {hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN]) && (
                    <li>
                      <Link to="/fee/pay" className="main-navbar__dropdown-link" onClick={handleLinkClick}>
                        <i className="fas fa-cash-register main-navbar__icon"></i> Record Payment
                      </Link>
                    </li>
                  )}
                  {hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN]) && (
                    <li>
                      <Link to="/fee/enroll" className="main-navbar__dropdown-link" onClick={handleLinkClick}>
                        <i className="fas fa-file-invoice main-navbar__icon"></i> Configure Fee
                      </Link>
                    </li>
                  )}
                  {hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN,ROLES.TEACHER]) && (
                    <li>
                      <Link to="/fee/report" className="main-navbar__dropdown-link" onClick={handleLinkClick}>
                        <i className="fas fa-chart-pie main-navbar__icon"></i> Fee Report
                      </Link>
                    </li>
                  )}
                  {hasAccess([ROLES.SUPERADMIN]) && (
                    <li>
                      <Link to="/fee/types" className="main-navbar__dropdown-link" onClick={handleLinkClick}>
                        <i className="fas fa-tags main-navbar__icon"></i> Fee Categories
                      </Link>
                    </li>
                  )}
                </ul>
              )}
            </li>
          )}

          {/* Expense Dropdown - Accessible by SuperAdmin, Admin */}
          {showExpenseDropdown && ( // Check if the parent dropdown should be visible at all
            <li
              className={`main-navbar__item main-navbar__dropdown ${expenseDropdownOpen ? 'main-navbar__dropdown--open' : ''}`}
              onMouseEnter={() => !mobileMenuOpen && setExpenseDropdownOpen(true)}
              onMouseLeave={() => !mobileMenuOpen && setExpenseDropdownOpen(false)}
              onClick={() => handleDropdownToggle(setExpenseDropdownOpen, expenseDropdownOpen)}
            >
              <button className="main-navbar__dropdown-toggle">
                <i className="fas fa-dollar-sign main-navbar__icon"></i> Expense
              </button>
              {expenseDropdownOpen && (
                <ul className="main-navbar__dropdown-menu">
                  {hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN]) && (
                    <li> 
                      <Link to="/expense-entry" className="main-navbar__dropdown-link" onClick={handleLinkClick}>
                        <i className="fas fa-file-alt main-navbar__icon"></i> Record Expense
                      </Link>
                    </li>
                  )}
                  {hasAccess([ROLES.SUPERADMIN, ROLES.ADMIN]) && (
                    <li>
                      <Link to="/expense-report" className="main-navbar__dropdown-link" onClick={handleLinkClick}>
                        <i className="fas fa-chart-line main-navbar__icon"></i> Expense Report
                      </Link>
                    </li>
                  )}
                </ul>
              )}
            </li>
          )}

          {/* Add Account Link - Accessible by SuperAdmin ONLY */}
          {hasAccess([ROLES.SUPERADMIN]) && (
            <li className="main-navbar__item">
              <Link to="/add-account" className="main-navbar__link" onClick={handleLinkClick}>
                <i className="fas fa-user-plus main-navbar__icon"></i> Add Account
              </Link>
            </li>
          )}
        </ul>
      </div>

      <div className="main-navbar__right-section">
        {/* Display User Role and Name */}
        {userRole && userName && (
          <span className="main-navbar__user-info">
            {userRole}: {userName}
          </span>
        )}

        {/* Logout Button */}
        <button className="main-navbar__logout-button" onClick={handleLogout}>
          <i className="fas fa-sign-out-alt main-navbar__icon"></i> Logout
        </button>
      </div>
    </nav>
  );
};

export default AppNavbar;
