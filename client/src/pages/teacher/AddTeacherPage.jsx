import React, { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useLocation, useNavigate } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

// Import API services
import { teacherApi } from "../../services/apiService"; // Import teacherApi
import ConfirmationModal from "../../components/confirmation/ConfirmationModal"; // Adjust path if necessary


import './add-teacher-page.css'; // Import the dedicated CSS file

const classMap = {
    PlayGroup: "PG",
    Nursery: "NU",
    "Pre Kindergarten": "PK",
    Kindergarten: "KG",
    DayCare: "DC",
};

const AddTeacher = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const editingTeacher = location.state?.teacher;
    const from = location.state?.from || "/teacher/teacherprofile";

    const [addTeacherPageIsSubmitting, setAddTeacherPageIsSubmitting] = useState(false); // Renamed state for loading indicator


    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState(null);

    const {
        register,
        formState: { errors },
        handleSubmit,
        reset,
        setError, // Added setError to manually set errors for class/section
        clearErrors, // Added clearErrors to clear class/section errors
    } = useForm({ mode: "onChange" }); // Using onChange mode for real-time validation feedback

    // Pre-fill form data if an existing teacher object is passed for editing
    useEffect(() => {
        if (editingTeacher) {
            reset({
                teacherName: editingTeacher.teacherName || "",
                gender: editingTeacher.gender || "",
                email: editingTeacher.email || "",
                education: editingTeacher.education || "",
                phone: editingTeacher.phone || "",
                emergency: editingTeacher.emergency || "",
                fixedSalary: editingTeacher.fixedSalary ?? "", // Use nullish coalescing for default
            });
        }
    }, [editingTeacher, reset]);

    // State to manage dynamic class assignment input fields
    const [classInputs, setClassInputs] = useState(() => {
        if (editingTeacher?.classes && Array.isArray(editingTeacher.classes)) {
            return editingTeacher.classes.map((cls) => {
                if (typeof cls === "string") {
                    // Assuming format like "PG A" or "NU B"
                    const parts = cls.split(' ');
                    const prefix = parts[0];
                    const section = parts.length > 1 ? parts.slice(1).join(' ') : ''; // Handle sections with spaces or no section

                    const className = Object.keys(classMap).find(
                        (key) => classMap[key] === prefix
                    );
                    return {
                        className: className || "", // Ensure className is found or default to empty
                        section: section || "",
                    };
                } else if (typeof cls === "object" && cls.class_name && cls.section) {
                    // If class object is already populated with class_name and section
                    return {
                        className: cls.class_name,
                        section: cls.section,
                    };
                }
                return { className: "", section: "" }; // Default for malformed data
            });
        }
        return [{ className: "", section: "" }]; // Start with one empty class/section input even for new teacher
    });

    // Helper function to deep trim string values in an object
    const deepTrim = (obj) => {
        if (typeof obj !== "object" || obj === null) return obj;
        if (Array.isArray(obj)) return obj.map(deepTrim);

        return Object.fromEntries(
            Object.entries(obj).map(([k, v]) => [
                k,
                typeof v === "string" ? v.trim() : deepTrim(v),
            ])
        );
    };

    // Handler for changes in class/section dropdowns for dynamic inputs
    const handleClassChange = (index, field, value) => {
        const updated = [...classInputs];
        updated[index][field] = value;
        setClassInputs(updated);
        // Clear specific error for this class/section field when user starts typing
        clearErrors(`classInputs[${index}].className`);
        clearErrors(`classInputs[${index}].section`);
    };

    // Handler for adding a new class assignment row
    const handleAddClass = () => {
        setClassInputs([...classInputs, { className: "", section: "" }]);
    };

    // Handler for removing a class assignment row
    const handleRemoveClass = (index) => {
        const updated = [...classInputs];
        updated.splice(index, 1);
        setClassInputs(updated);
        // Clear any associated errors when a row is removed
        clearErrors(`classInputs[${index}].className`);
        clearErrors(`classInputs[${index}].section`);
    };


    // MODIFIED: This function now runs after validation to open the modal.
    const onFormValidationSuccess = (data) => {
        // --- Keep the manual validation for class assignments here ---
        let hasClassErrors = false;
        const processedClassIds = classInputs
            .map((ci, index) => {
                if (!ci.className) {
                    setError(`classInputs[${index}].className`, { type: 'required', message: 'Class name is required' });
                    hasClassErrors = true;
                }
                if (!ci.section) {
                    setError(`classInputs[${index}].section`, { type: 'required', message: 'Section is required' });
                    hasClassErrors = true;
                }
                const prefix = classMap[ci.className];
                return prefix ? (prefix + ci.section.toUpperCase()) : '';
            })
            .filter(Boolean);

        if (hasClassErrors) {
            toast.error("Please fill in all required class and section fields.");
            return; // Stop if manual validation fails
        }
        // --- End of manual validation ---

        // If all validation passes, prepare the final payload
        const trimmedData = deepTrim(data);
        const finalPayload = {
            ...trimmedData,
            classes: processedClassIds,
        };

        setFormData(finalPayload); // Store the fully validated and processed data
        setIsModalOpen(true); // Open the modal
    };



    // NEW: This function handles the actual submission after the user confirms.
    const handleConfirmSubmit = async () => {
        if (!formData) return;

        setAddTeacherPageIsSubmitting(true);
        setIsModalOpen(false);

        try {
            if (editingTeacher) {
                await teacherApi.updateTeacher(editingTeacher._id, formData);
                toast.success("Teacher updated successfully!");
                setTimeout(() => navigate(from, { state: { refresh: true } }), 1500);
            } else {
                const result = await teacherApi.addTeacher(formData);
                toast.success(`Teacher added! ID: ${result.teacher.teacherId}`);
                reset();
                setClassInputs([{ className: "", section: "" }]);
            }
        } catch (error) {
            console.error("Submission error:", error);
            toast.error(error.message || "An unexpected error occurred.");
        } finally {
            setAddTeacherPageIsSubmitting(false);
            setFormData(null); // Clear the stored form data
        }
    };


    // NEW: This function handles when the user cancels the confirmation.
    const handleCancelSubmit = () => {
        setIsModalOpen(false);
        setFormData(null);
    };


    return (
        <div className="teacher-add-page__container">
            <form onSubmit={handleSubmit(onFormValidationSuccess)} className="teacher-add-page__form">
                <h2 className="teacher-add-page__form-title">
                    {editingTeacher ? "Update Teacher Information" : "Add New Teacher"}
                </h2>

                {/* Personal Details Section */}
                <div className="teacher-add-page__section-card">
                    <h3 className="teacher-add-page__section-heading">Personal Details</h3>

                    <div className="teacher-add-page__input-group">
                        <label className="teacher-add-page__label teacher-add-page__label--mandatory">
                            Teacher's Name:
                            <div className="teacher-add-page__input-with-icon">
                                <i className="fas fa-chalkboard-teacher teacher-add-page__input-icon"></i>
                                <input
                                    {...register("teacherName", { required: "Teacher name is required" })}
                                    placeholder="(First) / (Middle) / (Last)"
                                    className={`teacher-add-page__text-input ${errors.teacherName ? "teacher-add-page__input--error" : ""}`}
                                />
                                {errors.teacherName && (
                                    <i className="fas fa-exclamation-circle teacher-add-page__error-icon"></i>
                                )}
                            </div>
                            {errors.teacherName && (
                                <p className="teacher-add-page__error-message">{errors.teacherName.message}</p>
                            )}
                        </label>
                    </div>

                    <div className="teacher-add-page__input-group">
                        <label className="teacher-add-page__label teacher-add-page__label--mandatory">
                            Gender:
                            <div className="teacher-add-page__input-with-icon">
                                <i className="fas fa-venus-mars teacher-add-page__input-icon"></i>
                                <select
                                    {...register("gender", { required: "Gender is required" })}
                                    className={`teacher-add-page__select-input ${errors.gender ? "teacher-add-page__input--error" : ""}`}
                                    defaultValue=""
                                >
                                    <option value="" disabled selected>Select Gender</option>
                                    <option value="male">Male</option>
                                    <option value="female">Female</option>
                                </select>
                                {errors.gender && (
                                    <i className="fas fa-exclamation-circle teacher-add-page__error-icon"></i>
                                )}
                            </div>
                            {errors.gender && (
                                <p className="teacher-add-page__error-message">{errors.gender.message}</p>
                            )}
                        </label>
                    </div>

                    <div className="teacher-add-page__input-group">
                        <label className="teacher-add-page__label teacher-add-page__label--mandatory">
                            Email:
                            <div className="teacher-add-page__input-with-icon">
                                <i className="fas fa-envelope teacher-add-page__input-icon"></i>
                                <input
                                    type="email"
                                    {...register("email", {
                                        required: "Email is required",
                                        pattern: {
                                            value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                                            message: "Invalid email address",
                                        },
                                    })}
                                    placeholder="name@example.com"
                                    className={`teacher-add-page__text-input ${errors.email ? "teacher-add-page__input--error" : ""}`}
                                />
                                {errors.email && (
                                    <i className="fas fa-exclamation-circle teacher-add-page__error-icon"></i>
                                )}
                            </div>
                            {errors.email && (
                                <p className="teacher-add-page__error-message">{errors.email.message}</p>
                            )}
                        </label>
                    </div>

                    <div className="teacher-add-page__input-group">
                        <label className="teacher-add-page__label teacher-add-page__label--mandatory">
                            Education:
                            <div className="teacher-add-page__input-with-icon">
                                <i className="fas fa-user-graduate teacher-add-page__input-icon"></i>
                                <input
                                    {...register("education", { required: "Education is required" })}
                                    placeholder="e.g., Master's in Education"
                                    className={`teacher-add-page__text-input ${errors.education ? "teacher-add-page__input--error" : ""}`}
                                />
                                {errors.education && (
                                    <i className="fas fa-exclamation-circle teacher-add-page__error-icon"></i>
                                )}
                            </div>
                            {errors.education && (
                                <p className="teacher-add-page__error-message">{errors.education.message}</p>
                            )}
                        </label>
                    </div>

                    <div className="teacher-add-page__input-group">
                        <label className="teacher-add-page__label teacher-add-page__label--mandatory">
                            Phone Number:
                            <div className="teacher-add-page__input-with-icon">
                                <i className="fas fa-phone-alt teacher-add-page__input-icon"></i>
                                <input
                                    type="tel"
                                    {...register("phone", {
                                        required: "Phone number is required",
                                        pattern: {
                                            value: /^[0-9]{10}$/,
                                            message: "Invalid phone number (must be 10 digits)",
                                        },
                                    })}
                                    placeholder="e.g., 1234567890"
                                    className={`teacher-add-page__text-input ${errors.phone ? "teacher-add-page__input--error" : ""}`}
                                />
                                {errors.phone && (
                                    <i className="fas fa-exclamation-circle teacher-add-page__error-icon"></i>
                                )}
                            </div>
                            {errors.phone && (
                                <p className="teacher-add-page__error-message">{errors.phone.message}</p>
                            )}
                        </label>
                    </div>

                    <div className="teacher-add-page__input-group">
                        <label className="teacher-add-page__label teacher-add-page__label--mandatory"> {/* Changed to mandatory */}
                            Emergency Contact:
                            <div className="teacher-add-page__input-with-icon">
                                <i className="fas fa-phone-square-alt teacher-add-page__input-icon"></i>
                                <input
                                    type="tel"
                                    {...register("emergency", {
                                        required: "Emergency contact number is required", // Added required validation
                                        pattern: {
                                            value: /^[0-9]{10}$/,
                                            message: "Invalid phone number (must be 10 digits)",
                                        },
                                    })}
                                    placeholder="e.g., 0987654321" 
                                    className={`teacher-add-page__text-input ${errors.emergency ? "teacher-add-page__input--error" : ""}`}
                                />
                                {errors.emergency && (
                                    <i className="fas fa-exclamation-circle teacher-add-page__error-icon"></i>
                                )}
                            </div>
                            {errors.emergency && (
                                <p className="teacher-add-page__error-message">{errors.emergency.message}</p>
                            )}
                        </label>
                    </div>

                    <div className="teacher-add-page__input-group">
                        <label className="teacher-add-page__label">
                            Fixed Salary:
                            <div className="teacher-add-page__input-with-icon">
                                <i className="fas fa-money-bill-wave teacher-add-page__input-icon"></i>
                                <input
                                    {...register("fixedSalary", {
                                        min: { value: 0, message: "Salary cannot be negative" },
                                        valueAsNumber: true,
                                    })}
                                    placeholder="e.g., 50000 (Optional)"
                                    className={`teacher-add-page__text-input ${errors.fixedSalary ? "teacher-add-page__input--error" : ""}`}
                                />
                                {errors.fixedSalary && (
                                    <i className="fas fa-exclamation-circle teacher-add-page__error-icon"></i>
                                )}
                            </div>
                            {errors.fixedSalary && (
                                <p className="teacher-add-page__error-message">{errors.fixedSalary.message}</p>
                            )}
                        </label>
                    </div>
                </div>

                {/* Assigned Classes Section */}
                <div className="teacher-add-page__section-card">
                    <h3 className="teacher-add-page__section-heading">Assigned Classes</h3>
                    {classInputs.map((input, index) => (
                        <div key={index} className="teacher-add-page__class-assignment-group">
                            <div className="teacher-add-page__input-with-icon teacher-add-page__class-select-wrapper">
                                <i className="fas fa-school teacher-add-page__input-icon"></i>
                                <select
                                    value={input.className}
                                    onChange={(e) =>
                                        handleClassChange(index, "className", e.target.value)
                                    }
                                    className={`teacher-add-page__class-select ${errors[`classInputs[${index}].className`] ? "teacher-add-page__input--error" : ""}`}
                                >
                                    <option value="">Select Class</option>
                                    <option value="PlayGroup">Play Group</option>
                                    <option value="Nursery">Nursery</option>
                                    <option value="Pre Kindergarten">Pre Kindergarten</option>
                                    <option value="Kindergarten">Kindergarten</option>
                                    <option value="DayCare">Daycare</option>
                                </select>
                                {errors[`classInputs[${index}].className`] && (
                                    <i className="fas fa-exclamation-circle teacher-add-page__error-icon"></i>
                                )}
                            </div>
                            {errors[`classInputs[${index}].className`] && (
                                <p className="teacher-add-page__error-message">
                                    {errors[`classInputs[${index}].className`].message}
                                </p>
                            )}

                            <div className="teacher-add-page__input-with-icon teacher-add-page__class-select-wrapper">
                                <i className="fas fa-th-large teacher-add-page__input-icon"></i>
                                <select
                                    value={input.section}
                                    onChange={(e) =>
                                        handleClassChange(index, "section", e.target.value)
                                    }
                                    className={`teacher-add-page__class-select ${errors[`classInputs[${index}].section`] ? "teacher-add-page__input--error" : ""}`}
                                >
                                    <option value="">Select Section</option>
                                    <option value="A">A</option>
                                    <option value="B">B</option>
                                </select>
                                {errors[`classInputs[${index}].section`] && (
                                    <i className="fas fa-exclamation-circle teacher-add-page__error-icon"></i>
                                )}
                            </div>
                            {errors[`classInputs[${index}].section`] && (
                                <p className="teacher-add-page__error-message">
                                    {errors[`classInputs[${index}].section`].message}
                                </p>
                            )}

                            <button
                                type="button"
                                onClick={() => handleRemoveClass(index)}
                                className="teacher-add-page__remove-class-button"
                            >
                                <i className="fas fa-times-circle"></i>
                            </button>
                        </div>
                    ))}

                    <button type="button" onClick={handleAddClass} className="teacher-add-page__add-class-button">
                        + Add Class
                    </button>
                </div>

                {/* Submit Button */}
                <button
                    type="submit"
                    className={`teacher-add-page__submit-button ${addTeacherPageIsSubmitting ? 'teacher-add-page__submit-button--loading' : ''}`}
                    disabled={addTeacherPageIsSubmitting}
                >
                    {addTeacherPageIsSubmitting ? (
                        <>
                            <span className="teacher-add-page__spinner"></span> Submitting...
                        </>
                    ) : (
                        editingTeacher ? "Update Teacher" : "Add Teacher"
                    )}
                </button>
            </form>
            {isModalOpen && (
                <ConfirmationModal
                    message="Are you sure all the information entered is correct?"
                    onConfirm={handleConfirmSubmit}
                    onCancel={handleCancelSubmit}
                    isLoading={addTeacherPageIsSubmitting}
                />
            )}
            
            <ToastContainer position="top-right" autoClose={5000} />
        </div>
    );
};

export default AddTeacher;