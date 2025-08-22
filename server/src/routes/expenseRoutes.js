const express = require("express");
const router = express.Router();
const checkAuth = require("../middleware/jwtAuthenticationMiddleware"); 
const checkAdmin = require("../middleware/adminRoleCheckMiddleware"); 
const expenseController = require("../controllers/expenseController");

// @route POST /api/expenses
// @desc Add a new expense
// @access Private (Admin only)
router.post("/", checkAuth, checkAdmin, expenseController.addExpense);

// @route GET /api/expenses/report
// @desc Get a monthly expense report with pagination and aggregated salary data
// @access Private (Admin only)
router.get("/report", checkAuth, checkAdmin, expenseController.getMonthlyReport);


module.exports = router;