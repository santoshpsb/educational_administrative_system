// controllers/teacherSalaryController.js
const TeacherSalary = require("../models/TeacherSalaryModel");
const Teacher = require("../models/TeacherProfileModel");
const path = require("path");
const fs = require("fs");
const puppeteer = require("puppeteer");

// Helper function to format currency for PDF
const formatCurrencyForPdf = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

// @desc    Add a new salary record for a teacher
// @route   POST /api/salary
exports.addTeacherSalary = async (req, res) => {
  try {
    const { teacherId, salaryMonth, workingDays, fullAbsents, halfAbsents } = req.body;

    // Input validation
    if (!teacherId || !salaryMonth || typeof workingDays !== 'number' || typeof fullAbsents !== 'number' || typeof halfAbsents !== 'number') {
      return res.status(400).json({ error: "Missing required fields or invalid data types." });
    }
    if (workingDays < 0 || fullAbsents < 0 || halfAbsents < 0) {
      return res.status(400).json({ error: "Days cannot be negative." });
    }
    if (fullAbsents + halfAbsents * 0.5 > workingDays) {
      return res.status(400).json({ error: "Total leaves cannot exceed total working days." });
    }

    const teacher = await Teacher.findOne({ teacherId });
    if (!teacher) {
      return res.status(404).json({ error: "Teacher not found." });
    }

    if (!teacher.fixedSalary || teacher.fixedSalary <= 0) {
      return res.status(400).json({ error: "Fixed salary not set or is invalid for this teacher." });
    }

    // Normalize salaryMonth to the 1st day of the month at UTC midnight
    const normalizedMonth = new Date(salaryMonth);
    if (isNaN(normalizedMonth.getTime())) {
      return res.status(400).json({ error: "Invalid salaryMonth date format." });
    }
    normalizedMonth.setUTCDate(1);
    normalizedMonth.setUTCHours(0, 0, 0, 0);
    normalizedMonth.setUTCMilliseconds(0);


    // Check if salary for this month already exists
    const existingSalary = await TeacherSalary.findOne({
      teacherId: teacher.teacherId,
      salaryMonth: normalizedMonth,
    });
    if (existingSalary) {
      return res.status(409).json({ error: "Salary record for this teacher and month already exists." });
    }

    // Calculations
    const perDaySalary = teacher.fixedSalary / workingDays;
    const totalAbsentDays = fullAbsents + halfAbsents * 0.5;
    const salaryPaid = Math.round(teacher.fixedSalary - (totalAbsentDays * perDaySalary));

    const salaryRecord = new TeacherSalary({
      teacherId: teacher.teacherId,
      salaryMonth: normalizedMonth,
      fixedSalary:teacher.fixedSalary,
      workingDays,
      fullAbsents,
      halfAbsents,
      salaryPaid,
    });

    await salaryRecord.save();

    res.status(201).json({
      message: "Salary record added successfully.",
      data: salaryRecord,
    });
  } catch (error) {
    console.error("Error saving salary record:", error);
    // Mongoose validation errors
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: "Internal server error." });
  }
};

// @desc    Return teacherName if teacher exists and salary not added for month
// @route   GET /api/teacherSalary/check/:teacherId?month=YYYY-MM
exports.checkTeacherAndSalary = async (req, res) => {
  try {
    const { teacherId } = req.params;
    const { month } = req.query; // Expecting YYYY-MM format

    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({
        error: "Invalid or missing 'month' query parameter (format: YYYY-MM).",
      });
    }

    const teacher = await Teacher.findOne({ teacherId, active: true });
    if (!teacher) {
      return res.status(404).json({
        exists: false,
        message: "Teacher not found or not active.",
      });
    }

    // Normalize month to the 1st day of the month at UTC midnight
    const normalizedMonth = new Date(`${month}-01`);
    normalizedMonth.setUTCHours(0, 0, 0, 0);
    normalizedMonth.setUTCMilliseconds(0);


    const existingSalary = await TeacherSalary.findOne({
      teacherId,
      salaryMonth: normalizedMonth,
    });

    if (existingSalary) {
      return res.status(409).json({
        exists: true,
        teacherName: teacher.teacherName,
        error: "Salary for this month has already been added.",
      });
    }

    return res.json({
      exists: true,
      teacherName: teacher.teacherName,
      alreadyAdded: false,
    });
  } catch (error) {
    console.error("Error checking teacher or salary record:", error);
    res.status(500).json({ error: "Internal server error." });
  }
};

// @desc    Get paginated teacher salary records for a specific month/year
// @route   GET /api/teacherSalary/view/:year/:month?page=1&limit=25
exports.viewTeacherSalaries = async (req, res) => {
  const { year, month } = req.params;
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 25;

  try {
    // Validate year and month
    if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
      return res.status(400).json({ error: "Invalid year or month provided." });
    }

    // Normalize start date to the 1st of the specified month at UTC midnight
    const startDate = new Date(Date.UTC(year, month - 1, 1));
    // Calculate end date (1st of the next month at UTC midnight)
    const endDate = new Date(Date.UTC(year, month, 1));

    const skip = (page - 1) * limit;

    const total = await TeacherSalary.countDocuments({
      salaryMonth: { $gte: startDate, $lt: endDate },
    });

    const salaryRecords = await TeacherSalary.find({
      salaryMonth: { $gte: startDate, $lt: endDate },
    })
      .sort({ teacherId: 1 })
      .skip(skip)
      .limit(limit);

    // Get unique teacher IDs from the fetched salary records
    const teacherIds = [...new Set(salaryRecords.map((rec) => rec.teacherId))]; // Use Set for uniqueness
    const teacherDocs = await Teacher.find({ teacherId: { $in: teacherIds } });

    const teacherMap = {};
    teacherDocs.forEach((t) => {
      teacherMap[t.teacherId] = {
        teacherName: t.teacherName,
        fixedSalary: t.fixedSalary || 0,
      };
    });

    const response = salaryRecords.map((rec) => {
      const teacher = teacherMap[rec.teacherId] || {};
      // These totalPresentDays and totalAbsentDays come directly from the schema now (pre-save hook)
      return {
        teacherId: rec.teacherId,
        teacherName: teacher.teacherName || "Unknown",
        workingDays: rec.workingDays,
        fullAbsents: rec.fullAbsents,
        halfAbsents: rec.halfAbsents,
        presentDays: rec.totalPresentDays, // Use the stored calculated value
        monthlySalary: rec.fixedSalary,
        salaryToBePaid: rec.salaryPaid,
      };
    });

    res.json({
      data: response,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error("Error fetching salary data:", err);
    res.status(500).json({ error: "Server error fetching salary records." });
  }
};

// @desc    Generate and export PDF report of teacher salaries
// @route   GET /api/teacherSalary/export-pdf/:year/:month
exports.exportSalaryPdf = async (req, res) => {
  const { year, month } = req.params;

  try {
    // Validate year and month
    if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
      return res.status(400).json({ error: "Invalid year or month provided." });
    }

    // Normalize start date to the 1st of the specified month at UTC midnight
    const startDate = new Date(Date.UTC(year, month - 1, 1));
    // Calculate end date (1st of the next month at UTC midnight)
    const endDate = new Date(Date.UTC(year, month, 1));

    const salaries = await TeacherSalary.find({
      salaryMonth: { $gte: startDate, $lt: endDate },
    }).sort({ teacherId: 1 });

    if (salaries.length === 0) {
      return res.status(404).json({ message: "No salary records found for the specified month and year to generate PDF." });
    }

    // Get unique teacher IDs
    const teacherIds = [...new Set(salaries.map((s) => s.teacherId))];
    const teacherDocs = await Teacher.find({ teacherId: { $in: teacherIds } });

    const teacherMap = {};
    teacherDocs.forEach((t) => {
      teacherMap[t.teacherId] = {
        name: t.teacherName,
        fixedSalary: t.fixedSalary || 0,
      };
    });

    const monthName = new Date(year, month - 1).toLocaleString('en-US', { month: 'long' });

    const rows = salaries
      .map((s, index) => {
        const tInfo = teacherMap[s.teacherId] || { name: "Unknown", fixedSalary: 0 };
        return `
          <tr>
            <td>${index + 1}</td>
            <td>${s.teacherId}</td>
            <td>${tInfo.name}</td>
            <td>${formatCurrencyForPdf(s.fixedSalary)}</td>
            <td>${s.workingDays}</td>
            <td>${s.fullAbsents}</td>
            <td>${s.halfAbsents}</td>
            <td>${s.totalPresentDays}</td>
            <td>${formatCurrencyForPdf(s.salaryPaid)}</td>
          </tr>
        `;
      })
      .join("");
    const logoPath = path.join(__dirname, "../assets/we_logo.png");
    // Ensure logo file exists
    if (!fs.existsSync(logoPath)) {
      console.error(`Logo file not found at: ${logoPath}`);
      // Fallback or handle error
      return res.status(500).json({ error: "Logo file not found for PDF generation." });
    }
    const logoBase64 = fs.readFileSync(logoPath).toString("base64");
    const html = `
      <html>
        <head>
          <title>Teacher Salary Report - ${monthName} ${year}</title>
          <style>
            body {
              font-family: 'Times New Roman', Times, serif; /* Professional font */
              font-size: 11px;
              margin: 0;
              padding: 40px 20px;
              color: #333;
            }
            .container {
              max-width: 794px; /* A4 width in px for landscape, adjust for portrait */
              margin: 0 auto;
              padding: 20px;
            }
            .header {
              display: flex;
              justify-content: space-between;
              align-items: flex-start;
              margin-bottom: 20px;
              gap: 15px;
            }
            .logo {
              width: 30%; /* Adjust logo width */
              flex-shrink: 0; /* Prevent shrinking */
            }
            .logo img {
              width: 100%;
              height: auto;
              max-height: 120px; /* Adjust max height */
            }
            .address {
              width: 65%; /* Adjust address width */
              text-align: right;
              font-size: 13px;
              line-height: 1.6;
              color: #555;
            }
            .address .line {
              display: block;
            }
            h1 {
              text-align: center;
              color: #1A237E; /* Darker blue for heading */
              font-size: 22px;
              font-weight: 700;
              margin: 25px 0 20px 0;
              padding-bottom: 10px;
              border-bottom: 2px solid #3F51B5; /* Matching blue border */
              display: inline-block;
              width: 100%;
              box-sizing: border-box; /* Include padding/border in width */
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 20px;
            }
            thead {
              background-color: #E8EAF6; /* Lighter blue for header background */
            }
            th, td {
              border: 1px solid #D1D9FF; /* Light blue border for cells */
              padding: 8px 6px; /* Slightly more padding */
              text-align: center;
              vertical-align: middle;
            }
            th {
              font-weight: bold;
              font-size: 10px; /* Smaller font for headers */
              text-transform: uppercase;
              color: #3F51B5;
            }
            td {
              font-size: 10.5px; /* Slightly larger font for data */
            }
            tr:nth-child(even) {
              background-color: #F8F9FA; /* Zebra striping */
            }
            .signature-space {
              page-break-inside: avoid;
              margin-top: 80px; /* More space for signatures */
              display: flex;
              justify-content: space-around; /* Space out signatures evenly */
              padding: 0 40px;
              font-size: 12px;
              width: 100%;
            }
            .signature-space div {
              text-align: center;
              width: 35%; /* Adjust width for each signature line */
            }
            .signature-space div::before {
              content: '';
              display: block;
              border-top: 1px dashed #666; /* Dashed line for signature */
              margin-bottom: 6px;
              height: 0;
              width: 100%;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">
                <img src="data:image/png;base64,${logoBase64}" alt="Logo" />
              </div>
              <div class="address">
                <span class="line"><strong>We Wonders Educational Society</strong></span>
                <span class="line">Plot 227, Rd Number 1, Shivaganga Hills</span>
                <span class="line">Hanuman Nagar, Meerpet</span>
                <span class="line">Hyderabad, Telangana – 500097</span>
                <span class="line">Phone: +91-9876543210</span>
              </div>
            </div>
            <h1>Teacher Salary Report - ${monthName} ${year}</h1>
            <table>
              <thead>
                <tr>
                  <th>S.No</th>
                  <th>Teacher ID</th>
                  <th>Teacher Name</th>
                  <th>Fixed Salary</th>
                  <th>Working Days</th>
                  <th>Full Leaves</th>
                  <th>Half Leaves</th>
                  <th>Present Days</th>
                  <th>Salary Paid</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
            <div class="signature-space">
              <div>Verified By</div>
              <div>Principal</div>
            </div>
          </div>
        </body>
      </html>
    `;

    const browser = await puppeteer.launch({
      headless: "new", // Use 'new' for Headless Chrome, 'true' or 'false' for older versions
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" });

    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "20px", bottom: "20px", left: "20px", right: "20px" },
    });

    await browser.close();

    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Teacher_Salary_Report_${monthName}_${year}.pdf"`,
    });

    res.send(pdfBuffer);
  } catch (err) {
    console.error("PDF generation error:", err);
    res.status(500).json({ error: "Failed to generate PDF." });
  }
};