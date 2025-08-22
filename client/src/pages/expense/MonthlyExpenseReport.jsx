import React, { useState, useEffect } from "react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { useAuth } from "../../context/AuthContext";
import { expenseApi } from "../../services/apiService"; 
import "./monthly-expense-report.css";

const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const currentMonth = new Date().getMonth();
const currentYear = new Date().getFullYear();

const MonthlyExpenseReport = () => {
  const [month, setMonth] = useState(currentMonth);
  const [year, setYear] = useState(currentYear);
  const [displayedMonth, setDisplayedMonth] = useState(null);
  const [displayedYear, setDisplayedYear] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [reportAttempted, setReportAttempted] = useState(false);
  const [totalMonthlyExpense, setTotalMonthlyExpense] = useState(0);

  // We can use the useAuth hook if we need role-based access for this report
  // const { userRole } = useAuth(); 

  const fetchExpenses = async (monthToFetch, yearToFetch, pageNum) => {
    setLoading(true);
    try {
      const data = await expenseApi.getExpensesReport(yearToFetch, monthToFetch + 1, pageNum);

      setExpenses(data.expenses);
      setTotalPages(data.totalPages);
      setTotalMonthlyExpense(data.totalMonthlyExpense);
      // The API response should include a 'hasMore' field or you can derive it from totalPages and pageNum
      // setHasMore(pageNum < data.totalPages);
    } catch (err) {
      console.error("Failed to fetch expenses", err);
      toast.error(err.message || "Failed to load expenses report. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleViewReport = () => {
    setReportAttempted(true);
    setDisplayedMonth(month);
    setDisplayedYear(year);
    setPage(1); // Always reset to page 1 for a new report
  };
  
  const handlePageChange = (newPage) => {
    setPage(newPage);
  };

  useEffect(() => {
    if (reportAttempted) {
      fetchExpenses(displayedMonth, displayedYear, page);
    }
  }, [displayedMonth, displayedYear, page, reportAttempted]);

  const years = Array.from({ length: 11 }, (_, i) => currentYear - 5 + i);


  // Helper function to format the date
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  return (
    <div className="expense-report__container">
      <h1 className="expense-report__heading">Expense Report</h1>
      <div className="expense-report__controls-card">
        <div className="expense-report__input-group">
          <label htmlFor="month-select" className="expense-report__label">Month:</label>
          <select
            id="month-select"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="expense-report__select-input"
          >
            {monthNames.map((name, index) => (
              <option key={index} value={index}>{name}</option>
            ))}
          </select>
        </div>
        <div className="expense-report__input-group">
          <label htmlFor="year-select" className="expense-report__label">Year:</label>
          <select
            id="year-select"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="expense-report__select-input"
          >
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
        <button
          onClick={handleViewReport}
          className="expense-report__action-button"
          disabled={loading}
        >
          <i className="fas fa-eye"></i> View Report
        </button>
      </div>

      {loading ? (
        <div className="expense-report__loading">Loading expenses report...</div>
      ) : expenses.length > 0 ? (
        <div className="expense-report__table-card">
          <h2 className="expense-report__report-title">
            Expenses for {monthNames[displayedMonth]}, {displayedYear}
          </h2>
          <div className="expense-report__table-scroll-wrapper">
            <table className="expense-report__table">
              <thead>
                <tr className="expense-report__table-row">
                  <th className="expense-report__table-header">Date</th>
                  <th className="expense-report__table-header">Category</th>
                  <th className="expense-report__table-header">Subcategory</th>
                  <th className="expense-report__table-header">Description</th>
                  <th className="expense-report__table-header">Amount</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((exp) => (
                  <tr key={exp._id} className="expense-report__table-row">
                    <td className="expense-report__table-data">{formatDate(exp.date)}</td>
                    <td className="expense-report__table-data">{exp.category}</td>
                    <td className="expense-report__table-data">{exp.subcategory}</td>
                    <td className="expense-report__table-data">{exp.description || "-"}</td>
                    <td className="expense-report__table-data">₹{exp.amount.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
               <tfoot>
                <tr>
                  <td colSpan="4" className="expense-report__table-data expense-report__total-label">Total Expenses:</td>
                  <td className="expense-report__table-data expense-report__total-amount">
                    ₹{totalMonthlyExpense.toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        reportAttempted && (
          <div className="expense-report__no-data">
            No expense records found for {monthNames[displayedMonth]}, {displayedYear}.
          </div>
        )
      )}

      {expenses.length > 0 && (
        <div className="expense-report__pagination">
          <button
            onClick={() => handlePageChange(page - 1)}
            disabled={page === 1 || loading}
            className="expense-report__pagination-button"
          >
            Previous
          </button>
          <span className="expense-report__pagination-info">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => handlePageChange(page + 1)}
            disabled={page === totalPages || loading} 
            className="expense-report__pagination-button"
          >
            Next
          </button>
        </div>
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

export default MonthlyExpenseReport;