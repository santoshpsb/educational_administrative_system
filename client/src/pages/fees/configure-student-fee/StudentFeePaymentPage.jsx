import React, { useState, useRef, useCallback } from "react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { studentFeePaymentApi } from "../../../services/apiService";
import "./student-fee-payment.css"; 
import ConfirmationModal from "../../../components/confirmation/ConfirmationModal"; 

const FeePayment = () => {
    const [studentId, setStudentId] = useState("");
    const [studentName, setStudentName] = useState("");
    const [activeCategories, setActiveCategories] = useState([]);
    const [selectedFees, setSelectedFees] = useState([]);
    const [dueAmounts, setDueAmounts] = useState({});
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [loading, setLoading] = useState(false);
    const [isPaying, setIsPaying] = useState(false);

    const [paidBy, setPaidBy] = useState("");
    const [paymentMode, setPaymentMode] = useState("");
    const [note, setNote] = useState("");

    const [paidOn, setPaidOn] = useState(() => {
        const today = new Date().toISOString().split("T")[0];
        return today;
    });
//  State for managing the confirmation modal
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [paymentPayload, setPaymentPayload] = useState(null);

    const handleStudentSubmit = useCallback(async (e) => {
        e.preventDefault();
        setError("");
        setStudentName("");
        setSelectedFees([]);
        setActiveCategories([]);
        setFieldErrors({});
        setPaidBy("");
        setPaymentMode("");
        setNote("");

        if (!studentId.trim()) {
            toast.error("Please enter a student ID");
            return;
        }

        setLoading(true);

        try {
            const data = await studentFeePaymentApi.getStudentPaymentInfo(studentId.trim());

            if (!data.active) {
                toast.error("Student is not currently active");
                setLoading(false);
                return;
            }

            setStudentName(data.studentName || "");
            setActiveCategories(data.activeCategories || []);
            setDueAmounts(data.dueAmounts || {});
            setSelectedFees([]);
            setFieldErrors({});
            setLoading(false);
        } catch (err) {
            console.error(err);
            toast.error(err.message || "Error fetching student info");
            setLoading(false);
        }
    }, [studentId]);

    const handleStudentIdChange = useCallback((e) => {
        setStudentId(e.target.value);
        setError("");
        setFieldErrors({});
    }, []);

    const handleAddFeeType = useCallback((feeType) => {
        const dueAmount = dueAmounts[feeType] || 0;
        setSelectedFees((prev) => [
            ...prev, {
                type: feeType,
                due: dueAmount,
                paying: ""
            },
        ]);
    }, [dueAmounts]);

    const handleRemoveFeeType = useCallback((feeType) => {
        setSelectedFees((prev) => prev.filter((f) => f.type !== feeType));
        setFieldErrors((prev) => {
            const newErrors = { ...prev
            };
            delete newErrors[feeType];
            return newErrors;
        });
    }, []);

    const handlePayingChange = useCallback((type, value) => {
        let val = value === "" ? "" : Number(value);
        const fee = selectedFees.find((f) => f.type === type);
        const newErrors = { ...fieldErrors
        };

        if (val === "") {
            newErrors[type] = "Amount is required";
        } else if (val < 0) {
            newErrors[type] = "Amount cannot be negative";
        } else if (fee && val > fee.due) {
            newErrors[type] = "Amount cannot exceed due";
        } else {
            delete newErrors[type];
        }

        setFieldErrors(newErrors);

        setSelectedFees((prev) =>
            prev.map((fee) =>
                fee.type === type ? { ...fee,
                    paying: val === "" ? "" : val
                } : fee
            )
        );
    }, [selectedFees, fieldErrors]);

    const handlePay = () => {
        setError("");

        // --- All existing validation remains here ---
        if (!paidBy.trim() || !paymentMode) {
            toast.error("Please fill in 'Paid By' and 'Payment Mode'");
            return;
        }
        if (Object.keys(fieldErrors).length > 0) {
            toast.error("Please fix input errors before submitting.");
            return;
        }
        for (const fee of selectedFees) {
            if (fee.paying === "" || isNaN(fee.paying) || fee.paying <= 0) {
                toast.error(`Please enter a valid paying amount for ${fee.type}`);
                return;
            }
        }
        // --- End of validation ---

        // If validation passes, construct the payload and open the modal
        const finalPayload = {
            studentId: studentId.trim(),
            payments: selectedFees.map(({ type, paying }) => ({
                category: type,
                amountPaid: Number(paying),
            })),
            paidBy: paidBy.trim(),
            paymentMode,
            note: note.trim(),
            paidOn: paidOn ? new Date(paidOn) : new Date(),
        };

        setPaymentPayload(finalPayload); // Store the payload
        setIsModalOpen(true); // Open the modal
    };


    // NEW: This function handles the actual payment after user confirmation.
    const handleConfirmPayment = async () => {
        if (!paymentPayload) return;

        setIsPaying(true);
        setIsModalOpen(false);

        try {
            const data = await studentFeePaymentApi.processPayment(paymentPayload);
            toast.success(data.message || "Payment successful!");
            // Reset form state
            setSelectedFees([]);
            setStudentName("");
            setActiveCategories([]);
            setDueAmounts({});
            setStudentId("");
            setPaidBy("");
            setPaymentMode("");
            setNote("");
            setFieldErrors({});
        } catch (err) {
            console.error(err);
            toast.error(err.message || "Error processing payment");
        } finally {
            setIsPaying(false);
            setPaymentPayload(null); // Clear the stored payload
        }
    };

    // NEW: This function handles cancellation from the modal.
    const handleCancelPayment = () => {
        setIsModalOpen(false);
        setPaymentPayload(null);
    };

    const availableFeeTypes = activeCategories.filter(
        (cat) => !selectedFees.find((fee) => fee.type === cat)
    );

    return (
        <div className="sfp-page-container">
            <form onSubmit={handleStudentSubmit} className="sfp-form">
                <h2 className="sfp-form-title">Fee Payment</h2>

                <div className="sfp-section-card">
                    <h3 className="sfp-section-heading">Student Information</h3>
                    <div className="sfp-input-group">
                        <label className="sfp-label sfp-label--mandatory">
                            Student ID:{" "}
                            <div className="sfp-input-with-icon">
                                <i className="fas fa-id-badge sfp-input-icon"></i>
                                <input
                                    value={studentId}
                                    onChange={handleStudentIdChange}
                                    placeholder="e.g. 25W0004"
                                    className={`sfp-text-input ${error && !studentId.trim() ? "sfp-input--error" : ""}`}
                                    required
                                />
                            </div>
                            {error && !studentId.trim() && (
                                <>
                                    <i className="fas fa-exclamation-circle sfp-error-icon"></i>
                                    <p className="sfp-error-message">{error}</p>
                                </>
                            )}
                        </label>
                    </div>
                    <button type="submit" disabled={loading} className={`sfp-submit-button ${loading ? 'sfp-submit-button--loading' : ''}`}>
                        {loading ? (
                            <>
                                <span className="sfp-spinner"></span> Loading...
                            </>
                        ) : (
                            "Fetch Student"
                        )}
                    </button>
                </div>

                {error && studentId.trim() && (
                    <div className="sfp-general-error">
                        {error}
                    </div>
                )}

                {studentName && (
                    <>
                        <div className="sfp-section-card">
                            <h3 className="sfp-section-heading">Student Details</h3>
                            <div className="sfp-input-group sfp-input-group--no-gap">
                                <label className="sfp-label">
                                    <strong>Student Name:</strong> {studentName}
                                </label>
                            </div>

                            <div className="sfp-input-group sfp-input-group--flex">
                                <label className="sfp-label sfp-label--flex">
                                    Paid By:{" "}
                                    <div className="sfp-input-with-icon">
                                        <i className="fas fa-user sfp-input-icon"></i>
                                        <input
                                            value={paidBy}
                                            onChange={(e) => setPaidBy(e.target.value)}
                                            placeholder="e.g. father, self, guardian"
                                            className={`sfp-text-input ${!paidBy.trim() && error ? "sfp-input--error" : ""}`}
                                        />
                                    </div>
                                    {!paidBy.trim() && error && (
                                        <>
                                            <i className="fas fa-exclamation-circle sfp-error-icon"></i>
                                            <p className="sfp-error-message">Paid By is required</p>
                                        </>
                                    )}
                                </label>

                                <label className="sfp-label sfp-label--flex">
                                    Payment Mode:{" "}
                                    <div className="sfp-input-with-icon">
                                        <i className="fas fa-money-check-alt sfp-input-icon"></i>
                                        <select
                                            value={paymentMode}
                                            onChange={(e) => setPaymentMode(e.target.value)}
                                            className={`sfp-select-input ${!paymentMode && error ? "sfp-input--error" : ""}`}
                                        >
                                            <option value="">-- Select --</option>
                                            <option value="cash">Cash</option>
                                            <option value="upi">UPI</option>
                                            <option value="bank_transfer">Bank Transfer</option>
                                            <option value="card">Card</option>
                                            <option value="cheque">Cheque</option>
                                        </select>
                                    </div>
                                    {!paymentMode && error && (
                                        <>
                                            <i className="fas fa-exclamation-circle sfp-error-icon"></i>
                                            <p className="sfp-error-message">Payment Mode is required</p>
                                        </>
                                    )}
                                </label>
                            </div>

                            <div className="sfp-input-group">
                                <label className="sfp-label">
                                    Paid On:{" "}
                                    <div className="sfp-input-with-icon">
                                        <i className="fas fa-calendar-alt sfp-input-icon"></i>
                                        <input
                                            type="date"
                                            value={paidOn}
                                            onChange={(e) => setPaidOn(e.target.value)}
                                            className="sfp-date-input"
                                        />
                                    </div>
                                </label>
                            </div>

                            <div className="sfp-input-group">
                                <label className="sfp-label">
                                    Note:{" "}
                                    <div className="sfp-input-with-icon">
                                        <i className="fas fa-sticky-note sfp-input-icon"></i>
                                        <input
                                            value={note}
                                            onChange={(e) => setNote(e.target.value)}
                                            placeholder="Optional note"
                                            className="sfp-text-input"
                                        />
                                    </div>
                                </label>
                            </div>
                        </div>

                        <div className="sfp-section-card">
                            <h3 className="sfp-section-heading">Fee Details</h3>
                            <div className="sfp-input-group">
                                <label className="sfp-label">
                                    Add Fee Type:{" "}
                                    <div className="sfp-input-with-icon">
                                        <i className="fas fa-money-bill-wave sfp-input-icon"></i>
                                        <select
                                            value=""
                                            onChange={(e) => {
                                                if (e.target.value) {
                                                    handleAddFeeType(e.target.value);
                                                }
                                            }}
                                            className="sfp-select-input"
                                        >
                                            <option value="">-- Select Fee Type --</option>
                                            {availableFeeTypes.map((cat) => (
                                                <option key={cat} value={cat}>
                                                    {cat.replace("_", " ")}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </label>
                            </div>

                            {selectedFees.length > 0 && (
                                <div className="sfp-fee-items-container">
                                    {selectedFees.map(({ type, due, paying }) => (
                                        <div key={type} className="sfp-fee-item">
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveFeeType(type)}
                                                className="sfp-fee-item-remove-button"
                                                title="Remove this fee type"
                                            >
                                                &times;
                                            </button>

                                            <div className="sfp-fee-item-type">
                                                {type.replace(/_/g, " ")}
                                            </div>

                                            <label>
                                                Due:{" "}
                                                <input
                                                    value={due}
                                                    readOnly
                                                    className="sfp-fee-item-due-input"
                                                />
                                            </label>

                                            <label>
                                                Paying:{" "}
                                                <input
                                                    value={paying}
                                                    min={0}
                                                    max={due}
                                                    onChange={(e) =>
                                                        handlePayingChange(type, e.target.value)
                                                    }
                                                    className={`sfp-fee-item-paying-input ${fieldErrors[type] ? "sfp-input--error" : ""}`}
                                                />
                                            </label>
                                            {fieldErrors[type] && (
                                                <div className="sfp-fee-item-error">
                                                    <i className="fas fa-exclamation-circle sfp-error-icon"></i>
                                                    <p className="sfp-error-message">{fieldErrors[type]}</p>
                                                </div>
                                            )}
                                        </div>
                                    ))}

                                    <button
                                        type="button"
                                        onClick={handlePay}
                                        disabled={
                                            selectedFees.length === 0 ||
                                            Object.keys(fieldErrors).length > 0 ||
                                            isPaying
                                        }
                                        className={`sfp-submit-button ${isPaying ? 'sfp-submit-button--loading' : ''}`}
                                    >
                                        {isPaying ? (
                                            <>
                                                <span className="sfp-spinner"></span> Processing...
                                            </>
                                        ) : (
                                            "Pay"
                                        )}
                                    </button>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </form>
            {isModalOpen && (
                <ConfirmationModal
                    message="Are you sure you want to process this payment?"
                    onConfirm={handleConfirmPayment}
                    onCancel={handleCancelPayment}
                    isLoading={isPaying}
                />
            )}
            <ToastContainer />
        </div>
    );
};

export default FeePayment;
