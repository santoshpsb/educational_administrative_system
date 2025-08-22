import React, { useState, useEffect, useCallback } from "react";
import { useForm } from "react-hook-form";
import { useLocation, useNavigate } from "react-router-dom";

import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

// Import API services
// Removed 'classApi' as availability check is now part of 'studentApi'
import { studentApi } from "../../services/apiService";
import ConfirmationModal from "../../components/confirmation/ConfirmationModal"; // Adjust path if necessary


import "./add-student-page.css"; // Ensure this CSS file is correctly linked

const AddStudent = () => {
    const location = useLocation();
    const navigate = useNavigate();

        console.log('%c[AddStudent] Component rendered. Location state:', 'color: green;', location.state);


    // State variables for data fetching and display
    const [classAvailable, setClassAvailable] = useState(true); // True if class has space
    const [classId, setClassId] = useState(""); // Stores the actual class_id from backend
    const [skipAvailabilityCheck, setSkipAvailabilityCheck] = useState(false); // To suppress toasts on initial edit load
    const [isSubmitting, setIsSubmitting] = useState(false); // For form submission loading
    const [isLoadingAvailability, setIsLoadingAvailability] = useState(false); // For class availability check loading
    const [availabilityError, setAvailabilityError] = useState(""); // For class availability check errors

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState(null); 

    // Determine if we are editing an existing student
    const editingStudent = location.state?.student;
    const from = location.state?.from || "/student-view"; // Where to navigate after successful update

    const {
        register,
        formState: { errors },
        handleSubmit,
        reset,
        watch, // Used to watch changes in 'admissionSeeking' and 'section'
    } = useForm({ mode: "onChange" }); // Use onChange mode for real-time validation feedback

    // Watch for changes in 'admissionSeeking' (class name) and 'section' fields
    const watchedAdmissionSeeking = watch("admissionSeeking");
    const watchedSection = watch("section");

    // Function to check class availability - NOW USES STUDENTAPI
    const checkAvailability = useCallback(async () => {
        setAvailabilityError(""); // Clear previous errors
        setClassAvailable(true); // Optimistically assume available until checked
        setClassId(""); // Clear previous classId

        // Only proceed if both class name and section are provided
        if (!watchedAdmissionSeeking || !watchedSection) {
            setIsLoadingAvailability(false);
            // If fields are empty, the button should be disabled, but no error toast
            return;
        }

        setIsLoadingAvailability(true); // Start loading for availability check
        try {
            // Call the new studentApi method for class availability
            console.log(watchedAdmissionSeeking,watchedSection)
            const data = await studentApi.checkAdmissionClassAvailability(
                watchedAdmissionSeeking,
                watchedSection
            );

            setClassAvailable(data.available);
            if (data.available) {
                setClassId(data.classId); // Store the class_id returned from the backend
            } else {
                // Only show toast if not skipping (i.e., not initial load for editing)
                if (!skipAvailabilityCheck) {
                    toast.warn(data.message || "Class is full or invalid.");
                }
                setAvailabilityError(data.message || "Selected class is full or invalid.");
            }
        } catch (err) {
            console.error("Class availability check error:", err);
            setClassAvailable(false);
            setClassId("");
            // Display error message from apiService if available, otherwise a generic one
            if (!skipAvailabilityCheck) {
                toast.error(err.message || "Failed to check class availability due to a network error.");
            }
            setAvailabilityError(err.message || "Failed to check class availability.");
        } finally {
            setIsLoadingAvailability(false); // Stop loading regardless of success/failure
        }
    }, [watchedAdmissionSeeking, watchedSection, skipAvailabilityCheck]); // Dependencies for useCallback

    // Effect to trigger the availability check when watched fields change
    useEffect(() => {
        // Only trigger check if both fields have values
        if (watchedAdmissionSeeking && watchedSection) {
            if (editingStudent) {
                // In editing mode, re-enable toasts for user-initiated changes after initial load
                setSkipAvailabilityCheck(false);
                // Only re-check if the class/section actually changed from the original student's
                if (
                    watchedAdmissionSeeking !== editingStudent.classRef?.class_name ||
                    watchedSection !== editingStudent.classRef?.section
                ) {
                    checkAvailability();
                } else {
                    // If class/section is the same as original, assume it's available and set classId
                    // This avoids unnecessary API call if no change in class/section
                    setClassAvailable(true);
                    setClassId(editingStudent.classRef?.class_id || "");
                    setAvailabilityError("");
                }
            } 
         else {
            // If either field is cleared, reset availability status and clear error
                        console.log('%c[AddStudent Effect] No editingStudent. Form is being reset.', 'color: red; font-weight: bold;');

            setClassAvailable(true); // Assume available for new input
            setClassId("");
            setAvailabilityError("");
            setIsLoadingAvailability(false); // Ensure loading is off
        }
}}, [watchedAdmissionSeeking, watchedSection, editingStudent, checkAvailability]);

    // Populate form fields when editingStudent data is available
    useEffect(() => {
        if (editingStudent) {
            const studentToEdit = { ...editingStudent };

            // Format DOB to YYYY-MM-DD for input type="date"
            if (studentToEdit.dob) {
                studentToEdit.dob = studentToEdit.dob.slice(0, 10);
            }

            reset({
                ...studentToEdit,
                dob: studentToEdit.dob || "",
                admissionSeeking: studentToEdit.classRef?.class_name || "",
                section: studentToEdit.classRef?.section || "",
                // Ensure nested objects are handled if they can be null/undefined
                address: studentToEdit.address || {},
                father: studentToEdit.father || {},
                mother: studentToEdit.mother || {},
                guardian: studentToEdit.guardian || {},
            });
            // Set initial classId for editing mode
            setClassId(editingStudent.classRef?.class_id || "");
            // Temporarily skip availability check toasts during initial load
            setSkipAvailabilityCheck(true);
            const timer = setTimeout(() => setSkipAvailabilityCheck(false), 500);
            return () => clearTimeout(timer);
        } else {
        reset(); // Clears all react-hook-form fields
        setClassId("");
        setClassAvailable(true); // Reset availability status
        setAvailabilityError("");
        setSkipAvailabilityCheck(false);
    }
    }, [editingStudent, reset]);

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


    // Its job is to open the confirmation modal.
    const onFormValidationSuccess = (data) => {
        setFormData(data); // Store the validated form data
        setIsModalOpen(true); // Open the modal
    };


    //  This function handles the actual submission after the user confirms in the modal.
    const handleConfirmSubmit = async () => {
        if (!formData) return; // Safety check

        setIsSubmitting(true);
        setIsModalOpen(false); // Close the modal immediately

        try {
            if (!classAvailable || !classId) {
                toast.error(availabilityError || "Selected class is full. Please choose another.");
                return; // No finally block needed here as we want to keep isSubmitting true until resolved
            }

            const trimmedData = deepTrim(formData);
            const fullPayload = { ...trimmedData, class_id: classId };

            if (editingStudent) {
                await studentApi.updateStudent(editingStudent._id, fullPayload);
                toast.success(`Student updated successfully!`);
                setTimeout(() => navigate(from, { state: { refresh: true } }), 2000);
            } else {
                const result = await studentApi.addStudent(fullPayload);
                toast.success(`Student added successfully! Student ID: ${result.student.studentId}`);
                reset();
                setClassId("");
                setClassAvailable(true);
                setAvailabilityError("");
            }
        } catch (error) {
            console.error("Submission error:", error);
            toast.error(error.message || "An unexpected error occurred.");
        } finally {
            setIsSubmitting(false);
            setFormData(null); // Clear the stored form data
        }
    };


    // This function handles when the user cancels the confirmation.
    const handleCancelSubmit = () => {
        setIsModalOpen(false);
        setFormData(null); // Clear the stored form data
    };


   
    // Determine if the submit button should be disabled
    const disableSubmitButton =
        isSubmitting || // Form is currently submitting
        isLoadingAvailability || // Availability check is in progress
        !classAvailable ; // Class/section is not available according to API

    return (
        <div className="add-student-page__container">
            <form onSubmit={handleSubmit(onFormValidationSuccess)} className="add-student-page__form">
                <h2 className="add-student-page__form-title">
                    {editingStudent ? "Update Student Information" : "Register New Student"}
                </h2>

                {/* Admission Details Section */}
                <div className="add-student-page__section-card">
                    <h3 className="add-student-page__section-heading">Admission Details</h3>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Admission seeking in:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-school add-student-page__input-icon"></i>
                                <select
                                    {...register("admissionSeeking", { required: "Admission class is required" })}
                                    className={`add-student-page__select-input ${errors.admissionSeeking ? "add-student-page__input--error" : ""}`}
                                    defaultValue=""
                                >
                                    <option value="" disabled>
                                        Select an option
                                    </option>
                                    <option value="PlayGroup">PlayGroup</option>
                                    <option value="Nursery">Nursery</option>
                                    <option value="Pre Kindergarten">Pre Kindergarten</option>
                                    <option value="Kindergarten">Kindergarten</option>
                                    <option value="DayCare">DayCare</option>
                                </select>
                            </div>
                            {errors.admissionSeeking && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.admissionSeeking.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Section:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-th add-student-page__input-icon"></i>
                                <select
                                    {...register("section", { required: "Section is required" })}
                                    className={`add-student-page__select-input ${errors.section ? "add-student-page__input--error" : ""}`}
                                    defaultValue=""
                                >
                                    <option value="" disabled>
                                        Select section
                                    </option>
                                    <option value="A">A</option>
                                    <option value="B">B</option>
                                </select>
                            </div>
                            {errors.section && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.section.message}</p>
                                </>
                            )}
                        </label>
                    </div>
                    {/* Display availability status */}
                    <div className="add-student-page__availability-status">
                        {isLoadingAvailability && <p>Checking class availability...</p>}
                        {!isLoadingAvailability && availabilityError && (
                            <p className="add-student-page__error-message">{availabilityError}</p>
                        )}
                        {!isLoadingAvailability && !availabilityError && watchedAdmissionSeeking && watchedSection && classAvailable && (
                            <p className="add-student-page__success-message">Class and Section are available!</p>
                        )}
                    </div>
                </div>

                {/* Candidate's Personal Details Section */}
                <div className="add-student-page__section-card">
                    <h3 className="add-student-page__section-heading">Candidate's Personal Details</h3>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Student's Name:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-user-graduate add-student-page__input-icon"></i>
                                <input
                                    {...register("studentName", { required: "Student name is required" })}
                                    placeholder="(First) / (Middle) / (Last)"
                                    className={`add-student-page__text-input ${errors.studentName ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.studentName && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.studentName.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Date of Birth:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-calendar-alt add-student-page__input-icon"></i>
                                <input
                                    type="date"
                                    {...register("dob", { required: "Date of Birth is required" })}
                                    className={`add-student-page__date-input ${errors.dob ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.dob && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.dob.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Gender:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-venus-mars add-student-page__input-icon"></i>
                                <select
                                    {...register("gender", { required: "Gender is required" })}
                                    className={`add-student-page__select-input ${errors.gender ? "add-student-page__input--error" : ""}`}
                                    defaultValue=""
                                >
                                    <option value="" disabled selected>Select Gender</option>
                                    <option value="male">Male</option>
                                    <option value="female">Female</option>
                                </select>
                            </div>
                            {errors.gender && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.gender.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Place of Birth:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-globe-asia add-student-page__input-icon"></i>
                                <input
                                    {...register("placeOfBirth", { required: "Place of Birth is required" })}
                                    placeholder="Place of Birth"
                                    className={`add-student-page__text-input ${errors.placeOfBirth ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.placeOfBirth && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.placeOfBirth.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Nationality:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-flag add-student-page__input-icon"></i>
                                <input
                                    {...register("nationality", { required: "Nationality is required" })}
                                    placeholder="Nationality"
                                    className={`add-student-page__text-input ${errors.nationality ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.nationality && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.nationality.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            First Language:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-language add-student-page__input-icon"></i>
                                <input
                                    {...register("firstLanguage", { required: "First Language is required" })}
                                    placeholder="First Language"
                                    className={`add-student-page__text-input ${errors.firstLanguage ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.firstLanguage && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.firstLanguage.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label">
                            Other Languages Known:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-comments add-student-page__input-icon"></i>
                                <input
                                    {...register("otherLanguages")}
                                    placeholder="Other Languages"
                                    className="add-student-page__text-input"
                                />
                            </div>
                        </label>
                    </div>
                </div>

                {/* Residential address & family information Section */}
                <div className="add-student-page__section-card">
                    <h3 className="add-student-page__section-heading">Residential Address & Family Information</h3>

                    {/* Location */}
                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Location:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-map-marker-alt add-student-page__input-icon"></i>
                                <input
                                    {...register("address.location", { required: "Location is required" })}
                                    placeholder="Location"
                                    className={`add-student-page__address-input ${errors.address?.location ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.address?.location && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.address.location.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    {/* City */}
                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            City:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-city add-student-page__input-icon"></i>
                                <input
                                    {...register("address.city", { required: "City is required" })}
                                    placeholder="City"
                                    className={`add-student-page__address-input ${errors.address?.city ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.address?.city && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.address.city.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    {/* State */}
                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            State:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-map add-student-page__input-icon"></i>
                                <input
                                    {...register("address.state", { required: "State is required" })}
                                    placeholder="State"
                                    className={`add-student-page__address-input ${errors.address?.state ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.address?.state && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.address.state.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    {/* Country */}
                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Country:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-globe-americas add-student-page__input-icon"></i>
                                <input
                                    {...register("address.country", { required: "Country is required" })}
                                    placeholder="Country"
                                    className={`add-student-page__address-input ${errors.address?.country ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.address?.country && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.address.country.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    {/* Pincode */}
                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Pincode:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-thumbtack add-student-page__input-icon"></i>
                                <input
                                    {...register("address.pincode", {
                                        required: "Pincode is required",
                                        pattern: {
                                            value: /^[0-9]{6}$/,
                                            message: "Invalid pincode (must be 6 digits)",
                                        },
                                    })}
                                    placeholder="Pincode"
                                    type="text"
                                    inputMode="numeric"
                                    className={`add-student-page__address-input ${errors.address?.pincode ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.address?.pincode && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.address.pincode.message}</p>
                                </>
                            )}
                        </label>
                    </div>
                </div>

                {/* Father's Details Section */}
                <div className="add-student-page__section-card">
                    <h3 className="add-student-page__section-heading">Father</h3>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Full Name:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-user-tie add-student-page__input-icon"></i>
                                <input
                                    {...register("father.fullName", { required: "Father's full name is required" })}
                                    placeholder="(First) / (Middle) / (Last)"
                                    className={`add-student-page__text-input ${errors.father?.fullName ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.father?.fullName && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.father.fullName.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Email:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-envelope add-student-page__input-icon"></i>
                                <input
                                    type="email"
                                    {...register("father.email", { required: "Father's email is required", pattern: { value: /^\S+@\S+$/i, message: "Invalid email address" } })}
                                    className={`add-student-page__text-input ${errors.father?.email ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.father?.email && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.father.email.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Educational Qualification:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-graduation-cap add-student-page__input-icon"></i>
                                <input
                                    {...register("father.education", { required: "Father's education is required" })}
                                    className={`add-student-page__text-input ${errors.father?.education ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.father?.education && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.father.education.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Profession:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-briefcase add-student-page__input-icon"></i>
                                <input
                                    {...register("father.profession", { required: "Father's profession is required" })}
                                    className={`add-student-page__text-input ${errors.father?.profession ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.father?.profession && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.father.profession.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Company Name:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-building add-student-page__input-icon"></i>
                                <input
                                    {...register("father.companyName", { required: "Father's company name is required" })}
                                    className={`add-student-page__text-input ${errors.father?.companyName ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.father?.companyName && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.father.companyName.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Designation:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-user-tag add-student-page__input-icon"></i>
                                <input
                                    {...register("father.designation", { required: "Father's designation is required" })}
                                    className={`add-student-page__text-input ${errors.father?.designation ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.father?.designation && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.father.designation.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Phone:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-phone-alt add-student-page__input-icon"></i>
                                <input
                                    type="tel"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    {...register("father.phone", {
                                        required: "Father's phone number is required",
                                        pattern: {
                                            value: /^[0-9]{10}$/,
                                            message: "Invalid phone number (must be 10 digits)",
                                        },
                                    })}
                                    className={`add-student-page__text-input ${errors.father?.phone ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.father?.phone && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.father.phone.message}</p>
                                </>
                            )}
                        </label>
                    </div>
                </div>

                {/* Mother's Details Section */}
                <div className="add-student-page__section-card">
                    <h3 className="add-student-page__section-heading">Mother</h3>
                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Full Name:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-user-tie add-student-page__input-icon"></i>
                                <input
                                    {...register("mother.fullName", { required: "Mother's full name is required" })}
                                    placeholder="(First) / (Middle) / (Last)"
                                    className={`add-student-page__text-input ${errors.mother?.fullName ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.mother?.fullName && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.mother.fullName.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Email:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-envelope add-student-page__input-icon"></i>
                                <input
                                    type="email"
                                    {...register("mother.email", { required: "Mother's email is required", pattern: { value: /^\S+@\S+$/i, message: "Invalid email address" } })}
                                    className={`add-student-page__text-input ${errors.mother?.email ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.mother?.email && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.mother.email.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Educational Qualification:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-graduation-cap add-student-page__input-icon"></i>
                                <input
                                    {...register("mother.education", { required: "Mother's education is required" })}
                                    className={`add-student-page__text-input ${errors.mother?.education ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.mother?.education && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.mother.education.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Profession:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-briefcase add-student-page__input-icon"></i>
                                <input
                                    {...register("mother.profession", { required: "Mother's profession is required" })}
                                    className={`add-student-page__text-input ${errors.mother?.profession ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.mother?.profession && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.mother.profession.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label">
                            Company Name:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-building add-student-page__input-icon"></i>
                                <input
                                    {...register("mother.companyName")}
                                    className="add-student-page__text-input"
                                />
                            </div>
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Designation:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-user-tag add-student-page__input-icon"></i>
                                <input
                                    {...register("mother.designation", { required: "Mother's designation is required" })}
                                    className={`add-student-page__text-input ${errors.mother?.designation ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.mother?.designation && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.mother.designation.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Phone:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-phone-alt add-student-page__input-icon"></i>
                                <input
                                    type="tel"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    {...register("mother.phone", {
                                        required: "Mother's phone number is required",
                                        pattern: {
                                            value: /^[0-9]{10}$/,
                                            message: "Invalid phone number (must be 10 digits)",
                                        },
                                    })}
                                    className={`add-student-page__text-input ${errors.mother?.phone ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.mother?.phone && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.mother.phone.message}</p>
                                </>
                            )}
                        </label>
                    </div>
                </div>

                {/* Guardian Details Section */}
                <div className="add-student-page__section-card">
                    <h3 className="add-student-page__section-heading">Guardian (if applicable)</h3>
                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Full Name:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-user add-student-page__input-icon"></i>
                                <input
                                    {...register("guardian.fullName", { required: "Guardian's full name is required" })}
                                    placeholder="(First) / (Middle) / (Last)"
                                    className={`add-student-page__text-input ${errors.guardian?.fullName ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.guardian?.fullName && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.guardian.fullName.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Email:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-envelope add-student-page__input-icon"></i>
                                <input
                                    type="email"
                                    {...register("guardian.email", { required: "Guardian's email is required", pattern: { value: /^\S+@\S+$/i, message: "Invalid email address" } })}
                                    className={`add-student-page__text-input ${errors.guardian?.email ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.guardian?.email && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.guardian.email.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Relation with student:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-users add-student-page__input-icon"></i>
                                <input
                                    {...register("guardian.relationWithStudent", { required: "Relation with student is required" })}
                                    className={`add-student-page__text-input ${errors.guardian?.relationWithStudent ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.guardian?.relationWithStudent && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.guardian.relationWithStudent.message}</p>
                                </>
                            )}
                        </label>
                    </div>

                    <div className="add-student-page__input-group">
                        <label className="add-student-page__label add-student-page__label--mandatory">
                            Phone:
                            <div className="add-student-page__input-with-icon">
                                <i className="fas fa-phone-alt add-student-page__input-icon"></i>
                                <input
                                    type="tel"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    {...register("guardian.phone", {
                                        required: "Guardian's phone number is required",
                                        pattern: {
                                            value: /^[0-9]{10}$/,
                                            message: "Invalid phone number (must be 10 digits)",
                                        },
                                    })}
                                    className={`add-student-page__text-input ${errors.guardian?.phone ? "add-student-page__input--error" : ""}`}
                                />
                            </div>
                            {errors.guardian?.phone && (
                                <>
                                    <i className="fas fa-exclamation-circle add-student-page__error-icon"></i>
                                    <p className="add-student-page__error-message">{errors.guardian.phone.message}</p>
                                </>
                            )}
                        </label>
                    </div>
                </div>

                {/* Submit Button */}
                <div className="add-student-page__button-group">
                    <button
                        type="submit"
                        className="add-student-page__submit-button"
                        disabled={disableSubmitButton}
                    >
                        {isSubmitting ? (
                            <>
                                <span className="add-student-page__spinner"></span>
                                {editingStudent ? "Updating..." : "Registering..."}
                            </>
                        ) : (
                            editingStudent ? "Update Student" : "Register Student"
                        )}
                    </button>
                </div>
            </form>
            {isModalOpen && (
                <ConfirmationModal
                    message="Are you sure all the information entered is correct?"
                    onConfirm={handleConfirmSubmit}
                    onCancel={handleCancelSubmit}
                    isLoading={isSubmitting}
                />
            )}
            
            <ToastContainer position="top-right" autoClose={5000} />
        </div>
    );
};

export default AddStudent;