import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast,ToastContainer } from "react-toastify";

import "./student-list-page.css";
import SearchBar from "../../components/searchbar/ReportSearchBar";
// IMPORT studentApi from your apiService.jsx
import { studentApi } from "../../services/apiService"; // Adjust path as needed
import ConfirmationModal from "../../components/confirmation/ConfirmationModal";

import { useAuth } from "../../context/AuthContext";

// --- Custom Hook for Delete Confirmation ---
const useDeleteConfirmation = () => {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [studentToDeleteId, setStudentToDeleteId] = useState(null);

  const handleDeleteClick = useCallback((studentId) => {
    setStudentToDeleteId(studentId);
    setShowDeleteConfirm(true);
  }, []);

  const confirmDelete = useCallback(() => {
    setShowDeleteConfirm(false);
    return studentToDeleteId;
  }, [studentToDeleteId]);

  const cancelDelete = useCallback(() => {
    setShowDeleteConfirm(false);
    setStudentToDeleteId(null);
  }, []);

  return {
    showDeleteConfirm,
    studentToDeleteId,
    handleDeleteClick,
    confirmDelete,
    cancelDelete,
  };
};

// --- Main Component ---
const ViewStudent = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [students, setStudents] = useState([]);
  const [page, setPage] = useState(1);
  const [searchType, setSearchType] = useState("id");
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const navigate = useNavigate();
  const {
    showDeleteConfirm,
    studentToDeleteId,
    handleDeleteClick,
    confirmDelete,
    cancelDelete,
  } = useDeleteConfirmation();

  const { userRole } = useAuth();
  const isAdminOrSuperAdmin =
    userRole === "admin" || userRole === "superadmin";

  const handleEdit = useCallback(
    (student) => {
      navigate("/student-add", {
        state: {
          student: student,
          from: "/student-view",
        },
      });
    },
    [navigate]
  );

  // Function to fetch student data from the API
  const fetchStudents = useCallback(
    async (pageNum, query, currentSearchType) => {
      setLoading(true);
      try {
        // Use studentApi.fetchStudents directly
        const data = await studentApi.fetchStudents(
          pageNum,
          query,
          currentSearchType
        );
        setStudents(data.students || []);
        setHasMore(data.hasMore ?? false);
      } catch (err) {
        console.error("Fetch error:", err);
        toast.error(
          err.message || "Failed to fetch students. Please try again."
        );
        setStudents([]);
        setHasMore(false);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Handler for confirming delete action
  const handleConfirmDelete = async () => {
    const idToDeactivate = confirmDelete();
    if (!idToDeactivate) return;

    setIsDeleting(true);
    try {
      // Use studentApi.deactivateStudent directly
      // Assuming your backend responds with { message: "Student deactivated successfully" }
      await studentApi.deactivateStudent(idToDeactivate);
      toast.success("Student deactivated successfully!"); // Use the message from the backend
      fetchStudents(page, searchQuery.trim(), searchType); // Refresh list
    } catch (err) {
      console.error("Error deactivating student:", err);
      toast.error(
        err.message || "Something went wrong while deactivating the student!"
      );
    } finally {
      setIsDeleting(false);
    }
  };

  // Reset page to 1 when search query or type changes
  useEffect(() => {
    setPage(1);
  }, [searchQuery, searchType]);

  // Debounced effect for fetching students when page, searchQuery, or searchType changes
  useEffect(() => { 
    const delayDebounce = setTimeout(() => {
      fetchStudents(page, searchQuery.trim(), searchType);
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [page, searchQuery, searchType, fetchStudents]);

  // Pagination: Navigate to the next page
  const handleNext = useCallback(() => {
    if (hasMore && !loading && !isDeleting) {
      // Ensure not deleting either
      setPage((prevPage) => prevPage + 1);
    }
  }, [hasMore, loading, isDeleting]);

  // Pagination: Navigate to the previous page
  const handlePrev = useCallback(() => {
    if (page > 1 && !loading && !isDeleting) {
      // Ensure not deleting either
      setPage((prevPage) => prevPage - 1);
    }
  }, [page, loading, isDeleting]);

  // Trigger search on button click or Enter key (handled by SearchBar)
  const handleSearch = useCallback(() => {
    setPage(1);
  }, []);

  // Clear search input and reset page
  const handleClear = useCallback(() => {
    setSearchQuery("");
    setPage(1);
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
    <div className="student-view__container">
      {/* Search Bar Section */}
      <div className="student-view__search-section ">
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

      <h2 className="student-view__heading">Students List</h2>

      {/* Student Cards Grid */}
      <div className="student-view__grid-container">
        {loading ? (
          <div className="student-view__spinner-container">
            <div className="student-view__spinner"></div>
            <p>Loading students...</p>
          </div>
        ) : students.length === 0 ? (
          <div className="student-view__no-data">
            No students found matching your criteria.
          </div>
        ) : (
          students.map((student) => {
            const {
              _id,
              studentId,
              studentName,
              classRef,
              contactName,
              contactPhone,
              teachers,
            } = student;

            const className = student.classRef?.class_name || "N/A";
            const section = student.classRef?.section || "N/A";
            const hasTeachers = Array.isArray(teachers) && teachers.length > 0;

            return (
              <div key={_id} className="student-card">
                <div className="student-card__header">
                  <div className="student-card__avatar">
                    {getInitials(studentName)}
                  </div>
                  <div>
                    <h3 className="student-card__title">{studentName}</h3>
                    <p className="student-card__id">ID: {studentId}</p>
                  </div>
                </div>

                <div className="student-card__details">
                  <div className="student-card__detail-item">
                    <span className="student-card__detail-label">Class:</span>
                    <span>{className}</span>
                  </div>
                  <div className="student-card__detail-item">
                    <span className="student-card__detail-label">Section:</span>
                    <span>{section}</span>
                  </div>
                  <div className="student-card__detail-item">
                    <span className="student-card__detail-label">Contact:</span>
                    <span>{contactName}</span>
                  </div>
                  <div className="student-card__detail-item">
                    <span className="student-card__detail-label">Phone:</span>
                    <span>{contactPhone}</span>
                  </div>
                  <div className="student-card__detail-item">
                    <span className="student-card__detail-label">
                      Teachers:
                    </span>
                    {hasTeachers ? (
                      <ul className="student-card__teachers-list">
                        {teachers.map((teacher) => (
                          <li key={teacher.teacherId || teacher.teacherName}>
                            {teacher.teacherName || "Unknown Teacher"} (
                            {teacher.teacherId || "N/A"})
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="student-card__no-teachers">
                        No teachers assigned
                      </span>
                    )}
                  </div>
                </div>

                {/* Conditional Rendering for Edit and Deactivate Buttons */}
                {isAdminOrSuperAdmin && (
                  <div className="student-card__actions">
                    <button
                      className="student-view__action-button student-view__action-button--edit"
                      title="Edit"
                      onClick={() => handleEdit(student)}
                      disabled={isDeleting}
                    >
                      <i className="fas fa-edit"></i> Edit
                    </button>
                    <button
                      className="student-view__action-button student-view__action-button--delete"
                      title="Deactivate"
                      onClick={() => handleDeleteClick(_id)}
                      disabled={isDeleting}
                    >
                      {isDeleting && studentToDeleteId === _id ? (
                        <>
                          <span className="student-view__spinner--small"></span>{" "}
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
      <div className="student-view__pagination ">
        <button
          onClick={handlePrev}
          disabled={page === 1 || loading || isDeleting}
          className="student-view__pagination-button"
        >
          Previous
        </button>
        <span className="student-view__pagination-info">Page {page}</span>
        <button
          onClick={handleNext}
          disabled={!hasMore || loading || isDeleting}
          className="student-view__pagination-button"
        >
          Next
        </button>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <ConfirmationModal
          message="Are you sure you want to deactivate this student?"
          onConfirm={handleConfirmDelete}
          onCancel={cancelDelete}
          isLoading={isDeleting}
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

export default ViewStudent;
