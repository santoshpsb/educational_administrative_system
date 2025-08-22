const Student = require("../models/StudentProfileModel");
const StudentFeeSummary = require("../models/StudentFeeSummaryModel");
const FeeCategoryConfig = require("../models/FeeCategoryModel");

const puppeteer = require("puppeteer");
const fs = require("fs");
const path = require("path");

// Helper function for consistent error responses
const sendErrorResponse = (res, statusCode, message) => {
    console.error(`Error ${statusCode}: ${message}`);
    res.status(statusCode).json({ error: message });
};

// GET Controller for fetching available academic years
exports.getAcademicYears = async (req, res) => {
    try {
        const years = await FeeCategoryConfig.find().distinct("academicYear");
        res.json({ years });
    } catch (err) {
        console.error("Error fetching years:", err);
        sendErrorResponse(res, 500, "Server error");
    }
};

// POST Controller for fetching paginated tuition report data
exports.getPaginatedReport = async (req, res) => {
    const {
        academicYear,
        terms,
        searchQuery,
        searchType,
        page = 1,
        limit = 15,
    } = req.body;
    
    if (!academicYear || !terms || terms.length !== 3) {
        return sendErrorResponse(res, 400, "Missing academic year or terms");
    }

    const skip = (page - 1) * limit;
    const currentMonth = new Date().getMonth();

    const matchQuery = { active: true };
    if (searchQuery && searchType === "id") {
        matchQuery.studentId = { $regex: searchQuery, $options: "i" };
    } else if (searchQuery && searchType === "name") {
        matchQuery.studentName = { $regex: searchQuery, $options: "i" };
    }

    try {
        const pipeline = [
            { $match: matchQuery },
            {
                $lookup: {
                    from: "studentfeesummaries",
                    let: { studentId: "$_id" },
                    pipeline: [
                        {
                            $match: {
                                $expr: { $eq: ["$studentId", "$$studentId"] },
                                academicYear,
                            },
                        },
                        {
                            $project: {
                                "actual.tuition": 1,
                                "paid.tuition": 1,
                                discount: 1,
                            },
                        },
                    ],
                    as: "feeSummary",
                },
            },
            { $unwind: { path: "$feeSummary", preserveNullAndEmptyArrays: true } },
            {
                $addFields: {
                    tuitionActual: "$feeSummary.actual.tuition",
                    tuitionPaid: "$feeSummary.paid.tuition",
                    discount: "$feeSummary.discount",
                    netDue: {
                        $max: [
                            {
                                $subtract: [
                                    "$feeSummary.actual.tuition",
                                    {
                                        $add: ["$feeSummary.paid.tuition", "$feeSummary.discount"],
                                    },
                                ],
                            },
                            0,
                        ],
                    },
                },
            },
            { $sort: { netDue: -1 } },
            { $skip: skip },
            { $limit: limit },
        ];

        const aggregateResults = await Student.aggregate(pipeline);
        const totalCount = await Student.countDocuments(matchQuery);

        const termPercents = [0.5, 0.3, 0.2];
        const results = [];

        for (const student of aggregateResults) {
            const tuitionActual = student.tuitionActual;
            const tuitionPaid = student.tuitionPaid;
            const discount = student.discount;

            if (tuitionActual === undefined) {
                results.push({
                    studentId: student.studentId,
                    studentName: student.studentName,
                    tuitionFee: null,
                    discount: null,
                    totalPaid: null,
                    totalDue: null,
                    finalBalance: null,
                    terms: [null, null, null],
                });
                continue;
            }

            const netTuition = tuitionActual - discount;
            let paidSoFar = tuitionPaid;
            let carryForward = 0;

            const termsData = [];

            for (let i = 0; i < 3; i++) {
                const month = terms[i];
                if (month > currentMonth) {
                    termsData.push({ due: null, paid: null, carry: null });
                    continue;
                }

                let termDue = Math.round(netTuition * termPercents[i]) + carryForward;
                const termPaid = Math.min(paidSoFar, termDue);
                const carry = termDue - termPaid;

                termsData.push({
                    due: termDue,
                    paid: termPaid,
                    carry: i < 2 ? carry : undefined,
                });

                paidSoFar -= termPaid;
                carryForward = carry;
            }

            results.push({
                studentId: student.studentId,
                studentName: student.studentName,
                tuitionFee: tuitionActual,
                discount,
                totalPaid: tuitionPaid,
                totalDue: tuitionActual - discount - tuitionPaid,
                finalBalance: carryForward,
                terms: termsData,
            });
        }

        const totalPages = Math.ceil(totalCount / limit);
        res.json({
            students: results,
            totalPages,
            currentPage: page,
        });
    } catch (err) {
        console.error("Error in paginated tuition report:", err);
        sendErrorResponse(res, 500, "Server error");
    }
};

// POST Controller for generating and downloading the PDF report
exports.generatePdf = async (req, res) => {
    const {
        academicYear,
        terms = [],
        searchQuery = "",
        searchType = "id",
    } = req.body;

    if (!academicYear || terms.length !== 3) {
        return sendErrorResponse(res, 400, "Missing academic year or terms");
    }

    const currentMonth = new Date().getMonth();

    const matchQuery = { active: true };
    if (searchQuery && searchType === "id") {
        matchQuery.studentId = { $regex: searchQuery, $options: "i" };
    } else if (searchQuery && searchType === "name") {
        matchQuery.studentName = { $regex: searchQuery, $options: "i" };
    }

    try {
        // AGGREGATION
        const pipeline = [
            { $match: matchQuery },
            {
                $lookup: {
                    from: "studentfeesummaries",
                    let: { studentId: "$_id" },
                    pipeline: [
                        {
                            $match: {
                                $expr: { $eq: ["$studentId", "$$studentId"] },
                                academicYear,
                            },
                        },
                        {
                            $project: {
                                "actual.tuition": 1,
                                "paid.tuition": 1,
                                discount: 1,
                            },
                        },
                    ],
                    as: "feeSummary",
                },
            },
            { $unwind: { path: "$feeSummary", preserveNullAndEmptyArrays: true } },
            {
                $addFields: {
                    tuitionActual: "$feeSummary.actual.tuition",
                    tuitionPaid: "$feeSummary.paid.tuition",
                    discount: "$feeSummary.discount",
                    netDue: {
                        $max: [
                            {
                                $subtract: [
                                    "$feeSummary.actual.tuition",
                                    {
                                        $add: ["$feeSummary.paid.tuition", "$feeSummary.discount"],
                                    },
                                ],
                            },
                            0,
                        ],
                    },
                },
            },
            { $sort: { netDue: -1 } },
        ];

        const students = await Student.aggregate(pipeline);

        // FORMAT DATA
        const termPercents = [0.5, 0.3, 0.2];
        const results = [];

        for (const student of students) {
            const tuitionActual = student.tuitionActual;
            const tuitionPaid = student.tuitionPaid;
            const discount = student.discount;

            if (tuitionActual === undefined) {
                results.push({
                    studentId: student.studentId,
                    studentName: student.studentName,
                    tuitionFee: null,
                    discount: null,
                    totalPaid: null,
                    totalDue: null,
                    finalBalance: null,
                    terms: [null, null, null],
                });
                continue;
            }

            const netTuition = tuitionActual - discount;
            let paidSoFar = tuitionPaid;
            let carryForward = 0;

            const termsData = [];

            for (let i = 0; i < 3; i++) {
                const month = terms[i];
                if (month > currentMonth) {
                    termsData.push({ due: null, paid: null, carry: null });
                    continue;
                }

                let termDue = Math.round(netTuition * termPercents[i]) + carryForward;
                const termPaid = Math.min(paidSoFar, termDue);
                const carry = termDue - termPaid;

                termsData.push({
                    due: termDue,
                    paid: termPaid,
                    carry: i < 2 ? carry : undefined,
                });

                paidSoFar -= termPaid;
                carryForward = carry;
            }

            results.push({
                studentId: student.studentId,
                studentName: student.studentName,
                tuitionFee: tuitionActual,
                discount,
                totalPaid: tuitionPaid,
                totalDue: tuitionActual - discount - tuitionPaid,
                finalBalance: carryForward,
                terms: termsData,
            });
        }

        // GENERATE HTML TABLE
        const safe = (v) => {
            if (v === null || v === undefined) return "--";
            if (typeof v === "number" && v === 0) return "₹0";
            return `₹${v}`;
        };

        const rows = results
            .map((s, index) => {
                const t = s.terms || [];
                return `
                <tr>
                    <td>${index + 1}</td>
                    <td>${s.studentId}</td>
                    <td>${s.studentName}</td>
                    <td>${safe(s.tuitionFee)}</td>
                    <td>${safe(t[0]?.due)}</td>
                    <td>${safe(t[0]?.paid)}</td>
                    <td>${safe(t[0]?.carry)}</td>
                    <td>${safe(t[1]?.due)}</td>
                    <td>${safe(t[1]?.paid)}</td>
                    <td>${safe(t[1]?.carry)}</td>
                    <td>${safe(t[2]?.due)}</td>
                    <td>${safe(t[2]?.paid)}</td>
                    <td>${safe(s.finalBalance)}</td>
                    <td>${safe(s.totalDue)}</td>
                </tr>
            `;
            })
            .join("");

        const logoPath = path.join(__dirname, "../assets/we_logo.png");
        const logoBase64 = fs.readFileSync(logoPath).toString("base64");

        const html = `
        <html>
        <head>
            <style>
                body {
                    font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
                    font-size: 12px;
                    padding: 40px 20px;
                    background-color: #fff;
                    color: #333;
                }

                .container {
                    max-width: 794px;
                    margin: 0 auto;
                    box-shadow: 0 0 8px rgba(0, 0, 0, 0.08);
                    padding: 24px;
                    background-color: #fff;
                    border-radius: 8px;
                }

                .header {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    gap: 10px;
                    margin-bottom: 25px;
                }

                .logo {
                    width: 35%;
                }

                .logo img {
                    width: 100%;
                    max-height: 120px;
                    object-fit: contain;
                }

                .address {
                    width: 60%;
                    text-align: right;
                    font-size: 13.5px;
                    line-height: 1.6;
                    color: #1f2937;
                }

                .address .line {
                    display: block;
                }

                h1 {
                    text-align: center;
                    color: #1e40af;
                    font-size: 20px;
                    font-weight: 600;
                    margin: 24px 0 14px 0;
                    padding-bottom: 10px;
                    border-bottom: 2px solid #3b82f6;
                    letter-spacing: 0.5px;
                }

                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 12px;
                    font-size: 11.5px;
                    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
                    border-radius: 6px;
                    overflow: hidden;
                }

                thead {
                    background-color: #e0e7ff;
                    color: #111827;
                    font-weight: 600;
                }

                th, td {
                    border: 1px solid #d1d5db;
                    padding: 8px 6px;
                    text-align: center;
                }

                tbody tr:nth-child(even) {
                    background-color: #f9fafb;
                }

                tbody tr:hover {
                    background-color: #f3f4f6;
                }

                .signature-space {
                    margin-top: 60px;
                    display: flex;
                    justify-content: space-between;
                    padding: 0 60px;
                    font-size: 13px;
                }

                .signature-space div {
                    text-align: center;
                    width: 40%;
                    color: #374151;
                }

                .signature-space div::before {
                    content: '';
                    display: block;
                    border-top: 1px solid #4b5563;
                    margin-bottom: 4px;
                    width: 100%;
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <div class="logo">
                        <img src="data:image/png;base64,${logoBase64}" />
                    </div>
                    <div class="address">
                        <span class="line"><strong>We Wonders Educational Society</strong></span>
                        <span class="line">Plot 227, Rd Number 1, Shivaganga Hills</span>
                        <span class="line">Hanuman Nagar, Meerpet</span>
                        <span class="line">Hyderabad, Telangana – 500097</span>
                        <span class="line">Phone: +91-9876543210</span>
                    </div>
                </div>
                <h1>Tuition Fee Installment Report (${academicYear})</h1>
                <table>
                    <thead>
                        <tr>
                            <th>S.No</th>
                            <th>Student ID</th>
                            <th>Name</th>
                            <th>Tuition Fee</th>
                            <th>1st Due</th>
                            <th>1st Paid</th>
                            <th>Carry → 2nd</th>
                            <th>2nd Due</th>
                            <th>2nd Paid</th>
                            <th>Carry → 3rd</th>
                            <th>3rd Due</th>
                            <th>3rd Paid</th>
                            <th>Final Due</th>
                            <th>Total Due</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows}
                    </tbody>
                </table>
                <div class="signature-space">
                    <div>Verified By</div>
                    <div>Principal</div>
                </div>
            </div>
        </body>
        </html>`;

        const browser = await puppeteer.launch({
            headless: "new",
            args: ["--no-sandbox", "--disable-setuid-sandbox"],
        });
        const pageInstance = await browser.newPage();
        await pageInstance.setContent(html, { waitUntil: "networkidle0" });

        const pdfBuffer = await pageInstance.pdf({
            format: "A4",
            printBackground: true,
            margin: { top: "20px", bottom: "20px", left: "20px", right: "20px" },
        });

        await browser.close();

        res.set({
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="Tuition_Report_${academicYear}.pdf"`,
        });

        res.send(pdfBuffer);
    } catch (err) {
        console.error("PDF generation error:", err);
        sendErrorResponse(res, 500, "Failed to generate PDF");
    }
};
