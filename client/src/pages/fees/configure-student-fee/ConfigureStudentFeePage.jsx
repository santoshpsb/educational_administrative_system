import React, { useEffect, useState, useRef, useCallback } from "react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import SearchBar from "../../../components/searchbar/ReportSearchBar";
import { studentFeeConfigApi } from "../../../services/apiService";
import ConfirmationModal from "../../../components/confirmation/ConfirmationModal"; 
import "./configure-student-fee.css";

const ConfigureStudentFee = () => {
    const [studentIdInput, setStudentIdInput] = useState("");
    const [actualSearchQuery, setActualSearchQuery] = useState("");

    const [studentName, setStudentName] = useState("");
    const [activeCategories, setActiveCategories] = useState([]);
    const [feeData, setFeeData] = useState({});
    const [discount, setDiscount] = useState(0);
    const [existingSummaryId, setExistingSummaryId] = useState(null);

    const [isLoading, setIsLoading] = useState(false);
    const toastId = useRef(null);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [payload, setPayload] = useState(null);

    // Use useCallback for functions that don't need to be recreated on every render
    const resetForm = useCallback(() => {
        setStudentIdInput("");
        setActualSearchQuery("");
        setStudentName("");
        setActiveCategories([]);
        setFeeData({});
        setDiscount(0);
        setExistingSummaryId(null);
        if (toastId.current) {
            toast.dismiss(toastId.current);
        }
    }, []);

    const handleSearch = useCallback(() => {
        if (studentIdInput.trim()) {
            setActualSearchQuery(studentIdInput.trim());
        } else {
            toast.error("Please enter a Student ID to search.", { autoClose: 3000 });
            resetForm();
        }
    }, [studentIdInput, resetForm]);

    const handleClear = useCallback(() => {
        resetForm();
    }, [resetForm]);

    useEffect(() => {
        const fetchStudentData = async () => {
            if (!actualSearchQuery) {
                return;
            }

            setIsLoading(true);
            try {
                const data = await studentFeeConfigApi.getStudentConfig(actualSearchQuery);

                if (data.message === "Student is not currently studying in school" || data.message === "Student not found") {
                    toast.info(data.message, { autoClose: 5000 });
                    setStudentName("");
                    setActiveCategories([]);
                    setFeeData({});
                    setDiscount(0);
                    setExistingSummaryId(null);
                } else {
                    setStudentName(data.studentName || "");
                    setActiveCategories(data.activeCategories || []);
                    setFeeData(data.actual || {});
                    setDiscount(data.discount || 0);
                    setExistingSummaryId(data._id || null);
                }
            } catch (error) {
                console.error("Error loading student fee info:", error);
                toast.error(error.message || "Failed to load student fee information. Please try again.", { autoClose: 5000 });
                setStudentName("");
                setActiveCategories([]);
                setFeeData({});
                setDiscount(0);
                setExistingSummaryId(null);
            } finally {
                setIsLoading(false);
            }
        };

        fetchStudentData();
    }, [actualSearchQuery]);

    const handleChange = useCallback((field, value) => {
        setFeeData((prev) => ({
            ...prev,
            [field]: value === "" ? "" : Number(value),
        }));
    }, []);

    const handleSubmit = () => {
        // --- All existing validation remains here ---
        if (!studentIdInput.trim() || !studentName) {
            toast.error("Please load a valid student's data first.", { autoClose: 3000 });
            return;
        }
        if (activeCategories.length === 0) {
            toast.warn("No active fee categories found. Cannot save.", { autoClose: 5000 });
            return;
        }
        const hasInvalidFeeAmounts = activeCategories.some(cat => {
            const amount = feeData[cat];
            return amount === undefined || amount === "" || isNaN(amount) || Number(amount) < 0;
        });
        if (hasInvalidFeeAmounts) {
            toast.error("Please ensure all fee amounts are valid non-negative numbers.", { autoClose: 5000 });
            return;
        }
        if (isNaN(discount) || discount < 0) {
            toast.error("Discount must be a valid non-negative number.", { autoClose: 5000 });
            return;
        }
        // --- End of validation ---
        
        // If validation passes, construct the payload and open the modal
        const finalPayload = {
            studentId: actualSearchQuery,
            actual: feeData,
            discount,
            summaryId: existingSummaryId,
        };

        setPayload(finalPayload);
        setIsModalOpen(true);
    };

    // NEW: This function handles the actual save after user confirmation
    const handleConfirmSave = async () => {
        if (!payload) return;

        setIsLoading(true);
        setIsModalOpen(false);
        toastId.current = toast.loading("Saving fee summary...", { position: "top-right" });

        try {
            const data = await studentFeeConfigApi.saveStudentConfig(payload);
            toast.update(toastId.current, { render: data.message || "Fee summary saved successfully!", type: "success", isLoading: false, autoClose: 3000 });
            resetForm();
        } catch (error) {
            toast.update(toastId.current, { render: error.message || "Failed to save fee data.", type: "error", isLoading: false, autoClose: 5000 });
            console.error("Save error:", error);
        } finally {
            setIsLoading(false);
            setPayload(null); // Clear the stored payload
        }
    };

    // NEW: This function handles cancellation from the modal
    const handleCancelSave = () => {
        setIsModalOpen(false);
        setPayload(null);
    };

    return (
        <div className="student-fee-config-container">
            <div className="student-fee-config-panel">
                <h2 className="student-fee-config-heading">
                    Configure Student Fee
                </h2>
                <div className="student-fee-config-search-section">
                    <SearchBar
                        dropdownOptions={["id"]}
                        selectedOption="id"
                        onOptionChange={() => {}}
                        value={studentIdInput}
                        onChange={setStudentIdInput}
                        onSearch={handleSearch}
                        onClear={handleClear}
                    />
                </div>

                {isLoading && (
                    <div className="student-fee-config-loading-state">
                        <div className="student-fee-config-spinner"></div>
                        <p className="student-fee-config-loading-text">Loading student data...</p>
                    </div>
                )}

                {!isLoading && studentName && (
                    <>
                        <div className="student-fee-config-student-info">
                            <strong className="student-fee-config-student-label">Student Name: {studentName}</strong>
                        </div>

                        <div className="student-fee-config-fee-fields">
                            <h4 className="student-fee-config-sub-heading">Enter Fee Amounts</h4>
                            {activeCategories.map((cat) => (
                                <div key={cat} className="student-fee-config-input-group">
                                    <label className="student-fee-config-label">
                                        {cat.replace(/_/g, " ")}:
                                    </label>
                                    <input
                                        type="number"
                                        value={feeData[cat] ?? ""}
                                        onChange={(e) => handleChange(cat, e.target.value)}
                                        disabled={isLoading}
                                        className="student-fee-config-input"
                                    />
                                </div>
                            ))}

                            <div className="student-fee-config-input-group">
                                <label className="student-fee-config-label">
                                    Discount (Only for tuition):
                                </label>
                                <input
                                    type="number"
                                    value={discount}
                                    onChange={(e) => setDiscount(Number(e.target.value))}
                                    disabled={isLoading}
                                    className="student-fee-config-input"
                                />
                            </div>
                        </div>
                        <div className="student-fee-config-save-btn-cont">
                            <button
                            onClick={handleSubmit}
                            disabled={isLoading}
                            className={`student-fee-config-save-btn ${isLoading ? "student-fee-config-save-btn--disabled" : ""}`}
                        >
                            {isLoading ? "Saving..." : "Save Fee Summary"}
                            </button>
                        </div>

                        
                    </>
                )}
            </div>
            {isModalOpen && (
                <ConfirmationModal
                    message="Are you sure you want to save this fee configuration?"
                    onConfirm={handleConfirmSave}
                    onCancel={handleCancelSave}
                    isLoading={isLoading}
                />
            )}
            <ToastContainer />
        </div>
    );
};

export default ConfigureStudentFee;
