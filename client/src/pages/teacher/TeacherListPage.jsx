import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";

// Import API services
import { teacherApi } from "../../services/apiService";

// Reusable components
import SearchBar from "../../components/searchbar/ReportSearchBar";
import ConfirmationModal from "../../components/confirmation/ConfirmationModal";
import { useAuth } from "../../context/AuthContext";

import "./teacher-list-page.css"; // Your dedicated CSS file for this page

const ViewTeacher = () => {
  const navigate = useNavigate();

  // State variables for data fetching and display
  const [searchQuery, setSearchQuery] = useState("");
  const [teachers, setTeachers] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [searchType, setSearchType] = useState("id");
  const [loading, setLoading] = useState(false); // For initial fetch and pagination

  // State variables for delete confirmation (now incorporated directly)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [teacherToDeleteId, setTeacherToDeleteId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false); // Specific loading state for delete operation

  // Handler for navigating to the edit teacher page
  const handleEdit = useCallback(
    (teacher) => {
      navigate("/teacher-add", {
        state: {
          teacher: teacher,
          from: "/teacher-view",
        },
      });
    },
    [navigate]
  );

  // Function to fetch teacher data from the API
  const fetchTeachers = useCallback(
    async (pageNum = 1, query = "", currentSearchType = "id") => {
      setLoading(true); // Set loading to true when fetch starts
      try {
        let data;
        if (query.trim()) {
          data = await teacherApi.searchTeachers(
            currentSearchType,
            query.trim(),
            pageNum
          );
        } else {
          data = await teacherApi.getTeachers(pageNum);
        }

        setTeachers(data.teachers || []);
        setHasMore(data.hasMore ?? false); // Default to false if hasMore is undefined
      } catch (err) {
        console.error("Fetch error:", err);
        toast.error(
          err.message || "Failed to fetch teachers. Please try again."
        );
        setTeachers([]); // Clear teachers on error
        setHasMore(false); // No more data on error
      } finally { 
        setLoading(false); // Set loading to false when fetch ends
      }
    },
    [] // Dependencies: Empty array because teacherApi is stable
  );
  const { userRole } = useAuth(); // Destructure userRole AND loadingAuth

  // Determine if the current user has admin or superadmin role
  // Added .toLowerCase() for case-insensitivity, which is good practice.
  const isAdminOrSuperAdmin =
    userRole && (userRole.toLowerCase() === "admin" || userRole.toLowerCase() === "superadmin");

  // Effect to reset page to 1 when search query or type changes
  useEffect(() => {
    setPage(1);
  }, [searchQuery, searchType]);

  // Effect to fetch teachers when page, search query, or search type changes (with debounce)
  useEffect(() => {
    const delay = setTimeout(() => {
      fetchTeachers(page, searchQuery.trim(), searchType);
    }, 300);
    return () => clearTimeout(delay);
  }, [page, searchQuery, searchType, fetchTeachers]);

  // Pagination: Navigate to the next page
  const handleNext = useCallback(() => {
    if (hasMore && !loading && !isDeleting) {
      setPage((prev) => prev + 1);
    }
  }, [hasMore, loading, isDeleting]);

  // Pagination: Navigate to the previous page
  const handlePrev = useCallback(() => {
    if (page > 1 && !loading && !isDeleting) {
      setPage((prev) => prev - 1);
    }
  }, [page, loading, isDeleting]);

  // Trigger search on button click or Enter key (handled by SearchBar)
  const handleSearch = useCallback(() => {
    setPage(1); // Reset to first page for new search
  }, []);

  // Clear search input and reset page
  const handleClear = useCallback(() => {
    setSearchQuery("");
    setPage(1); // Reset to first page for clear
  }, []);

  // Handler for initial delete click (shows confirmation popup)
  const handleDeleteClick = useCallback((teacherId) => {
    setTeacherToDeleteId(teacherId);
    setShowDeleteConfirm(true);
  }, []);

  // Handler for confirming delete action
  const confirmDelete = useCallback(async () => {
    setShowDeleteConfirm(false); // Hide the popup immediately
    if (!teacherToDeleteId) return; // Should not happen if logic is correct

    setIsDeleting(true); // Show loading spinner during deactivation
    try {
      await teacherApi.deactivateTeacher(teacherToDeleteId);
      toast.success("Teacher deactivated successfully!");
      // Refresh list from the current page to maintain context
      fetchTeachers(page, searchQuery.trim(), searchType);
    } catch (error) {
      console.error("Deactivation error:", error);
      toast.error(error.message || "Failed to deactivate teacher.");
    } finally {
      setIsDeleting(false); // Hide loading spinner
      setTeacherToDeleteId(null); // Clear the ID after action
    }
  }, [teacherToDeleteId, page, searchQuery, searchType, fetchTeachers]); // Dependencies for confirmDelete

  // Handler for canceling delete action
  const cancelDelete = useCallback(() => {
    setShowDeleteConfirm(false);
    setTeacherToDeleteId(null); // Clear the ID
  }, []);

  // Helper to get initials for avatar
  const getInitials = useCallback((name) => {
    if (!name) return "";
    const parts = name.split(" ");
    if (parts.length > 1) {
      return parts[0][0] + parts[parts.length - 1][0];
    }
    return parts[0][0];
  }, []);

  const handleSearchTypeChange = useCallback((newType) => {
    setSearchType(newType); // Update the search type
    setSearchQuery(""); // <-- THIS IS THE KEY CHANGE: Clear the search query
    setPage(1); // Reset to the first page for the new search type
  }, []);

  return (
    <div className="teacher-view-page__container">
      {/* Search Bar Section */}
      <div className="teacher-view-page__search-section">
        <SearchBar
          dropdownOptions={["id", "name"]}
          selectedOption={searchType}
          onOptionChange={handleSearchTypeChange}
          value={searchQuery}
          onChange={setSearchQuery}
          onSearch={handleSearch}
          onClear={handleClear}
          showClear={!!searchQuery}
        />
      </div>

      <h2 className="teacher-view-page__heading">Teachers List</h2>

      {/* Teacher Cards Grid */}
      <div className="teacher-view-page__grid-container">
        {loading ? (
          <div className="teacher-view-page__spinner-container">
            <div className="teacher-view-page__spinner"></div>
            <p>Loading teachers...</p>
          </div>
        ) : teachers.length === 0 ? (
          <div className="teacher-view-page__no-data">
            No teachers found matching your criteria.
          </div>
        ) : (
          teachers.map((teacher) => {
            const {
              _id,
              teacherId,
              teacherName,
              email,
              phone,
              classes, // Array of assigned classes
            } = teacher;

            const hasClasses = Array.isArray(classes) && classes.length > 0;

            return (
              <div key={_id} className="teacher-view-page__card">
                <div className="teacher-view-page__card-header">
                  <div className="teacher-view-page__avatar">
                    {getInitials(teacherName)}
                  </div>
                  <div>
                    <h3 className="teacher-view-page__card-title">
                      {teacherName}
                    </h3>
                    <p className="teacher-view-page__card-id">
                      ID: {teacherId}
                    </p>
                  </div>
                </div>

                <div className="teacher-view-page__card-details">
                  <div className="teacher-view-page__detail-item">
                    <span className="teacher-view-page__detail-label">
                      Email:
                    </span>
                    <span>{email}</span>
                  </div>
                  <div className="teacher-view-page__detail-item">
                    <span className="teacher-view-page__detail-label">
                      Phone:
                    </span>
                    <span>{phone}</span>
                  </div>
                  <div className="teacher-view-page__detail-item">
                    <span className="teacher-view-page__detail-label">
                      Classes:
                    </span>
                    {hasClasses ? (
                      <ul className="teacher-view-page__classes-list">
                        {classes.map((cls) => (
                          <li
                            key={cls._id || `${cls.class_name}-${cls.section}`}
                          >
                            {cls.class_name} ({cls.section})
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="teacher-view-page__no-classes">
                        No classes assigned
                      </span>
                    )}
                  </div>
                </div>

                

                {isAdminOrSuperAdmin && (
                  <div className="teacher-view-page__card-actions">
                    <button
                      className="teacher-view-page__action-button teacher-view-page__action-button--edit"
                      title="Edit"
                      onClick={() => handleEdit(teacher)}
                      disabled={isDeleting} // Disable during delete operation
                    >
                      <i className="fas fa-edit"></i> Edit
                    </button>
                    <button
                      className="teacher-view-page__action-button teacher-view-page__action-button--delete"
                      title="Deactivate"
                      onClick={() => handleDeleteClick(_id)} // Use local handler
                      disabled={isDeleting} // Disable during delete operation
                    >
                      {isDeleting && teacherToDeleteId === _id ? (
                        <>
                          <span className="teacher-view-page__spinner--small"></span>{" "}
                          Deactivating...
                        </>
                      ) : (
                        <>
                          <i className="fas fa-trash-alt"></i> Deactivate
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Pagination Controls */}
      <div className="teacher-view-page__pagination">
        <button
          onClick={handlePrev}
          disabled={page === 1 || loading || isDeleting}
          className="teacher-view-page__pagination-button"
        >
          Previous
        </button>
        <span className="teacher-view-page__pagination-info">Page {page}</span>
        <button
          onClick={handleNext}
          disabled={!hasMore || loading || isDeleting}
          className="teacher-view-page__pagination-button"
        >
          Next
        </button>
      </div>

      {/* Delete Confirmation Modal (now using the reusable component) */}
      {showDeleteConfirm && (
        <ConfirmationModal
          message="Are you sure you want to deactivate this teacher?"
          onConfirm={confirmDelete} // Call the local confirmDelete function
          onCancel={cancelDelete} // Call the local cancelDelete function
          isLoading={isDeleting} // Pass the specific deleting state to the modal
        />
      )}
      <ToastContainer
        position="top-right"
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
      />
    </div>
  );
};

export default ViewTeacher;
