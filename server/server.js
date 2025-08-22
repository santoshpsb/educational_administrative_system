require('dotenv').config();

// 2. Import necessary modules
const express = require('express');
const mongoose = require('mongoose'); // Mongoose is still needed for types/schemas even if connectDB handles connection
const cookieParser = require('cookie-parser');
const cors = require('cors'); // For handling Cross-Origin Resource Sharing

// Import your authentication routes
const authRoutes = require('./src/routes/authRoutes');
const teacherProfileRoutes=require('./src/routes/teacherProfileRoutes');
const studentProfileRoutes=require('./src/routes/studentProfileRoutes');
const teacherSalaryRoutes=require('./src/routes/teacherSalaryRoutes');
const expenseRoutes=require('./src/routes/expenseRoutes');
const feeCatConfigRoutes=require('./src/routes/feeCategoryConfigRoutes');
const studentFeeConfigRoutes=require('./src/routes/studentFeeConfigurationRoutes');
const studentFeePayRoutes=require('./src/routes/studentFeePaymentRoutes');
const studentTutionFeeReportRoutes=require('./src/routes/studentTutionFeeReportRoutes');
const studentOverallFeeReportRoutes=require('./src/routes/studentOverallFeeReportRoutes');
const studentFeeDetailsRoutes=require('./src/routes/studentFeeDetailsRoutes');
const dashboardRoutes=require('./src/routes/dashboardRoutes');

// Import your MongoDB connection logic (assuming it's in src/config/db.js as per your previous server.js)
const connectDB = require('./src/config/mongoConnect'); // Corrected path based on your project structure

// 3. Initialize Express app
const app = express();

// 4. Define your server port
const PORT = process.env.PORT || 5000; // Use port from .env or default to 5000

// 5. Connect to MongoDB using the separate connectDB function
connectDB(); // Call the connectDB function to establish database connection

// 6. Middleware Setup

// Enable CORS for your frontend application
// Replace 'http://localhost:3000' with your actual frontend URL in production
app.use(cors({
  origin: 'http://localhost:3000', // Allow requests from your Vite frontend
  credentials: true, // Allow cookies to be sent and received
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'], // Allowed HTTP methods
  allowedHeaders: ['Content-Type', 'Authorization'], // Allowed headers
}));

// Body parser for JSON data
app.use(express.json());

// Cookie parser for handling cookies (needed for JWTs in HTTP-only cookies)
app.use(cookieParser());

// 7. Route Setup

// Mount your authentication routes
// All routes defined in authRoutes.js will be prefixed with /api/auth
app.use('/api/auth', authRoutes);
app.use('/api/teachers-profile', teacherProfileRoutes);
app.use('/api/students-profile',studentProfileRoutes);
app.use('/api/teacherSalary',teacherSalaryRoutes);
app.use('/api/expenses',expenseRoutes);
app.use('/api/fee-categories',feeCatConfigRoutes);
app.use('/api/student-fee-config',studentFeeConfigRoutes);
app.use('/api/fee-payment',studentFeePayRoutes);
app.use('/api/report/tution',studentTutionFeeReportRoutes);
app.use('/api/fee/report',studentOverallFeeReportRoutes);
app.use('/api/student/fee/desc',studentFeeDetailsRoutes);
app.use('/api/dashboard',dashboardRoutes);


// Basic test route
app.get('/', (req, res) => {
  res.send('Preschool Admin Portal Backend API is running!');
});

// 8. Error Handling Middleware (Optional, but good practice)
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.statusCode || 500).json({
    message: err.message || 'An unexpected error occurred on the server.',
    error: process.env.NODE_ENV === 'production' ? {} : err
  });
});

// 9. Start the server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Backend API URL: http://localhost:${PORT}`);
});
