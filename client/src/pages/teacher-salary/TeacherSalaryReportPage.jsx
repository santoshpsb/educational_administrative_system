import React, { useState, useEffect } from "react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

// Import the teacherSalaryApi from your apiService
import { teacherSalaryApi } from "../../services/apiService"; // Adjust path as necessary

import "./teacher-salary-report-page.css"; // CSS file for teacher salary view

const TeacherSalaryView = () => {
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  // States to store the month/year of the CURRENTLY DISPLAYED report
  const [displayedMonth, setDisplayedMonth] = useState(new Date().getMonth() + 1);
  const [displayedYear, setDisplayedYear] = useState(new Date().getFullYear());

  const [reportData, setReportData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [reportAttempted, setReportAttempted] = useState(false); // Tracks if a report generation has been attempted

  // Function to format currency
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  // Function to fetch report data
  const fetchReport = async (month, year, pageNum = 1) => {
    setLoading(true);
    setReportData([]); // Clear previous data when fetching new report
    toast.dismiss(); // Dismiss any previous toasts

    try {
      // Use teacherSalaryApi to view the report
      const json = await teacherSalaryApi.viewReport(year, month, pageNum);

      setReportData(json.data || []);
      setPage(json.page || 1);
      setTotalPages(json.totalPages || 1);

      // ONLY update displayed month/year if the fetch was successful
      setDisplayedMonth(month);
      setDisplayedYear(year);

      if (json.data && json.data.length === 0) {
        toast.info("No salary records found for the selected month and year.");
      }
    } catch (err) {
      console.error("Fetch error:", err);
      // apiService now throws errors with a 'message' property
      toast.error(err.message || "Unexpected error occurred while fetching report.");
      // If there's an error, clear displayed data
      setReportData([]);
      setPage(1);
      setTotalPages(1);
      // On error, the displayed month/year should ideally reflect the *attempted* search
      setDisplayedMonth(month); // Keep displayed month/year aligned with the attempted search
      setDisplayedYear(year);
    } finally {
      setLoading(false);
      setReportAttempted(true); // Mark that a report generation attempt has occurred
    }
  };

  // The useEffect will now ONLY trigger for pagination when the 'page' state changes,
  // assuming a report has already been attempted.
  useEffect(() => {
    // Only fetch if a report has been attempted AND the page changes
    // This prevents initial load fetching and also prevents re-fetching when month/year selectors change
    if (reportAttempted) {
      // Use displayedMonth/displayedYear for pagination fetches
      fetchReport(displayedMonth, displayedYear, page);
    }
  }, [page]); // Dependency now only on 'page', not on displayedMonth/displayedYear

  // Handler for generating report (explicitly triggered by button click)
  const handleGenerateReport = () => {
    // When "View Report" is clicked, always start a new fetch for the selected month/year
    // and reset to page 1.
    setPage(1); // Set page to 1 first
    fetchReport(selectedMonth, selectedYear, 1); // Then fetch the report for the selected period
  };

  // Handler for page change in pagination
  const handlePageChange = (newPage) => {
    setPage(newPage); // This will trigger the useEffect to fetch data for the new page
  };

  const handleDownloadPdf = async () => {
    const year = displayedYear; // Use displayedYear for PDF to match the report
    const month = displayedMonth; // Use displayedMonth for PDF to match the report
    toast.dismiss(); // Dismiss any previous toasts
    toast.info("Generating PDF, please wait...", { autoClose: false }); // Show loading toast

    try {
      // Use teacherSalaryApi to export PDF
      const blob = await teacherSalaryApi.exportPdf(year, month);

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Teacher_Salary_Report_${month}_${year}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.dismiss(); // Dismiss loading toast
      toast.success("PDF report downloaded successfully!");
    } catch (error) {
      console.error("Download error:", error);
      toast.dismiss(); // Dismiss loading toast
      // apiService now throws errors with a 'message' property
      toast.error(`Error downloading PDF: ${error.message || "Unknown error"}`);
    }
  };

  return (
    <div className="teacher-salary-view__container">
      <h1 className="teacher-salary-view__heading">Teacher Salary Report</h1>

      {/* Controls Section */}
      <div className="teacher-salary-view__card teacher-salary-view__controls-section">
        <h3 className="teacher-salary-view__section-heading">Select Report Period</h3>
        <div className="teacher-salary-view__control-group">
          <label htmlFor="month" className="teacher-salary-view__label">
            Month:
          </label>
          <div className="teacher-salary-view__input-with-icon">
            <i className="fas fa-calendar-alt teacher-salary-view__input-icon"></i>
            <select
              id="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
              disabled={loading}
              className="teacher-salary-view__select-input"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  {new Date(0, m - 1).toLocaleString("en-US", { month: "long" })}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="teacher-salary-view__control-group">
          <label htmlFor="year" className="teacher-salary-view__label">
            Year:
          </label>
          <div className="teacher-salary-view__input-with-icon">
            <i className="fas fa-calendar-alt teacher-salary-view__input-icon"></i>
            <select
              id="year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              disabled={loading}
              className="teacher-salary-view__select-input"
            >
              {Array.from(
                { length: 5 },
                (_, i) => new Date().getFullYear() - 2 + i
              ).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          className="teacher-salary-view__action-button teacher-salary-view__action-button--generate"
          onClick={handleGenerateReport}
          disabled={loading}
        >
          {loading && reportData.length === 0 ? ( // Only show spinner for initial load/empty data
            <>
              <span className="teacher-salary-view__spinner"></span> Loading...
            </>
          ) : (
            <>
              <i className="fas fa-chart-bar"></i> View Report
            </>
          )}
        </button>
      </div>

      {/* Report Data Section */}
      {loading && reportData.length === 0 && reportAttempted ? (
        <div className="teacher-salary-view__spinner-container">
          <div className="teacher-salary-view__spinner"></div>
          <p>Fetching report data...</p> {/* Added text for better UX */}
        </div>
      ) : reportData.length > 0 ? (
        <div className="teacher-salary-view__card teacher-salary-view__table-wrapper">
          <h2 className="teacher-salary-view__report-title">
            Report for{" "}
            {new Date(0, displayedMonth - 1).toLocaleString("en-US", {
              month: "long",
            })}{" "}
            {displayedYear}
          </h2>
          <table className="teacher-salary-view__salary-table">
            <thead>
              <tr>
                <th>Teacher ID</th>
                <th>Teacher Name</th>
                <th>Working Days</th>
                <th>Full Day Leaves</th>
                <th>Half Day Leaves</th>
                <th>Present Days</th>
                <th>Monthly Salary</th>
                <th>Salary To Be Paid</th>
              </tr>
            </thead>
            <tbody>
              {reportData.map((row) => (
                <tr key={row.teacherId}>
                  <td>{row.teacherId}</td>
                  <td>{row.teacherName}</td>
                  <td>{row.workingDays}</td>
                  <td>{row.fullAbsents}</td>
                  <td>{row.halfAbsents}</td>
                  <td>{row.presentDays}</td> 
                  <td>{formatCurrency(row.monthlySalary)}</td>
                  <td>{formatCurrency(row.salaryToBePaid)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Pagination Controls */}
          <div className="teacher-salary-view__pagination">
            <button
              onClick={() => handlePageChange(page - 1)}
              disabled={page === 1 || loading}
              className="teacher-salary-view__pagination-button"
            >
              Previous
            </button>
            <span className="teacher-salary-view__pagination-info">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => handlePageChange(page + 1)}
              disabled={page === totalPages || loading}
              className="teacher-salary-view__pagination-button"
            >
              Next
            </button>
          </div>
          <button
            onClick={handleDownloadPdf}
            className="teacher-salary-view__action-button teacher-salary-view__action-button--download"
            disabled={loading || reportData.length === 0}
          >
            <i className="fas fa-file-pdf"></i> Download PDF Report
          </button>
        </div>
      ) : (
        // Only show "No data" message if report has been generated and no data is found
        !loading && reportAttempted && (
          <div className="teacher-salary-view__no-data">
            No salary records found for the selected month and year.
          </div>
        )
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

export default TeacherSalaryView;