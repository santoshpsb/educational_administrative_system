import React, { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";
import { studentFeeDetailsApi } from "../../../services/apiService"; // <-- IMPORT the new API service
import "react-toastify/dist/ReactToastify.css";
import "./student-fee-details.css";

const StudentFeeDetails = () => {
  const { studentId } = useParams();
  const [searchParams] = useSearchParams();
  const academicYear = searchParams.get("year");

  const [studentInfo, setStudentInfo] = useState(null);
  const [activeCategories, setActiveCategories] = useState([]);
  const [feeSummary, setFeeSummary] = useState(null);
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(true);
  // NEW: State to track which receipt is currently being downloaded
  const [downloadingReceiptId, setDownloadingReceiptId] = useState(null);

  const formatValue = (val) => {
    return val === null || val === undefined ? "--" : `₹${val}`;
  };

  // UPDATED: useEffect now uses the apiService
  useEffect(() => {
    const fetchDetails = async () => {
      setLoading(true);
      try {
        const data = await studentFeeDetailsApi.getFeeDetails(
          studentId,
          academicYear
        );
        setStudentInfo(data.student);
        setActiveCategories(data.activeCategories || []);
        setFeeSummary(data.feeSummary);
        setReceipts(data.receipts || []);
      } catch (err) {
        console.error("Failed to load fee details:", err);
        toast.error(err.message || "Error loading student fee details.");
      } finally {
        setLoading(false);
      }
    };

    if (studentId && academicYear) {
      fetchDetails();
    }
  }, [studentId, academicYear]);

  // UPDATED: downloadReceipt now uses the apiService
  const downloadReceipt = async (receiptId) => {
    setDownloadingReceiptId(receiptId); // Set the specific receipt as downloading
    toast.info("Generating your receipt PDF...", { autoClose: 3000 });
    try {
      const blob = await studentFeeDetailsApi.downloadReceiptPdf(receiptId);

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `Receipt_${receiptId}.pdf`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success("Receipt PDF downloaded successfully!");
    } catch (err) {
      console.error("Download failed:", err);
      toast.error(err.message || "Error downloading PDF.");
    } finally {
      setDownloadingReceiptId(null); // Reset after download attempt
    }
  };

  if (loading) {
    return (
      <div className="student-fee-details__spinner-container">
        <div className="student-fee-details__spinner"></div>
        <p>Loading student fee details...</p>
      </div>
    );
  }

  // The entire JSX render block remains the same, with one small change to the button
  return (
    <div className="student-fee-details__container">
      <h1 className="student-fee-details__heading">Student Fee Details</h1>

      {studentInfo && (
        <div className="student-fee-details__card student-fee-details__header-section">
          <h3 className="student-fee-details__section-heading">
            Student Information
          </h3>
          <p>
            <strong>Name:</strong> {studentInfo.studentName}
          </p>
          <p>
            <strong>Student ID:</strong> {studentInfo.studentId}
          </p>
          <p>
            <strong>Father's Name:</strong> {studentInfo.fatherName}
          </p>
          <p>
            <strong>Father's Phone:</strong> {studentInfo.fatherPhone}
          </p>{" "}
        </div>
      )}

      {feeSummary && (
        <div className="student-fee-details__card student-fee-details__table-wrapper">
          <h3 className="student-fee-details__section-heading">
            Fee Breakdown ({academicYear})
          </h3>
          <table className="student-fee-details__fee-table">
            <thead>
              <tr>
                <th>Type</th>
                {activeCategories.map((cat) => (
                  <th key={cat}>{cat}</th>
                ))}
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Actual</td>
                {activeCategories.map((cat) => (
                  <td key={`actual-${cat}`}>
                    {formatValue(feeSummary.actual?.[cat])}
                  </td>
                ))}
                <td>
                  {formatValue(
                    activeCategories.reduce((sum, cat) => {
                      const val = feeSummary.actual?.[cat];
                      return sum + (val != null ? val : 0);
                    }, 0)
                  )}
                </td>
              </tr>
              <tr>
                <td>Paid</td>
                {activeCategories.map((cat) => (
                  <td key={`paid-${cat}`}>
                    {formatValue(feeSummary.paid?.[cat])}
                  </td>
                ))}
                <td>
                  {formatValue(
                    activeCategories.reduce((sum, cat) => {
                      const val = feeSummary.paid?.[cat];
                      return sum + (val != null ? val : 0);
                    }, 0)
                  )}
                </td>
              </tr>
              <tr>
                <td>Due</td>
                {activeCategories.map((cat) => (
                  <td key={`due-${cat}`}>
                    {formatValue(feeSummary.computedDue?.[cat])}
                  </td>
                ))}
                <td>{formatValue(feeSummary.totalDue)}</td>
              </tr>
            </tbody>
          </table>{" "}
        </div>
      )}

      {receipts.length > 0 && (
        <div className="student-fee-details__card student-fee-details__receipt-grid-container">
          <h3 className="student-fee-details__section-heading">Receipts</h3>
          <div className="student-fee-details__receipt-grid">
            {receipts.map((receipt) => (
              <div
                className="student-fee-details__receipt-box"
                key={receipt._id}
              >
                <p>
                  <strong>Receipt No:</strong> {receipt.receiptNumber}
                </p>
                <p>
                  <strong>Date:</strong>{" "}
                  {new Date(receipt.date).toLocaleDateString()}
                </p>
                <p>
                  <strong>Paid By:</strong> {receipt.paidBy}
                </p>
                <p>
                  <strong>Payment Mode:</strong> {receipt.paymentMode}
                </p>
                <p>
                  <strong>Authorized By:</strong> {receipt.receivedBy}
                </p>
                <div className="student-fee-details__receipt-categories">
                  <strong>Payments:</strong>
                  <ul>
                    {receipt.payments.map((p, idx) => (
                      <li key={idx}>
                        {p.category}: {formatValue(p.amtPaid)}
                      </li>
                    ))}
                  </ul>
                </div>{" "}
                <button
                  className="student-fee-details__action-button student-fee-details__action-button--download"
                  onClick={() => downloadReceipt(receipt._id)}
                  // UPDATED: Disable only the button being clicked
                  disabled={downloadingReceiptId === receipt._id}
                >
                  {downloadingReceiptId === receipt._id
                    ? "Downloading..."
                    : "Download Receipt PDF"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {!studentInfo && !feeSummary && !receipts.length && !loading && (
        <div className="student-fee-details__no-data">
          No fee details found for this student and academic year.
        </div>
      )}

      <ToastContainer
        position="top-right"
        autoClose={5000}
        hideProgressBar={false}
      />
    </div>
  );
};

export default StudentFeeDetails;
