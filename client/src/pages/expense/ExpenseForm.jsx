import React, { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { useAuth } from "../../context/AuthContext";
import { expenseApi } from "../../services/apiService"; // Assuming a single 'api' function is exported
import ConfirmationModal from "../../components/confirmation/ConfirmationModal";
import "./expense-form.css"; // Renamed CSS file for clarity and to prevent conflicts

const categoryOptions = {
  Utilities: ["Electricity", "Water", "Internet", "Other"],
  Supplies: ["Stationery", "Teaching Aids", "Other"],
  Maintenance: ["Repairs", "Cleaning", "Other"],
  Events: ["Annual Day", "Sports Day", "Other"],
  Transport: ["Bus Maintenance", "Fuel", "Other"],
  Miscellaneous: ["Snacks", "Decorations", "Other"],
};

const ExpenseForm = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { userRole } = useAuth(); // You can use this for role-based UI logic if needed

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm({ mode: "onChange" });

  const selectedCategory = watch("category");
  const selectedSubcategory = watch("subcategory");

  // Reset subcategory and otherSubcategory when category changes
  useEffect(() => {
    reset((formValues) => ({
      ...formValues,
      subcategory: "",
      otherSubcategory: "",
    }));
  }, [selectedCategory, reset]);

  const onFormValidationSuccess = (data) => {
    const payload = {
      category: data.category,
      subcategory:
        data.subcategory === "Other" ? data.otherSubcategory : data.subcategory,
      amount: Number(data.amount),
      date: data.date,
      description: data.notes,
    };
    setFormData(payload); // Store the processed data
    setIsModalOpen(true); // Open the modal
  };

  // NEW: This function handles the actual submission after the user confirms.
  const handleConfirmSubmit = async () => {
    if (!formData) return;

    setIsSubmitting(true);
    setIsModalOpen(false);

    try {
      const response = await expenseApi.addExpense(formData);
      toast.success(response.message || "Expense added successfully!");
      reset({
        category: "",
        subcategory: "",
        otherSubcategory: "",
        amount: "",
        date: "",
        notes: "",
      });
    } catch (error) {
      console.error("Error submitting form:", error);
      toast.error(error.message || "Failed to add expense. Please try again.");
    } finally {
      setIsSubmitting(false);
      setFormData(null); // Clear the stored form data
    }
  };

  // NEW: This function handles when the user cancels the confirmation.
  const handleCancelSubmit = () => {
    setIsModalOpen(false);
    setFormData(null);
  };


  const subcategories = selectedCategory
    ? categoryOptions[selectedCategory] || []
    : [];

  return (
    <div className="expense-form__page-container">
      <form
        onSubmit={handleSubmit(onFormValidationSuccess)}
        className="expense-form__form"
      >
        <h2 className="expense-form__form-title">Add New Expense</h2>

        <div className="expense-form__section-card">
          <h3 className="expense-form__section-heading">Expense Details</h3>

          <div className="expense-form__input-group">
            <label className="expense-form__label expense-form__label--mandatory">
              Date:
              <div className="expense-form__input-with-icon">
                <i className="fas fa-calendar-alt expense-form__input-icon"></i>
                <input
                  type="date"
                  {...register("date", { required: "Date is required" })}
                  className={`expense-form__text-input ${
                    errors.date ? "expense-form__input--error" : ""
                  }`}
                />
              </div>
              {errors.date && (
                <>
                  <i className="fas fa-exclamation-circle expense-form__error-icon"></i>
                  <p className="expense-form__error-message">
                    {errors.date.message}
                  </p>
                </>
              )}
            </label>
          </div>

          <div className="expense-form__input-group">
            <label className="expense-form__label expense-form__label--mandatory">
              Category:
              <div className="expense-form__input-with-icon">
                <i className="fas fa-tags expense-form__input-icon"></i>
                <select
                  {...register("category", {
                    required: "Category is required",
                  })}
                  className={`expense-form__select-input ${
                    errors.category ? "expense-form__input--error" : ""
                  }`}
                  defaultValue=""
                >
                  <option value="" disabled>
                    Select a category
                  </option>
                  {Object.keys(categoryOptions).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              {errors.category && (
                <>
                  <i className="fas fa-exclamation-circle expense-form__error-icon"></i>
                  <p className="expense-form__error-message">
                    {errors.category.message}
                  </p>
                </>
              )}
            </label>
          </div>

          {selectedCategory && (
            <>
              <div className="expense-form__input-group">
                <label className="expense-form__label expense-form__label--mandatory">
                  Subcategory:
                  <div className="expense-form__input-with-icon">
                    <i className="fas fa-list-alt expense-form__input-icon"></i>
                    <select
                      {...register("subcategory", {
                        required: "Subcategory is required",
                      })}
                      className={`expense-form__select-input ${
                        errors.subcategory ? "expense-form__input--error" : ""
                      }`}
                      defaultValue=""
                    >
                      <option value="" disabled>
                        Select a subcategory
                      </option>
                      {subcategories.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  </div>
                  {errors.subcategory && (
                    <>
                      <i className="fas fa-exclamation-circle expense-form__error-icon"></i>
                      <p className="expense-form__error-message">
                        {errors.subcategory.message}
                      </p>
                    </>
                  )}
                </label>
              </div>
              {selectedSubcategory === "Other" && (
                <div className="expense-form__input-group">
                  <label className="expense-form__label expense-form__label--mandatory">
                    Specify Other Subcategory:
                    <div className="expense-form__input-with-icon">
                      <i className="fas fa-pen-alt expense-form__input-icon"></i>
                      <input
                        type="text"
                        {...register("otherSubcategory", {
                          required: "Please specify the other subcategory",
                        })}
                        placeholder="Enter other subcategory"
                        className={`expense-form__text-input ${
                          errors.otherSubcategory
                            ? "expense-form__input--error"
                            : ""
                        }`}
                      />
                    </div>
                    {errors.otherSubcategory && (
                      <>
                        <i className="fas fa-exclamation-circle expense-form__error-icon"></i>
                        <p className="expense-form__error-message">
                          {errors.otherSubcategory.message}
                        </p>
                      </>
                    )}
                  </label>
                </div>
              )}
            </>
          )}

          <div className="expense-form__input-group">
            <label className="expense-form__label expense-form__label--mandatory">
              Amount:
              <div className="expense-form__input-with-icon">
                <i className="fas fa-rupee-sign expense-form__input-icon"></i>
                <input
                  {...register("amount", {
                    required: "Amount is required",
                    min: {
                      value: 0.01,
                      message: "Amount must be greater than 0",
                    },
                  })}
                  className={`expense-form__text-input ${
                    errors.amount ? "expense-form__input--error" : ""
                  }`}
                />
              </div>
              {errors.amount && (
                <>
                  <i className="fas fa-exclamation-circle expense-form__error-icon"></i>
                  <p className="expense-form__error-message">
                    {errors.amount.message}
                  </p>
                </>
              )}
            </label>
          </div>

          <div className="expense-form__input-group">
            <label className="expense-form__label">
              Notes (optional):
              <div className="expense-form__input-with-icon">
                <i className="fas fa-sticky-note expense-form__input-icon"></i>
                <textarea
                  {...register("notes")}
                  className="expense-form__textarea"
                  rows={3}
                />
              </div>
            </label>
          </div>
        </div>

        <button
          type="submit"
          className={`expense-form__submit-button ${
            isSubmitting ? "expense-form__submit-button--loading" : ""
          }`}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <span className="expense-form__spinner"></span> Submitting...
            </>
          ) : (
            "Submit Expense"
          )}
        </button>
      </form>
      {isModalOpen && (
        <ConfirmationModal
          message="Are you sure you want to submit this expense?"
          onConfirm={handleConfirmSubmit}
          onCancel={handleCancelSubmit}
          isLoading={isSubmitting}
        />
      )}

      <ToastContainer position="top-right" autoClose={5000} />
    </div>
  );
};

export default ExpenseForm;
