import React, { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

// Import the teacherSalaryApi from your apiService
import { teacherSalaryApi } from "../../services/apiService";

// Import the ConfirmationModal component
import ConfirmationModal from "../../components/confirmation/ConfirmationModal";

import "./record-teacher-salary-page.css";

const TeacherSalaryForm = () => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    watch,
    setValue,
    setError,
    clearErrors,
    reset,
  } = useForm({
    mode: "onChange",
    defaultValues: {
      date: "",
      teacherId: "",
      teacherName: "",
      workingDays: "",
      fullAbsents: "",
      halfAbsents: "",
    },
  });

  const watchedDate = watch("date");
  const watchedTeacherId = watch("teacherId");
  const watchedTeacherName = watch("teacherName");

  const [showConfirmation, setShowConfirmation] = useState(false);
  const [formDataToSubmit, setFormDataToSubmit] = useState(null);
  const [isConfirming, setIsConfirming] = useState(false);

  // State to control API call loading feedback visually
  const [isCheckingTeacher, setIsCheckingTeacher] = useState(false);
  // NEW STATE: To prevent success toast from firing multiple times unnecessarily
  const [lastCheckSuccess, setLastCheckSuccess] = useState(null); // Stores combination of teacherId-date

  useEffect(() => {
    // Only proceed if both fields have values
    if (!watchedDate || !watchedTeacherId) {
      clearErrors("teacherId");
      if (!watchedTeacherId && errors.teacherId?.type === "manual") {
        
        setValue("teacherName", "");
      }
      if (!watchedDate && errors.date?.type === "manual") {
        clearErrors("date");
      }
      setValue("teacherName", "");
      setValue("workingDays", "");
      setValue("fullAbsents", "");
      setValue("halfAbsents", "");
      setLastCheckSuccess(null); // Reset success tracker if inputs are cleared
      return;
    }

    setIsCheckingTeacher(true);
    clearErrors(["teacherId", "date"]);

    const debounceTimer = setTimeout(async () => {
      try {
        const monthStr = watchedDate;
        const currentCheckIdentifier = `${watchedTeacherId}-${monthStr}`; // Unique identifier for this check

        const data = await teacherSalaryApi.checkTeacherSalary(watchedTeacherId, monthStr);

        setValue("teacherName", data.teacherName);
        clearErrors(["teacherId", "date"]);

        // Only show success toast if this specific combination hasn't been successful before
        // or if it's different from the last successful check
        if (lastCheckSuccess !== currentCheckIdentifier) {
          setLastCheckSuccess(currentCheckIdentifier); // Mark this check as successful
        }

      } catch (error) {
        console.error("Error during teacher details check:", error);
        setValue("teacherName", "");
        setLastCheckSuccess(null); // Reset success tracker on any error

        if (error.status === 404) {
          setError("teacherId", {
            type: "manual",
            message: "Teacher not found or inactive.",
          });
          // Error toast suppressed here
        } else if (error.status === 409) {
          setError("date", {
            type: "manual",
            message: "Salary already submitted for this teacher and month.",
          });
          // Error toast suppressed here
        } else if (error.status === 0) {
          setError("teacherId", {
            type: "manual",
            message: "Network error while checking teacher.",
          });
          // Error toast suppressed here
        } else {
          setError("teacherId", {
            type: "manual",
            message: error.message || "An unexpected error occurred while checking teacher.",
          });
          // Error toast suppressed here
        }
      } finally {
        setIsCheckingTeacher(false);
      }
    }, 500);

    return () => {
      clearTimeout(debounceTimer);
      setIsCheckingTeacher(false);
    };
  }, [watchedDate, watchedTeacherId, setValue, setError, clearErrors, lastCheckSuccess]); // Add lastCheckSuccess to dependencies

  const onSubmit = async (data) => {
    if (!watchedTeacherName || errors.teacherId?.type === "manual" || errors.date?.type === "manual") {
      toast.error("Please resolve teacher ID and Salary Month issues before submitting.");
      return;
    }
    if (errors.workingDays || errors.fullAbsents || errors.halfAbsents) {
        toast.error("Please correct the input errors in working days and absents.");
        return;
    }

    const payload = {
      teacherId: data.teacherId,
      salaryMonth: data.date,
      workingDays: Number(data.workingDays),
      fullAbsents: Number(data.fullAbsents),
      halfAbsents: Number(data.halfAbsents),
    };
    setFormDataToSubmit(payload);
    setShowConfirmation(true);
  };

  const handleConfirmSubmit = async () => {
    if (!formDataToSubmit) return;

    setIsConfirming(true);
    try {
      await teacherSalaryApi.addTeacherSalary(formDataToSubmit);

      toast.success("Salary record submitted successfully!");
      reset();
      setFormDataToSubmit(null);
      clearErrors(["teacherId", "date"]); // Clear any manual errors on success
      setLastCheckSuccess(null); // Reset success tracker after successful submission

    } catch (error) {
      console.error("Submission error:", error);
      const errorMessage = error.data?.message || error.message || "Failed to submit salary record.";
      toast.error(errorMessage);
    } finally {
      setIsConfirming(false);
      setShowConfirmation(false);
    }
  };

  const handleCancelSubmit = () => {
    setShowConfirmation(false);
    setFormDataToSubmit(null);
  };

  const areInputsDisabled = !watchedTeacherName || errors.teacherId || errors.date || isCheckingTeacher;

  return (
    <div className="teacher-salary-add__page-container">
      <form onSubmit={handleSubmit(onSubmit)} className="teacher-salary-add__form">
        <h2 className="teacher-salary-add__form-title">Teacher Salary Entry</h2>

        <div className="teacher-salary-add__section-card">
          <h3 className="teacher-salary-add__section-heading">Salary Details</h3>

          <div className="teacher-salary-add__input-group">
            <label className="teacher-salary-add__label teacher-salary-add__label--mandatory">
              Salary Month:
              <div className="teacher-salary-add__input-with-icon">
                <i className="fas fa-calendar-alt teacher-salary-add__input-icon"></i>
                <input
                  type="month"
                  {...register("date", { required: "Salary month is required" })}
                  className={`teacher-salary-add__text-input ${errors.date ? "teacher-salary-add__input--error" : ""}`}
                />
                {errors.date && (
                  <i className="fas fa-exclamation-circle teacher-salary-add__error-input-icon"></i>
                )}
              </div>
              {errors.date && (
                <p className="teacher-salary-add__error-message">{errors.date.message}</p>
              )}
            </label>
          </div>

          <div className="teacher-salary-add__input-group">
            <label className="teacher-salary-add__label teacher-salary-add__label--mandatory">
              Teacher ID:
              <div className="teacher-salary-add__input-with-icon">
                <i className="fas fa-id-badge teacher-salary-add__input-icon"></i>
                <input
                  type="text"
                  {...register("teacherId", { required: "Teacher ID is required" })}
                  className={`teacher-salary-add__text-input ${errors.teacherId ? "teacher-salary-add__input--error" : ""}`}
                  placeholder="Enter Teacher ID"
                />
                {errors.teacherId && (
                  <i className="fas fa-exclamation-circle teacher-salary-add__error-input-icon"></i>
                )}
              </div>
              {errors.teacherId && (
                <p className="teacher-salary-add__error-message">{errors.teacherId.message}</p>
              )}
            </label>
          </div>

          <div className="teacher-salary-add__input-group">
            <label className="teacher-salary-add__label">
              Teacher Name:
              <div className="teacher-salary-add__input-with-icon">
                <i className="fas fa-user teacher-salary-add__input-icon"></i>
                <input
                  type="text"
                  {...register("teacherName")}
                  className="teacher-salary-add__text-input"
                  disabled
                  placeholder={isCheckingTeacher ? "Checking..." : "Fetched automatically"}
                />
              </div>
            </label>
          </div>

          <div className="teacher-salary-add__input-group">
            <label className="teacher-salary-add__label teacher-salary-add__label--mandatory">
              Working Days:
              <div className="teacher-salary-add__input-with-icon">
                <i className="fas fa-calendar-check teacher-salary-add__input-icon"></i>
                <input
                  {...register("workingDays", {
                    required: "Working days are required",
                    min: { value: 0, message: "Must be a positive number" },
                    valueAsNumber: true,
                  })}
                  className={`teacher-salary-add__text-input ${errors.workingDays ? "teacher-salary-add__input--error" : ""}`}
                  disabled={areInputsDisabled}
                  placeholder="e.g., 20"
                />
                {errors.workingDays && (
                  <i className="fas fa-exclamation-circle teacher-salary-add__error-input-icon"></i>
                )}
              </div>
              {errors.workingDays && (
                <p className="teacher-salary-add__error-message">{errors.workingDays.message}</p>
              )}
            </label>
          </div>

          <div className="teacher-salary-add__input-group">
            <label className="teacher-salary-add__label teacher-salary-add__label--mandatory">
              Full Absents:
              <div className="teacher-salary-add__input-with-icon">
                <i className="fas fa-calendar-times teacher-salary-add__input-icon"></i>
                <input
                  {...register("fullAbsents", {
                    required: "Full absents are required",
                    min: { value: 0, message: "Cannot be negative" },
                    valueAsNumber: true,
                  })}
                  className={`teacher-salary-add__text-input ${errors.fullAbsents ? "teacher-salary-add__input--error" : ""}`}
                  disabled={areInputsDisabled}
                  placeholder="e.g., 2"
                />
                {errors.fullAbsents && (
                  <i className="fas fa-exclamation-circle teacher-salary-add__error-input-icon"></i>
                )}
              </div>
              {errors.fullAbsents && (
                <p className="teacher-salary-add__error-message">{errors.fullAbsents.message}</p>
              )}
            </label>
          </div>

          <div className="teacher-salary-add__input-group">
            <label className="teacher-salary-add__label teacher-salary-add__label--mandatory">
              Half Absents:
              <div className="teacher-salary-add__input-with-icon">
                <i className="fas fa-adjust teacher-salary-add__input-icon"></i>
                <input
                  {...register("halfAbsents", {
                    required: "Half absents are required",
                    min: { value: 0, message: "Cannot be negative" },
                    valueAsNumber: true,
                  })}
                  className={`teacher-salary-add__text-input ${errors.halfAbsents ? "teacher-salary-add__input--error" : ""}`}
                  disabled={areInputsDisabled}
                  placeholder="e.g., 1"
                />
                {errors.halfAbsents && (
                  <i className="fas fa-exclamation-circle teacher-salary-add__error-input-icon"></i>
                )}
              </div>
              {errors.halfAbsents && (
                <p className="teacher-salary-add__error-message">{errors.halfAbsents.message}</p>
              )}
            </label>
          </div>
        </div>

        <button
          type="submit"
          className={`teacher-salary-add__submit-button ${isSubmitting ? 'teacher-salary-add__submit-button--loading' : ''}`}
          disabled={isSubmitting || areInputsDisabled}
        >
          {isSubmitting ? (
            <>
              <span className="teacher-salary-add__spinner"></span> Submitting...
            </>
          ) : (
            "Submit Salary Record"
          )}
        </button>
      </form>

      {/* Confirmation Modal */}
      {showConfirmation && (
        <ConfirmationModal
          message="Are you sure you want to submit this salary record? This action cannot be reverted."
          onConfirm={handleConfirmSubmit}
          onCancel={handleCancelSubmit}
          isLoading={isConfirming}
        />
      )}

      <ToastContainer position="top-right" autoClose={5000} hideProgressBar={false} newestOnTop={false} closeOnClick rtl={false} pauseOnFocusLoss draggable pauseOnHover />
    </div>
  );
};

export default TeacherSalaryForm;