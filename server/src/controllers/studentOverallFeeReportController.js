const Student = require("../models/StudentProfileModel");
const StudentFeeSummary = require("../models/StudentFeeSummaryModel");
const FeeCategoryConfig = require("../models/FeeCategoryModel");
const puppeteer = require("puppeteer");
const fs = require("fs");
const path = require("path");

const LIMIT = 25;

/**
 * @desc Get all unique academic years from fee configurations
 * @route GET /api/fee/report/years
 * @access Private
 */
exports.getAcademicYears = async (req, res) => {
    try {
        const configs = await FeeCategoryConfig.find().select("academicYear -_id");
        const years = configs.map((c) => c.academicYear);
        res.json({ years });
    } catch (err) {
        console.error("Error fetching years:", err);
        res.status(500).json({ message: "Server error while fetching academic years." });
    }
};

/**
 * @desc Get paginated student fee report for a given year with search
 * @route GET /api/fee/report
 * @access Private
 */
exports.getFeeReport = async (req, res) => {
    const { year, search = "", type = "id", page = 1 } = req.query;

    if (!year) {
        return res.status(400).json({ message: "Academic year is required." });
    }

    try {
        const config = await FeeCategoryConfig.findOne({ academicYear: year });
        if (!config || !config.activeCategories) {
            return res.status(404).json({ message: "Fee configuration not found for the selected year." });
        }
        const activeCategories = config.activeCategories;

        // --- Database Query ---
        const safeSearch = search.replace(/[^a-zA-Z0-9\s]/g, "").trim();
        const searchRegex = new RegExp(safeSearch, "i");

        const matchQuery = {
            active: true,
            ...(safeSearch && (type === "name"
                ? { studentName: { $regex: searchRegex } }
                : { studentId: { $regex: searchRegex } }
            )),
        };

        const skip = (parseInt(page) - 1) * LIMIT;
        const totalDocs = await Student.countDocuments(matchQuery);
        const totalPages = Math.ceil(totalDocs / LIMIT);

        const students = await Student.find(matchQuery)
            .sort({ studentName: 1 })
            .skip(skip)
            .limit(LIMIT)
            .lean();
        
        const studentIds = students.map((s) => s._id);
        const summaries = await StudentFeeSummary.find({
            studentId: { $in: studentIds },
            academicYear: year,
        }).lean();

        const summaryMap = new Map(summaries.map(s => [s.studentId.toString(), s]));

        // --- Data Processing ---
        const result = students.map((s) => {
            const summary = summaryMap.get(s._id.toString());

            if (!summary) {
                return { studentId: s.studentId, studentName: s.studentName, actual: {}, paid: {}, discount: null, totalDue: 0 };
            }

            const actual = summary.actual || {};
            const paid = summary.paid || {};
            const discount = summary.discount;

            let totalDue = 0;
            activeCategories.forEach((cat) => {
                const act = actual[cat] ?? 0;
                const pay = paid[cat] ?? 0;
                const disc = cat === "tuition" ? (discount ?? 0) : 0;
                totalDue += Math.max(act - pay - disc, 0);
            });

            return { studentId: s.studentId, studentName: s.studentName, actual, paid, discount, totalDue };
        });

        // Sort by total due amount descending
        result.sort((a, b) => b.totalDue - a.totalDue);

        res.json({
            activeCategories,
            students: result,
            currentPage: parseInt(page),
            totalPages,
        });

    } catch (err) {
        console.error("Error in /api/fee/report:", err);
        res.status(500).json({ message: "Server error while fetching fee report." });
    }
};

/**
 * @desc Generate and download a PDF fee report
 * @route POST /api/fee/report/pdf
 * @access Private
 */
exports.downloadFeeReportPdf = async (req, res) => {
    const { year, search = "", type = "id" } = req.body;

    if (!year) return res.status(400).json({ message: "Academic year is required" });

    try {
        // --- Data Fetching (similar to getFeeReport but without pagination) ---
        const config = await FeeCategoryConfig.findOne({ academicYear: year });
        if (!config || !config.activeCategories) {
            return res.status(404).json({ message: "Fee config not found" });
        }
        const categories = config.activeCategories;

        const safeSearch = search.replace(/[^a-zA-Z0-9\s]/g, "").trim();
        const searchRegex = new RegExp(safeSearch, "i");

        const students = await Student.find({
            active: true,
            ...(safeSearch && (type === "name"
                ? { studentName: { $regex: searchRegex } }
                : { studentId: { $regex: searchRegex } }
            )),
        }).sort({ studentName: 1 }).lean();
        
        const studentIds = students.map((s) => s._id);
        const summaries = await StudentFeeSummary.find({
            studentId: { $in: studentIds },
            academicYear: year,
        }).lean();
        const summaryMap = new Map(summaries.map(s => [s.studentId.toString(), s]));

        // --- Data Processing for PDF ---
        const studentData = students.map((s) => {
            const summary = summaryMap.get(s._id.toString());
            let totalDue = 0;
            const dues = categories.map((cat) => {
                if (!summary) return null;
                const a = summary.actual?.[cat] ?? 0;
                const p = summary.paid?.[cat] ?? 0;
                const d = cat === "tuition" ? (summary.discount ?? 0) : 0;
                const due = Math.max(a - p - d, 0);
                totalDue += due;
                return due;
            });
            return { studentId: s.studentId, studentName: s.studentName, dues, totalDue };
        });

        studentData.sort((a, b) => b.totalDue - a.totalDue);

        // --- PDF Generation using Puppeteer ---
        const rows = studentData.map((s, idx) => `
            <tr>
                <td>${idx + 1}</td>
                <td>${s.studentId}</td>
                <td>${s.studentName}</td>
                ${s.dues.map(d => `<td>${d != null ? `₹${d}` : '--'}</td>`).join('')}
                <td><strong>${s.totalDue != null ? `₹${s.totalDue}` : '--'}</strong></td>
            </tr>
        `).join('');

        const tableHeaders = categories.map(cat => `<th>${cat} Due</th>`).join('');
        const logoPath = path.join(__dirname, "../assets/we_logo.png"); // Adjusted path
        const logoBase64 = fs.readFileSync(logoPath).toString("base64");

        const html = `
            <html>
                <head>
<style>
  body {
    font-family: Arial, sans-serif;
    font-size: 10px;
    margin: 0;
    padding: 30px 20px;
  }
  .container {
    max-width: 794px;
    margin: 0 auto;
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
  }
  .address {
    width: 65%;
    text-align: right;
    font-size: 12px;
    line-height: 1.5;
    word-break: break-word;
  }
  h1 {
    text-align: center;
    color: #1E3A8A;
    font-size: 16px;
    margin: 20px 0;
    border-bottom: 1px solid #ccc;
    padding-bottom: 6px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 10px;
    table-layout: fixed;
  }
  th, td {
    border: 1px solid #ddd;
    padding: 5px 4px;
    text-align: center;
    word-wrap: break-word;
    font-size: 9.5px;
  }
  th {
    background-color: #f0f0f0;
    font-weight: bold;
  }
  .signature-space {
    margin-top: 60px;
    display: flex;
    justify-content: space-between;
    padding: 0 40px;
    font-size: 11px;
  }
  .signature-space div {
    text-align: center;
    width: 40%;
  }
  .signature-space div::before {
    content: '';
    display: block;
    border-top: 1px solid #000;
    margin-bottom: 4px;
    height: 0;
    width: 100%;
  }
</style>                </head>
                <body>
                    <div class="container">
                        <div class="header">
                             <div class="logo"><img src="data:image/png;base64,${logoBase64}" /></div>
                             <div class="address">
                                 <strong>We Wonders Educational Society</strong><br/>
                                 Plot 227, Rd Number 1, Shivaganga Hills<br/>
                                 Hanuman Nagar, Meerpet, Hyderabad, Telangana – 500097<br/>
                                 Phone: +91-9876543210
                             </div>
                        </div>
                        <h1>Fee Due Report - ${year}</h1>
                        <table>
                            <thead>
                                <tr>
                                    <th>S.No</th>
                                    <th>Student ID</th>
                                    <th>Student Name</th>
                                    ${tableHeaders}
                                    <th>Total Due</th>
                                </tr>
                            </thead>
                            <tbody>${rows}</tbody>
                        </table>
                        <div class="signature-space">
                            <div>Accountant</div>
                            <div>Principal</div>
                        </div>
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
            "Content-Disposition": `attachment; filename="Fee_Due_Report_${year}.pdf"`,
        });
        res.send(pdfBuffer);
    } catch (err) {
        console.error("PDF generation error:", err);
        res.status(500).json({ message: "Failed to generate PDF" });
    }
};