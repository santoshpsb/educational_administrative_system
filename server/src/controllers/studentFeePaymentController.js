const Student = require("../models/StudentProfileModel");
const StudentFeeSummary = require("../models/StudentFeeSummaryModel");
const FeeCategoryConfig = require("../models/FeeCategoryModel");
const FeeReceipt = require("../models/StudentFeeReceiptModel");
const FeeReceiptIndex = require("../models/FeeReceiptIndexModel");
const { getCurrentAcademicYear } = require("../utils/getCurrentAcademicYear");
const getNextId = require("../utils/idGeneratorUtilities");

// Helper function for consistent error responses
const sendError = (res, statusCode, message, errorDetails) => {
    console.error(`Error ${statusCode}: ${message}`, errorDetails);
    res.status(statusCode).json({ message });
};

// GET Controller for /api/fee-payment/init
exports.getPaymentInit = async (req, res) => {
    const { studentId } = req.query;

    if (!studentId) {
        return sendError(res, 400, "Student ID is required");
    }

    try {
        const student = await Student.findOne({ studentId });
        if (!student) {
            return sendError(res, 404, "Student not found");
        }
        if (!student.active) {
            return sendError(res, 400, "Student is not currently active");
        }

        const academicYear = getCurrentAcademicYear();
        const feeSummary = await StudentFeeSummary.findOne({ studentId: student._id, academicYear });

        if (!feeSummary) {
            return sendError(res, 400, "No fee summary found. Please configure the fees first.");
        }

        const config = await FeeCategoryConfig.findOne({ academicYear });
        const activeCategories = config?.activeCategories || [];

        const dueAmounts = {};
        activeCategories.forEach((cat) => {
            const actualAmt = feeSummary.actual?.[cat] ?? 0;
            const paidAmt = feeSummary.paid?.[cat] ?? 0;
            let due = actualAmt - paidAmt;

            if (cat === "tuition") {
                const discount = feeSummary.discount || 0;
                due -= discount;
            }

            dueAmounts[cat] = due < 0 ? 0 : due;
        });

        res.json({
            studentName: student.studentName,
            active: student.active,
            activeCategories,
            dueAmounts,
        });
    } catch (err) {
        console.error("Error in getPaymentInit:", err);
        sendError(res, 500, "Server error", err);
    }
};

// POST Controller for /api/fee-payment/pay
exports.processPayment = async (req, res) => {
    const { studentId, payments, paidBy, paymentMode, note, paidOn } = req.body;
    const receivedBy = req.user.name;

    if (!studentId || !Array.isArray(payments) || payments.length === 0 || !paidBy || !paymentMode) {
        return sendError(res, 400, "Missing or invalid payment data");
    }

    try {
        const student = await Student.findOne({ studentId });
        if (!student) {
            return sendError(res, 404, "Student not found");
        }
        if (!student.active) {
            return sendError(res, 400, "Student not active");
        }

        const academicYear = getCurrentAcademicYear();
        const feeSummary = await StudentFeeSummary.findOne({ studentId: student._id, academicYear });

        if (!feeSummary) {
            return sendError(res, 400, "Fee summary not found. Create summary first.");
        }

        const config = await FeeCategoryConfig.findOne({ academicYear });
        const activeCategories = config?.activeCategories || [];

        const receiptItems = [];

        for (const pay of payments) {
            const { category, amountPaid } = pay;

            if (!category || typeof amountPaid !== "number" || amountPaid <= 0) {
                return sendError(res, 400, "Invalid payment entry");
            }

            if (!activeCategories.includes(category)) {
                return sendError(res, 400, `Category ${category} not active`);
            }

            const actualAmt = feeSummary.actual?.[category] ?? 0;
            const currentPaidAmt = feeSummary.paid?.[category] ?? 0;
            let dueAmt = actualAmt - currentPaidAmt;

            if (category === "tuition") {
                const discount = feeSummary.discount || 0;
                dueAmt -= discount;
            }

            if (amountPaid > dueAmt) {
                return sendError(res, 400, `Payment for ${category} exceeds due amount`);
            }

            // Atomically update the paid amount in the summary
            feeSummary.paid[category] = currentPaidAmt + amountPaid;
            receiptItems.push({ category, amtPaid: amountPaid });
        }

        feeSummary.updatedBy = receivedBy;
        feeSummary.updatedAt = new Date();
        await feeSummary.save();

        const receiptNumber = await getNextId("WR");

        const receiptDoc = await FeeReceipt.create({
            studentId: student._id,
            studentName: student.studentName,
            academicYear,
            receiptNumber,
            paidBy,
            receivedBy,
            paymentMode,
            note: note || "",
            payments: receiptItems,
            date: paidOn ? new Date(paidOn) : new Date(),
        });

        await FeeReceiptIndex.findOneAndUpdate(
            { studentId: student._id, academicYear },
            { $push: { receipts: receiptDoc._id } },
            { upsert: true, new: true }
        );

        res.json({
            message: "Payment recorded and receipt generated",
            receiptNumber,
            receiptId: receiptDoc._id,
        });
    } catch (err) {
        console.error("Error in processPayment:", err);
        sendError(res, 500, "Internal server error", err);
    }
};
