import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { studentFeeReportApi } from "../../../services/apiService";
import SearchBar from "../../../components/searchbar/ReportSearchBar";
import "react-toastify/dist/ReactToastify.css";
import "./student-overall-fee-report.css";
import { useAuth } from "../../../context/AuthContext";

const LIMIT = 25; // Represents the number of items per page

const FeeOverview = () => {
  const [academicYears, setAcademicYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState("");
  const [searchType, setSearchType] = useState("id");
  const [searchTerm, setSearchTerm] = useState("");
  const [overview, setOverview] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const navigate = useNavigate();

  const { userRole } = useAuth();
  const ADMIN_ONLY_ROLES = ["superadmin", "admin"];

  // --- Effect to fetch academic years on component mount ---
  useEffect(() => {
    const fetchYears = async () => {
      try {
        const data = await studentFeeReportApi.getAcademicYears();
        setAcademicYears(data.years || []);
      } catch (err) {
        console.error("Error fetching years:", err);
        toast.error(err.message || "Failed to load academic years.");
      }
    };
    fetchYears();
  }, []);

  // --- Function to fetch the main overview data ---
  const fetchOverview = useCallback(
    async (page) => {
      if (!selectedYear) {
        setOverview(null);
        return;
      }

      setLoading(true);
      try {
        const params = {
          year: selectedYear,
          search: searchTerm.trim(),
          type: searchType,
          page: page,
        };
        const data = await studentFeeReportApi.fetchFeeOverview(params);

        setOverview(data);
        setCurrentPage(data.currentPage);

        if (data.students.length === 0 && searchTerm.trim() !== "") {
          toast.info("No matching records found for your search criteria.");
        } else if (data.students.length === 0 && data.totalPages === 0) {
          toast.info("No fee records found for the selected academic year.");
        }
      } catch (err) {
        console.error("Error fetching fee overview:", err);
        setOverview(null);
        toast.error(err.message || "Error fetching fee overview.");
      } finally {
        setLoading(false);
      }
    },
    [selectedYear, searchTerm, searchType]
  );

  // --- Debounced effect for fetching data when dependencies change ---
  useEffect(() => {
    if (!selectedYear) {
      setOverview(null);
      return;
    }

    // Debounce to prevent API calls on every keystroke
    const delayDebounce = setTimeout(() => {
      fetchOverview(currentPage);
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [currentPage, selectedYear, searchTerm, searchType, fetchOverview]);

  // --- Handler Functions ---
  const handleSearch = () => {
    setCurrentPage(1);
    fetchOverview(1); // Trigger fetch immediately on button click
  };

  const handleClear = () => {
    setSearchTerm("");
    setCurrentPage(1);
  };

  const handlePageChange = (newPage) => {
    if (overview && newPage > 0 && newPage <= overview.totalPages) {
      setCurrentPage(newPage);
    }
  };

  const handleDownloadPDF = async () => {
    if (!selectedYear) {
      toast.error("Please select an academic year to download the report.");
      return;
    }
    toast.info("Generating your PDF report...", { autoClose: 1000 });
    setIsDownloadingPdf(true);
    try {
      const payload = {
        year: selectedYear,
        search: searchTerm.trim(),
        type: searchType,
      };
      const blob = await studentFeeReportApi.downloadFeeOverviewPdf(payload);

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `Fee_Overview_${selectedYear}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url); // Clean up the object URL
      toast.success("PDF report downloaded successfully!");
    } catch (err) {
      console.error("PDF download failed:", err);
      toast.error(err.message || "Failed to download PDF. Please try again.");
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div className="fee-report__page-container">
      <div className="fee-report__content-wrapper">
        <h2 className="fee-report__title">Student Fee Overview</h2>

        <div className="fee-report__controls-card">
          <h3 className="fee-report__section-heading">Select Academic Year</h3>
          <div className="fee-report__input-group">
            <label htmlFor="academic-year" className="fee-report__label">
              Academic Year:
            </label>
            <div className="fee-report__input-with-icon">
              <i className="fas fa-calendar-alt fee-report__input-icon"></i>
              <select
                id="academic-year"
                className="fee-report__select-input"
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value);
                  setSearchTerm("");
                  setCurrentPage(1);
                }}
              >
                <option value="">-- Select Year --</option>
                {academicYears.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {selectedYear && (
          <div className="fee-report__search-card">
            <h3 className="fee-report__section-heading">Search Students</h3>
            <SearchBar
              dropdownOptions={["id", "name"]}
              selectedOption={searchType}
              onOptionChange={setSearchType}
              value={searchTerm}
              onChange={setSearchTerm}
              onSearch={handleSearch}
              onClear={handleClear}
              placeholder="Search by ID or Name..."
              buttonText="Search Fees"
              showClear={!!searchTerm}
            />
          </div>
        )}

        {loading && (
          <div className="fee-report__loading-spinner">
            <div className="fee-report__spinner"></div>
            <p>Loading Fee Data...</p>
          </div>
        )}

        {overview && !loading && (
          <div className="fee-report__table-card">
            <h3 className="fee-report__section-heading">Fee Details</h3>
            <div className="fee-report__table-container">
              <table className="fee-report__table">
                <thead>
                  <tr>
                    <th className="fee-report__table-header">S. No</th>
                    <th className="fee-report__table-header">Student Name</th>
                    <th className="fee-report__table-header">Student ID</th>
                    {overview.activeCategories.map((cat) => (
                      <React.Fragment key={cat}>
                        <th className="fee-report__table-header">
                          {cat} Actual
                        </th>
                        <th className="fee-report__table-header">{cat} Due</th>
                      </React.Fragment>
                    ))}
                    <th className="fee-report__table-header">Total Due</th>
                    {ADMIN_ONLY_ROLES.includes(userRole) && (
                      <th className="fee-report__table-header">Actions</th>
                    )}{" "}
                  </tr>
                </thead>
                <tbody>
                  {overview.students.length === 0 ? (
                    <tr>
                      <td
                        colSpan={ overview.activeCategories.length}
                        className="fee-report__no-records"
                      >
                        No matching records found.
                      </td>
                    </tr>
                  ) : (
                    overview.students.map((student, index) => {
                      const serialNo = (currentPage - 1) * LIMIT + index + 1;
                      const hasDue = student.totalDue > 0;
                      return (
                        <tr
                          key={student.studentId}
                          className={
                            hasDue
                              ? "fee-report__table-row--has-due"
                              : "fee-report__table-row--paid-off"
                          }
                        >
                          <td className="fee-report__table-data">{serialNo}</td>
                          <td className="fee-report__table-data">
                            {student.studentName}
                          </td>
                          <td className="fee-report__table-data">
                            {student.studentId}
                          </td>
                          {overview.activeCategories.map((cat) => {
                            const actual = student.actual?.[cat];
                            const paid = student.paid?.[cat] || 0;
                            const discount =
                              cat === "tuition" ? student.discount || 0 : 0;
                            const due =
                              actual != null
                                ? Math.max(actual - (paid + discount), 0)
                                : null;
                            return (
                              <React.Fragment
                                key={`${student.studentId}-${cat}`}
                              >
                                <td className="fee-report__table-data">
                                  {actual != null ? `₹${actual}` : "--"}
                                </td>
                                <td className="fee-report__table-data">
                                  {actual != null ? `₹${due}` : "--"}
                                </td>
                              </React.Fragment>
                            );
                          })}
                          <td className="fee-report__table-data fee-report__total-due">
                            <strong>
                              {student.totalDue != null
                                ? `₹${student.totalDue}`
                                : "--"}
                            </strong>
                          </td>
                          {ADMIN_ONLY_ROLES.includes(userRole) && (
                            <td className="fee-report__table-data">
                              <button
                                className="fee-report__details-button"
                                onClick={() =>
                                  navigate(
                                    `/fee/desc/${student.studentId}?year=${selectedYear}`
                                  )
                                }
                              >
                                View Details
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {overview.totalPages > 1 && (
              <div className="fee-report__pagination-controls">
                <button
                  className="fee-report__pagination-button"
                  disabled={currentPage === 1}
                  onClick={() => handlePageChange(currentPage - 1)}
                >
                  <i className="fas fa-chevron-left"></i> Previous
                </button>
                <span className="fee-report__pagination-info">
                  Page {currentPage} of {overview.totalPages}
                </span>
                <button
                  className="fee-report__pagination-button"
                  disabled={currentPage === overview.totalPages}
                  onClick={() => handlePageChange(currentPage + 1)}
                >
                  Next <i className="fas fa-chevron-right"></i>
                </button>
              </div>
            )}

            <div className="fee-report__pdf-download-block">
              <button
                className="fee-report__download-button"
                onClick={handleDownloadPDF}
                disabled={
                  isDownloadingPdf ||
                  !selectedYear ||
                  overview.students.length === 0
                }
              >
                {isDownloadingPdf ? (
                  <>
                    <span className="fee-report__spinner"></span> Generating
                    PDF...
                  </>
                ) : (
                  <>
                    <i className="fas fa-file-pdf"></i> Download PDF Report
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FeeOverview;
