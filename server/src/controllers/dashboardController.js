const Student = require("../models/StudentProfileModel");
const Teacher = require("../models/TeacherProfileModel");
const Class = require("../models/SchoolClassModel");
const Expense = require("../models/ExpenseModel");
const TeacherSalary = require("../models/TeacherSalaryModel");
const FeeCategoryConfig = require("../models/FeeCategoryModel");
const StudentFeeSummary = require("../models/StudentFeeSummaryModel");
const { getCurrentAcademicYear } = require("../utils/getCurrentAcademicYear"); // Assuming this is the correct path

/**
 * @desc    Get a summary of key school metrics for the main dashboard
 * @route   GET /api/dashboard/summary
 * @access  Private (All authenticated roles)
 */
exports.getDashboardSummary = async (req, res) => {
    try {
        const currentYear = getCurrentAcademicYear();
        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
        const prevMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
        const prevMonthYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();

        // --- Parallel Data Fetching ---
        const [
            totalStudents,
            totalTeachers,
            classDistribution,
            config,
            feeSummaries,
            regularExpenses,
            teacherSalaries
        ] = await Promise.all([
            Student.countDocuments({ active: true }),
            Teacher.countDocuments({ active: true }),
            Class.aggregate([
                { $group: { _id: "$class_name", students: { $sum: "$no_of_students" } } },
                { $project: { name: "$_id", students: 1, _id: 0 } },
                { $sort: { name: 1 } }
            ]),
            FeeCategoryConfig.findOne({ academicYear: currentYear }).lean(),
            StudentFeeSummary.find({ academicYear: currentYear, studentId: { $ne: null } }).populate('studentId', 'active').lean(),
            Expense.find({ date: { $gte: monthStart, $lte: monthEnd } }).lean(),
            TeacherSalary.find({
                salaryMonth: {
                    $gte: new Date(prevMonthYear, prevMonth, 1),
                    $lte: new Date(prevMonthYear, prevMonth + 1, 0, 23, 59, 59, 999)
                }
            }).lean()
        ]);

        // Filter fee summaries for active students only
        const activeFeeSummaries = feeSummaries.filter(s => s.studentId && s.studentId.active);
        
        // --- Fee Paid Stats Calculation ---
        const activeCategories = config?.activeCategories || [];
        let paidStudents = 0;
        for (const summary of activeFeeSummaries) {
            let fullyPaid = true;
            for (const category of activeCategories) {
                const actual = summary.actual?.[category];
                const paid = summary.paid?.[category] || 0;
                const discount = (category.toLowerCase() === "tuition" ? summary.discount : 0) || 0;
                if (actual != null && (actual - discount - paid > 0)) {
                    fullyPaid = false;
                    break;
                }
            }
            if (fullyPaid) paidStudents++;
        }

        const dueStudents = totalStudents - paidStudents;
        const paidPercentage = totalStudents > 0 ? (paidStudents / totalStudents) * 100 : 0;

        // --- Expense Summary Calculation ---
        const totalRegularExpense = regularExpenses.reduce((acc, exp) => acc + (exp.amount || 0), 0);
        const totalSalaryExpense = teacherSalaries.reduce((acc, sal) => acc + (sal.salaryPaid || 0), 0);
        const totalExpense = totalRegularExpense + totalSalaryExpense;
        // --- Final Response ---
        res.json({
            totalStudents,
            totalTeachers,
            classDistribution,
            feePaymentStatus: {
                totalStudents,
                paidStudents,
                dueStudents,
                paidPercentage: parseFloat(paidPercentage.toFixed(2))
            },
            currentMonthExpenses: {
                totalRegularExpense,
                totalSalaryExpense,
                totalExpense
            }
        });
    } catch (error) {
        console.error("Dashboard summary error:", error);
        res.status(500).json({ message: "Failed to load dashboard data" });
    }
};