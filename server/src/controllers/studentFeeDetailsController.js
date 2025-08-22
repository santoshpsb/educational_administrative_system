const Student = require("../models/StudentProfileModel");
const StudentFeeSummary = require("../models/StudentFeeSummaryModel");
const FeeCategoryConfig = require("../models/FeeCategoryModel");
const FeeReceipt = require("../models/StudentFeeReceiptModel");
const FeeReceiptIndex = require("../models/FeeReceiptIndexModel");
const Class = require("../models/SchoolClassModel");
const puppeteer = require("puppeteer");
const path = require("path");
const fs = require("fs");

/**
 * @desc    Get fee summary, config, and receipts for a student in a specific academic year
 * @route   GET /api/student-fee-details/:studentId
 * @access  Private (Admin, SuperAdmin, Teacher)
 */
exports.getStudentFeeDetails = async (req, res) => {
    const { studentId } = req.params;
    const { year } = req.query;

    if (!year) {
        return res.status(400).json({ message: "Academic year is required" });
    }

    try {
        const student = await Student.findOne({ studentId }).lean();
        if (!student || !student.active) {
            return res.status(404).json({ message: "Student not found or is inactive." });
        }

        const summary = await StudentFeeSummary.findOne({ studentId: student._id, academicYear: year }).lean();
        const config = await FeeCategoryConfig.findOne({ academicYear: year }).lean();

        if (!config || !Array.isArray(config.activeCategories)) {
            return res.status(404).json({ message: "Fee configuration not found for the specified year." });
        }

        const computedDue = {};
        let totalDue = 0;
        if (summary) {
            for (const cat of config.activeCategories) {
                const actual = summary.actual?.[cat];
                const paid = summary.paid?.[cat] ?? 0;
                const discount = (cat === "tuition" ? summary.discount : 0) ?? 0;
                
                if (actual != null) {
                    const due = Math.max(actual - paid - discount, 0);
                    computedDue[cat] = due;
                    totalDue += due;
                } else {
                    computedDue[cat] = null;
                }
            }
        }

        let receipts = [];
        const linker = await FeeReceiptIndex.findOne({ studentId: student._id, academicYear: year }).lean();
        if (linker && linker.receipts.length > 0) {
            receipts = await FeeReceipt.find({ _id: { $in: linker.receipts } }).sort({ date: -1 }).lean();
        }

        res.json({
            student: {
                studentId: student.studentId,
                studentName: student.studentName,
                fatherName: student.father?.fullName || "--",
                fatherPhone: student.father?.phone || "--",
            },
            feeSummary: summary ? { ...summary, computedDue, totalDue } : null,
            activeCategories: config.activeCategories,
            receipts,
        });

    } catch (err) {
        console.error("Error fetching fee details:", err);
        res.status(500).json({ message: "Internal server error." });
    }
};

/**
 * @desc    Generate and download a PDF for a specific fee receipt
 * @route   GET /api/student-fee-details/pdf/:receiptId
 * @access  Private (Admin, SuperAdmin, Teacher)
 */
exports.downloadReceiptPdf = async (req, res) => {
    const { receiptId } = req.params;
    try {
        const receipt = await FeeReceipt.findById(receiptId).lean();
        if (!receipt) return res.status(404).json({ error: "Receipt not found" });

        const student = await Student.findById(receipt.studentId).lean();
        if (!student) return res.status(404).json({ error: "Student associated with receipt not found" });
        
        const classDoc = await Class.findById(student.classRef).lean();
        const classInfo = classDoc ? `${classDoc.class_name} - ${classDoc.section}` : "--";

        const logoPath = path.join(__dirname, "../assets/we_logo.png");
        const logoBase64 = fs.readFileSync(logoPath).toString("base64");
        
        const paymentsTableRows = receipt.payments.map(p => `
            <tr>
                <td>${p.category}</td>
                <td style="text-align:right">₹${p.amtPaid.toLocaleString("en-IN")}</td>
            </tr>
        `).join("");
        
        const totalAmount = receipt.payments.reduce((sum, p) => sum + p.amtPaid, 0);

        const html = `<html>
    <head>
      <style>
        body {
          font-family: Arial, sans-serif;
          font-size: 13px;
          padding: 40px;
          color: #000;
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 20px;
        }
        .logo {
          width: 30%;
        }
        .logo img {
          width: 100%;
          max-height: 100px;
          object-fit: contain;
        }
        .address {
          width: 65%;
          text-align: right;
          line-height: 1.5;
          font-size: 13px;
        }
        h2 {
          text-align: center;
          margin: 20px 0;
          font-size: 18px;
        }
        .row-flex {
          display: flex;
          justify-content: space-between;
          margin-bottom: 10px;
        }
        .details {
          margin-top: 20px;
        }
        .details p {
          margin: 12px 0;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 20px;
        }
        th, td {
          border: 1px solid #ccc;
          padding: 8px;
        }
        th {
          background-color: #f0f0f0;
          text-align: left;
        }
        .total-row td {
          font-weight: bold;
        }
        .signatures {
          margin-top: 60px;
          display: flex;
          justify-content: flex-end;
        }
        .signatures .principal {
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 40%;
          font-size: 13px;
        }
        .signatures .principal .line {
          width: 100%;
          border-top: 1px solid #000;
          margin: 20px 0 6px 0;
        }
        .note {
          margin-top: 30px;
          font-size: 12px;
          text-align: center;
          color: #444;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="logo">
          <img src="data:image/png;base64,${logoBase64}" />
        </div>
        <div class="address">
          <strong>We Wonders Educational Society</strong><br />
          Plot 227, Rd Number 1, Shivaganga Hills<br />
          Hanuman Nagar, Meerpet<br />
          Hyderabad, Telangana – 500097<br />
          Phone: +91-9876543210
        </div>
      </div>

      <h2>Receipt</h2>

      <div class="row-flex">
        <div><strong>Receipt No:</strong> ${receipt.receiptNumber}</div>
        <div><strong>Date:</strong> ${new Date(receipt.date).toLocaleDateString()}</div>
      </div>

      <div class="details">
        <p><strong>Student Name:</strong> ${student.studentName}</p>
        <p><strong>Student ID:</strong> ${student.studentId}</p>
        <p><strong>Class:</strong> ${classInfo}</p>
        <p><strong>Payment Mode:</strong> ${receipt.paymentMode}</p>
      </div>

      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th>Amount (INR)</th>
          </tr>
        </thead>
        <tbody>
          ${paymentsTableRows}
          <tr class="total-row">
            <td>Total</td>
            <td style="text-align:right">₹${totalAmount.toLocaleString("en-IN")}</td>
          </tr>
        </tbody>
      </table>

      <div class="signatures">
        <div class="principal">
          <div class="line"></div>
          <div>Principal</div>
        </div>
      </div>

      <div class="note">
        Thank you for your payment. Contact office for any queries.
      </div>
    </body>
    </html>`; 

        const browser = await puppeteer.launch({ headless: "new", args: ["--no-sandbox"] });
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: "networkidle0" });
        const pdfBuffer = await page.pdf({ format: "A4", printBackground: true });
        await browser.close();

        res.set({
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename=Receipt_${receipt.receiptNumber}.pdf`,
        });
        res.send(pdfBuffer);

    } catch (err) {
        console.error("Receipt PDF generation failed:", err);
        res.status(500).json({ error: "Internal Server Error during PDF generation" });
    }
};