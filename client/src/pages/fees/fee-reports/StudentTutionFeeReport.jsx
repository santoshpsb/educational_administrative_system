import { useState, useEffect, useCallback } from "react";
import SearchBar from "../../../components/searchbar/ReportSearchBar";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { tuitionFeeReportApi } from "../../../services/apiService";
import "./student-tution-fee-report.css";

const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];

const LIMIT = 15;

const TuitionFeeInstallmentReport = () => {
    const [academicYears, setAcademicYears] = useState([]);
    const [selectedAcademicYear, setSelectedAcademicYear] = useState("");
    const [selectedTerm1Month, setSelectedTerm1Month] = useState(5); // June (month index 5, as in original code)
    const [selectedTerm2Month, setSelectedTerm2Month] = useState(8); // September (month index 8)
    const [selectedTerm3Month, setSelectedTerm3Month] = useState(11); // December (month index 11)

    // States to store the month/year of the CURRENTLY DISPLAYED report
    const [displayedAcademicYear, setDisplayedAcademicYear] = useState("");
    const [displayedTerm1Month, setDisplayedTerm1Month] = useState(5);
    const [displayedTerm2Month, setDisplayedTerm2Month] = useState(8);
    const [displayedTerm3Month, setDisplayedTerm3Month] = useState(11);

    const [students, setStudents] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchType, setSearchType] = useState("id");

    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [reportAttempted, setReportAttempted] = useState(false);
    const [loading, setLoading] = useState(false);

    const allSelected = selectedAcademicYear !== "";

    // Fetches the list of academic years on component mount
    useEffect(() => {
        const fetchYears = async () => {
            try {
                const data = await tuitionFeeReportApi.getAcademicYears();
                setAcademicYears(data.years || []);
                if (data.years && data.years.length > 0) {
                    setSelectedAcademicYear(data.years[0]);
                }
            } catch (err) {
                console.error("Failed to fetch academic years", err);
                toast.error("Failed to fetch academic years.");
            }
        };
        fetchYears();
    }, []);

    const fetchStudents = useCallback(async (
        academicYearToFetch,
        termsToFetch,
        searchQueryToFetch,
        searchTypeToFetch,
        pageNum
    ) => {
        toast.dismiss();
        setStudents([]);
        setLoading(true);

        if (!academicYearToFetch) {
            toast.error("Please select an academic year.");
            setLoading(false);
            return;
        }

        try {
            const payload = {
                academicYear: academicYearToFetch,
                terms: termsToFetch,
                searchQuery: searchQueryToFetch,
                searchType: searchTypeToFetch,
                page: pageNum,
                limit: LIMIT,
            };
            const data = await tuitionFeeReportApi.fetchReportData(payload);

            setStudents(data.students || []);
            setTotalPages(data.totalPages || 1);
            setPage(data.currentPage || 1);

            // Update displayed values only upon successful data fetch
            setDisplayedAcademicYear(academicYearToFetch);
            setDisplayedTerm1Month(termsToFetch[0]);
            setDisplayedTerm2Month(termsToFetch[1]);
            setDisplayedTerm3Month(termsToFetch[2]);
            setReportAttempted(true);

            if (data.students && data.students.length === 0) {
                toast.info("No tuition records found for the selected criteria.");
            }
        } catch (err) {
            console.error("Failed to fetch tuition report", err);
            toast.error(err.message || "Error fetching tuition report.");
            setStudents([]);
            setPage(1);
            setTotalPages(1);
            setReportAttempted(true);
        } finally {
            setLoading(false);
        }
    }, []); // No dependencies that change, so this function is stable

    // This effect handles fetching students when pagination (page) or search type changes
    useEffect(() => {
        if (!reportAttempted || !displayedAcademicYear) {
            return;
        }

        const delayDebounce = setTimeout(() => {
            fetchStudents(
                displayedAcademicYear,
                [displayedTerm1Month, displayedTerm2Month, displayedTerm3Month],
                searchQuery.trim(),
                searchType,
                page
            );
        }, 300);

        return () => clearTimeout(delayDebounce);
    }, [
        page,
        searchType,
        searchQuery, // Now a dependency for the debounced search
        reportAttempted,
        displayedAcademicYear,
        displayedTerm1Month,
        displayedTerm2Month,
        displayedTerm3Month,
        fetchStudents
    ]);

    const handleViewReport = useCallback(() => {
        setPage(1);
        fetchStudents(
            selectedAcademicYear,
            [selectedTerm1Month, selectedTerm2Month, selectedTerm3Month],
            searchQuery.trim(),
            searchType,
            1
        );
    }, [selectedAcademicYear, selectedTerm1Month, selectedTerm2Month, selectedTerm3Month, searchQuery, searchType, fetchStudents]);

    const handleClearSearch = useCallback(() => {
        setSearchQuery("");
        setPage(1);
        fetchStudents(
            displayedAcademicYear,
            [displayedTerm1Month, displayedTerm2Month, displayedTerm3Month],
            "",
            searchType,
            1
        );
    }, [displayedAcademicYear, displayedTerm1Month, displayedTerm2Month, displayedTerm3Month, searchType, fetchStudents]);

    const handleNext = useCallback(() => {
        if (page < totalPages) setPage((prev) => prev + 1);
    }, [page, totalPages]);

    const handlePrev = useCallback(() => {
        if (page > 1) setPage((prev) => prev - 1);
    }, [page]);

    const formatCurrency = (value) => {
        if (value === null || value === undefined || value === "") return "--";
        const numValue = parseFloat(value);
        if (isNaN(numValue)) return "--";
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        }).format(numValue);
    };

    const handleDownloadPDF = useCallback(async () => {
        toast.dismiss();
        toast.info("Generating PDF, please wait...", { autoClose: false, isLoading: true });

        try {
            const payload = {
                academicYear: displayedAcademicYear,
                terms: [
                    displayedTerm1Month,
                    displayedTerm2Month,
                    displayedTerm3Month,
                ],
                searchQuery: searchQuery.trim(),
                searchType,
            };
            const blob = await tuitionFeeReportApi.downloadPdf(payload);

            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.setAttribute("download", `Tuition_Report_${displayedAcademicYear}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            toast.dismiss();
            toast.success("PDF report downloaded successfully!");
        } catch (err) {
            console.error("Error downloading PDF:", err);
            toast.dismiss();
            toast.error(`Error downloading PDF: ${err.message || "Unknown error"}`);
        }
    }, [displayedAcademicYear, displayedTerm1Month, displayedTerm2Month, displayedTerm3Month, searchQuery, searchType]);

    const getMonthName = (monthNumber) => {
        return monthNames[monthNumber]; // monthNames is 0-indexed
    };

    return (
        <div className="student-tuition__container">
            <h1 className="student-tuition__heading">Tuition Fee Installment Report</h1>
            <div className="student-tuition__controls-card">
                <div className="student-tuition__input-group">
                    <label htmlFor="academicYear" className="student-tuition__label">
                        Academic Year:
                    </label>
                    <select
                        id="academicYear"
                        className="student-tuition__select-input"
                        value={selectedAcademicYear}
                        onChange={(e) => setSelectedAcademicYear(e.target.value)}
                    >
                        <option value="">Select Year</option>
                        {academicYears.map((year) => (
                            <option key={year} value={year}>
                                {year}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="student-tuition__input-group">
                    <label htmlFor="term1Month" className="student-tuition__label">
                        Term 1 Month:
                    </label>
                    <select
                        id="term1Month"
                        className="student-tuition__select-input"
                        value={selectedTerm1Month}
                        onChange={(e) => setSelectedTerm1Month(parseInt(e.target.value))}
                    >
                        {monthNames.map((month, index) => (
                            <option key={month} value={index}>
                                {month}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="student-tuition__input-group">
                    <label htmlFor="term2Month" className="student-tuition__label">
                        Term 2 Month:
                    </label>
                    <select
                        id="term2Month"
                        className="student-tuition__select-input"
                        value={selectedTerm2Month}
                        onChange={(e) => setSelectedTerm2Month(parseInt(e.target.value))}
                    >
                        {monthNames.map((month, index) => (
                            <option key={month} value={index}>
                                {month}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="student-tuition__input-group">
                    <label htmlFor="term3Month" className="student-tuition__label">
                        Term 3 Month:
                    </label>
                    <select
                        id="term3Month"
                        className="student-tuition__select-input"
                        value={selectedTerm3Month}
                        onChange={(e) => setSelectedTerm3Month(parseInt(e.target.value))}
                    >
                        {monthNames.map((month, index) => (
                            <option key={month} value={index}>
                                {month}
                            </option>
                        ))}
                    </select>
                </div>

                <button
                    onClick={handleViewReport}
                    className="student-tuition__action-button student-tuition__action-button--search"
                    disabled={!allSelected || loading}
                >
                    {loading ? "Loading..." : "View Report"}
                </button>
            </div>

            {reportAttempted && (
                <div className="search-bar">
                <SearchBar
                    dropdownOptions={["id", "name"]}
                    selectedOption={searchType}
                    onOptionChange={setSearchType}
                    value={searchQuery}
                    onChange={setSearchQuery}
                    onSearch={handleViewReport}
                    onClear={handleClearSearch}
                    showClear={!!searchQuery}
                    placeholderText="Search by Name or ID"
                />
                </div>
            )}

            {loading && (
                <div className="student-tuition__spinner-container">
                    <div className="student-tuition__spinner"></div>
                </div>
            )}

            {!loading && reportAttempted && students.length === 0 && (
                <div className="student-tuition__no-data">
                    No tuition records found for the selected criteria or search query.
                    {searchQuery && (
                        <span> Please clear your search or adjust criteria.</span>
                    )}
                </div>
            )}

            {!loading && students.length > 0 && (
                <div className="student-tuition__table-card">
                    <div className="student-tuition__report-header">
                        <h1 className="student-tuition__report-title">
                            Report for Academic Year {displayedAcademicYear}
                        </h1>
                        <button
                            className="student-tuition__action-button student-tuition__action-button--download"
                            onClick={handleDownloadPDF}
                            disabled={students.length === 0}
                        >
                            <i className="fas fa-file-pdf"></i> Download PDF Report
                        </button>
                    </div>

                    <div className="student-tuition__table-scroll-wrapper">
                        <table className="student-tuition__table">
                            <thead>
                                <tr>
                                    <th className="student-tuition__table-header">Student ID</th>
                                    <th className="student-tuition__table-header">Student Name</th>
                                    <th className="student-tuition__table-header">Academic Year</th>
                                    <th className="student-tuition__table-header">Total Fee</th>
                                    <th className="student-tuition__table-header">Term 1 Fee (Due)</th>
                                    <th className="student-tuition__table-header">Term 1 Due (Carry)</th>
                                    <th className="student-tuition__table-header">Term 2 Fee (Due)</th>
                                    <th className="student-tuition__table-header">Term 2 Due (Carry)</th>
                                    <th className="student-tuition__table-header">Term 3 Fee (Due)</th>
                                    <th className="student-tuition__table-header">Term 3 Due (Carry)</th>
                                    <th className="student-tuition__table-header">Total Paid</th>
                                    <th className="student-tuition__table-header">Total Due (Final Balance)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {students.map((student) => {
                                    const term1Data = student.terms?.[0] || {};
                                    const term2Data = student.terms?.[1] || {};
                                    const term3Data = student.terms?.[2] || {};

                                    const totalPaidCalculated =
                                        (term1Data.paid || 0) +
                                        (term2Data.paid || 0) +
                                        (term3Data.paid || 0);

                                    return (
                                        <tr key={student.studentId}>
                                            <td className="student-tuition__table-data">{student.studentId}</td>
                                            <td className="student-tuition__table-data">{student.studentName}</td>
                                            <td className="student-tuition__table-data">{student.academicYear || displayedAcademicYear}</td>
                                            <td className="student-tuition__table-data">{formatCurrency(student.tuitionFee)}</td>
                                            <td className="student-tuition__table-data">{formatCurrency(term1Data.due)}</td>
                                            <td className="student-tuition__table-data">{formatCurrency(term1Data.carry)}</td>
                                            <td className="student-tuition__table-data">{formatCurrency(term2Data.due)}</td>
                                            <td className="student-tuition__table-data">{formatCurrency(term2Data.carry)}</td>
                                            <td className="student-tuition__table-data">{formatCurrency(term3Data.due)}</td>
                                            <td className="student-tuition__table-data">{formatCurrency(term3Data.carry)}</td>
                                            <td className="student-tuition__table-data">{formatCurrency(totalPaidCalculated)}</td>
                                            <td className="student-tuition__table-data">{formatCurrency(student.finalBalance)}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    <div className="student-tuition__pagination">
                        <button
                            onClick={handlePrev}
                            disabled={page === 1 || loading}
                            className="student-tuition__pagination-button"
                        >
                            Previous
                        </button>
                        <span className="student-tuition__pagination-info">
                            Page {page} of {totalPages}
                        </span>
                        <button
                            onClick={handleNext}
                            disabled={page === totalPages || loading}
                            className="student-tuition__pagination-button"
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}
            <ToastContainer
                position="top-right"
                autoClose={5000}
                hideProgressBar={false}
                newestOnTop={false}
                closeOnClick
                rtl={false}
                pauseOnFocusLoss
                draggable
                pauseOnHover
            />
        </div>
    );
};

export default TuitionFeeInstallmentReport;
