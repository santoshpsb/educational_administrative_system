const Student = require("../models/StudentProfileModel");
const FeeCategoryConfig = require("../models/FeeCategoryModel");
const StudentFeeSummary=require("../models/StudentFeeSummaryModel");
const { FEE_CATEGORIES } = require("../utils/feeTypesList");
const { getCurrentAcademicYear } = require("../utils/getCurrentAcademicYear");

// --- Helper for consistent error responses ---
const sendErrorResponse = (res, statusCode, message, errorDetails = {}) => {
    console.error(`[${new Date().toISOString()}] Backend Error ${statusCode}: ${message}`, errorDetails);
    res.status(statusCode).json({ message });
};

// ✅ GET Controller: Handles fetching student fee configuration data
exports.getStudentConfig = async (req, res) => {
    const { studentId } = req.query;
    const year = getCurrentAcademicYear();

    if (!studentId || typeof studentId !== 'string' || studentId.trim() === '') {
        return sendErrorResponse(res, 400, "Student ID is required and must be a non-empty string.");
    }

    try {
        const student = await Student.findOne({ studentId: studentId.trim() });

        if (!student) {
            return sendErrorResponse(res, 404, "Student not found.");
        }

        if (!student.active) {
            return sendErrorResponse(res, 400, "Student is not currently studying in school.");
        }

        const config = await FeeCategoryConfig.findOne({ academicYear: year });
        const activeCategories = config?.activeCategories || FEE_CATEGORIES;

        const summary = await StudentFeeSummary.findOne({
            studentId: student._id,
            academicYear: year,
        });

        if (summary) {
            return res.json({
                _id: summary._id,
                studentName: student.studentName,
                activeCategories,
                actual: summary.actual,
                discount: summary.discount || 0,
            });
        }

        return res.json({
            studentName: student.studentName,
            activeCategories,
            actual: {},
            discount: 0,
        });
    } catch (err) {
        sendErrorResponse(res, 500, "Failed to load student fee information due to a server error.", { error: err.message, stack: err.stack, studentId });
    }
};

// ✅ POST Controller: Handles saving new or updating existing student fee data
exports.saveStudentConfig = async (req, res) => {
    const { studentId, actual, discount, summaryId } = req.body;
    const year = getCurrentAcademicYear();

    // Input Validation
    if (!studentId || typeof studentId !== 'string' || studentId.trim() === '') {
        return sendErrorResponse(res, 400, "Student ID is required and must be a non-empty string.");
    }
    if (typeof actual !== 'object' || actual === null) {
        return sendErrorResponse(res, 400, "'actual' fee data is required and must be an object.");
    }
    const parsedDiscount = Number(discount);
    if (isNaN(parsedDiscount) || parsedDiscount < 0) {
        return sendErrorResponse(res, 400, "Discount must be a valid non-negative number.");
    }

    try {
        const student = await Student.findOne({ studentId: studentId.trim() });
        if (!student) {
            return sendErrorResponse(res, 404, "Student not found for fee configuration.");
        }

        const updateActualData = {};
        const config = await FeeCategoryConfig.findOne({ academicYear: year });
        const allowedCategories = config?.activeCategories || FEE_CATEGORIES;

        // Validate and populate actual fee amounts
        for (const cat of allowedCategories) {
            const amount = Number(actual[cat]);
            if (isNaN(amount) || amount < 0) {
                return sendErrorResponse(res, 400, `Invalid or missing amount for fee category '${cat}'. Must be a non-negative number.`, { category: cat, value: actual[cat] });
            }
            updateActualData[cat] = amount;
        }

        const updatePayload = {
            academicYear: year,
            studentId: student._id,
            actual: updateActualData,
            discount: parsedDiscount,
            updatedBy: req.tokenadmin?.name || "System",
            updatedAt: new Date(),
        };

        let summaryDoc;
        if (summaryId) {
            summaryDoc = await StudentFeeSummary.findOneAndUpdate(
                { _id: summaryId, studentId: student._id, academicYear: year },
                updatePayload,
                { new: true, runValidators: true }
            );
            if (!summaryDoc) {
                return sendErrorResponse(res, 404, "Existing fee summary not found or does not match student/academic year.");
            }
        } else {
            let existingSummary = await StudentFeeSummary.findOne({ studentId: student._id, academicYear: year });
            if (existingSummary) {
                summaryDoc = await StudentFeeSummary.findByIdAndUpdate(
                    existingSummary._id,
                    updatePayload,
                    { new: true, runValidators: true }
                );
                if (!summaryDoc) {
                    return sendErrorResponse(res, 500, "Failed to update existing fee summary.", { existingSummaryId: existingSummary._id });
                }
            } else {
                summaryDoc = await StudentFeeSummary.create(updatePayload);
            }
        }

        student.feeRef = summaryDoc._id;
        await student.save();

        res.status(200).json({
            message: "Student fee summary saved successfully.",
            summaryId: summaryDoc._id,
        });
    } catch (err) {
        if (err.name === 'ValidationError') {
            const errors = Object.keys(err.errors).map(key => err.errors[key].message);
            return sendErrorResponse(res, 400, `Validation Error: ${errors.join(', ')}`, { mongooseError: err.message, details: err.errors });
        }
        sendErrorResponse(res, 500, "Failed to save student fee summary due to a server error.", { error: err.message, stack: err.stack, payload: req.body });
    }
};
