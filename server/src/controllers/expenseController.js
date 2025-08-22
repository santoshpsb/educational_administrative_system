const Expense = require("../models/ExpenseModel");
const TeacherSalary = require("../models/TeacherSalaryModel");

const LIMIT = 25;

/**
 * @desc    Add a new expense entry
 * @route   POST /api/expenses
 * @access  Private (Admin only)
 */
exports.addExpense = async (req, res) => {
  try {
    const { date, category, subcategory, amount, description } = req.body;

    // Check for required fields
    if (!date || !category || !subcategory || !amount) {
      return res.status(400).json({ message: "All required fields must be provided." });
    }
    // Create a new expense instance
    const newExpense = new Expense({
      date,
      category,
      subcategory,
      amount,
      description,
      // User's name is extracted from the JWT payload attached to the request
      enteredBy: req.user.name, 
    });

    // Save the new expense to the database
    await newExpense.save();
    res.status(201).json({ message: "Expense recorded successfully", data: newExpense });
  } catch (err) {
    console.error("Expense save failed:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * @desc    Fetch a monthly expense report with pagination and aggregated salary data
 * @route   GET /api/expenses/report
 * @access  Private (Admin only)
 */
exports.getMonthlyReport = async (req, res) => {
  try {
    const { month, year, page = 1 } = req.query;

    if (!month || !year) {
      return res.status(400).json({ message: "Month and year are required" });
    }

    const reportMonth = parseInt(month);
    const reportYear = parseInt(year);

    // Step 1: Get normal expenses of the selected month
    const startOfMonth = new Date(reportYear, reportMonth - 1, 1);
    const endOfMonth = new Date(reportYear, reportMonth, 0, 23, 59, 59);

    let expenses = await Expense.find({
      date: { $gte: startOfMonth, $lte: endOfMonth },
    }).sort({ date: 1 });

    // Step 2: Determine previous month for salary to be included in this report
    let salaryMonth, salaryYear;
    if (reportMonth === 1) { // If report is for January, salary is for last December
      salaryMonth = 12;
      salaryYear = reportYear - 1;
    } else {
      salaryMonth = reportMonth - 1;
      salaryYear = reportYear;
    }

    // Step 3: Fetch total teacher salaries for previous month
    const salaryRecords = await TeacherSalary.find({
      salaryMonth: { $gte: new Date(salaryYear, salaryMonth - 1, 1), $lte: new Date(salaryYear, salaryMonth, 0, 23, 59, 59) },
    });

    let totalMonthlyExpense = expenses.reduce(
        (sum, record) => sum + record.amount,
        0
    );

    if (salaryRecords.length > 0) {
      const totalSalaryPaid = salaryRecords.reduce(
        (sum, record) => sum + record.salaryPaid,
        0
      );
      
      const salaryExpense = {
        _id: `salary-${reportMonth}-${reportYear}`, // Create a unique ID for React's key prop
        date: startOfMonth, // Expense is considered at the start of the current report month
        category: "Salary",
        subcategory: "All Teachers",
        amount: totalSalaryPaid,
        description: `Salary expense for ${salaryMonth}-${salaryYear}`,
        enteredBy: "System",
      };

      // Step 4: Add salary expense to the beginning of the list
      expenses.unshift(salaryExpense);
      totalMonthlyExpense += totalSalaryPaid;
    }

    // Step 5: Paginate the combined list
    const total = expenses.length;
    const paginatedExpenses = expenses.slice(
      (page - 1) * LIMIT,
      page * LIMIT
    );
    const totalPages = Math.ceil(total / LIMIT);

    return res.json({
      expenses: paginatedExpenses,
      totalPages,
      hasMore: page < totalPages,
      totalMonthlyExpense,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Something went wrong" });
  }
};