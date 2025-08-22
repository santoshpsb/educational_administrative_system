const express = require("express");
const router = express.Router();
const verifyToken = require("../middleware/jwtAuthenticationMiddleware");
const checkAdminRole=require("../middleware/adminRoleCheckMiddleware");

const feePaymentController = require("../controllers/studentFeePaymentController");


// Use the verifyToken middleware for all routes in this file
router.use(verifyToken);
router.use(checkAdminRole);

// GET /api/fee-payment/init - Endpoint to fetch student details for payment form
router.get("/init", feePaymentController.getPaymentInit);

// POST /api/fee-payment/pay - Endpoint to process a new payment
router.post("/pay", feePaymentController.processPayment);

module.exports = router;