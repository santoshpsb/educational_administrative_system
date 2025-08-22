const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

// This function will be set by AuthContext to handle global logout on unauthorized responses.
let globalLogoutCallback = null;

// Variables for managing token refresh queue
let isRefreshing = false;
let failedQueue = [];

/**
 * Processes the queue of failed requests after a successful token refresh.
 * @param {string} token The new access token.
 */
const processQueue = (token = null) => {
    failedQueue.forEach(prom => {
        if (token) {
            prom.resolve(token);
        } else {
            prom.reject('Refresh token failed');
        }
    });
    failedQueue = [];
};

/**
 * A generic API utility to handle authenticated requests with common settings.
 * It automatically includes credentials (for HTTP-only cookies) and sets Content-Type for POST/PUT.
 * Includes a token refresh interceptor for seamless session continuation.
 *
 * @param {string} endpoint The API endpoint (e.g., '/auth/login', '/students').
 * @param {Object} options Standard Fetch API options (method, headers, body, responseType, etc.).
 * @returns {Promise<Object|Blob>} The JSON response data or Blob from the server.
 * @throws {Error} An error object with 'message' and 'status' from the server, or a generic network error.
 */
const api = async (endpoint, options = {}, isRetry = false) => {
    // Destructure responseType from options
    const { method = 'GET', body, params, headers, responseType, ...customConfig } = options;

    let url = `${API_URL}${endpoint}`;

    if (params && (method === 'GET' || method === 'HEAD')) {
        const queryString = new URLSearchParams(params).toString();
        url = `${url}?${queryString}`;
    }

    const config = {
        ...customConfig,
        method:method, // Spread custom config first
        credentials: 'include', // Crucial for sending/receiving HTTP-only cookies
        headers: {
            ...headers, // Merge any custom headers provided in options
        },
    };

    // Automatically set Content-Type for bodies that are plain objects,
    // unless a Content-Type is already explicitly set in headers.
    if (body && typeof body === 'object' && !(body instanceof FormData) && !config.headers['Content-Type']) {
        config.body = JSON.stringify(body);
        config.headers['Content-Type'] = 'application/json';
    } else {
        config.body = body; // Use the raw body if it's not a plain object or Content-Type is set
    }
    

    try {
        const response = await fetch(url, config);

        let resultData;
        const contentType = response.headers.get("content-type");

        // --- Handle Non-OK Responses First ---
        if (!response.ok) {
            let errorJson = null;
            let errorText = null;

            // Attempt to parse error response as JSON if indicated
            if (contentType && contentType.includes("application/json")) {
                try {
                    errorJson = await response.json();
                } catch (jsonParseError) {
                    console.warn("API Service: Failed to parse JSON error response, falling back to text.", jsonParseError);
                    errorText = await response.text();
                }
            } else {
                // Otherwise, get raw text for non-JSON error responses
                errorText = await response.text();
            }

            // Create a custom error object with more context
            const error = new Error(
                (errorJson && (errorJson.message || errorJson.error)) || // Prefer message/error from JSON
                errorText || // Fallback to raw text
                `An API error occurred. Status: ${response.status}.` // Generic fallback
            );
            error.status = response.status;
            error.data = errorJson || errorText; // Attach the raw error data for debugging

            // --- Token Refresh Interception Logic (remains the same) ---
            if (response.status === 401  && endpoint !== '/api/auth/login' && !isRetry) {
                if (isRefreshing) {
                    return new Promise((resolve, reject) => {
                        failedQueue.push({ resolve, reject });
                    })
                    .then(() => api(endpoint, { ...options, isRetry: true })) // Retry original request with new token
                    .catch(err => {
                        throw err; // Re-throw if retry fails
                    });
                }

                isRefreshing = true; // Mark that a refresh is in progress

                try {
                    const refreshResponse = await authApi.checkAuth();

                    if (refreshResponse.isAuthenticated) {
                        isRefreshing = false;
                        processQueue(refreshResponse.accessToken); // Pass new access token (though it's in cookies)
                        return api(endpoint, { ...options, isRetry: true }); // Recursively retry the original request
                    } else {
                        // Refresh failed, or server explicitly said not authenticated
                        isRefreshing = false;
                        processQueue(null); // Clear queue and reject promises
                        if (globalLogoutCallback) {
                            console.warn(`API Service: Refresh failed for ${endpoint}. Triggering global logout.`);
                            globalLogoutCallback();
                        }
                        throw error; // Throw the original error for the calling function to handle
                    }
                } catch (refreshError) {
                    // Refresh token itself expired or invalid, or network error during refresh
                    isRefreshing = false;
                    processQueue(null); // Clear queue and reject promises
                    if (globalLogoutCallback) {
                        console.warn(`API Service: Token refresh failed for ${endpoint}. Triggering global logout. Error:`, refreshError.message);
                        globalLogoutCallback();
                    }
                    // Create and throw a new error for the original request based on refresh failure
                    const finalError = new Error(refreshError.message || 'Session expired. Please log in again.');
                    finalError.status = refreshError.status || 403; // Use refresh error status or default
                    throw finalError;
                }
            }
            else if (response.status === 403) {
                console.warn(`API Service: Access denied (403 Forbidden) for ${endpoint}.`);
                throw error;
            }

            // If it's the login endpoint, or a 401/403 on a retry, or any other non-OK status,
            // just throw the original error.
            throw error;
        }

        // --- Handle OK (2xx) Responses ---
        if (responseType === 'blob') {
            resultData = await response.blob(); // Directly get the blob
        } else if (contentType && contentType.includes("application/json")) {
            resultData = await response.json(); // Parse as JSON
        } else {
            // Fallback for successful responses that are neither JSON nor explicitly Blob
            resultData = await response.text();
            console.warn(`API Service: Received non-JSON/non-Blob response for OK status from ${url}. Content-Type:`, contentType);
        }

        return resultData; // Return the successfully parsed data

    } catch (error) {
        // Catch network-related errors (e.g., server unreachable)
        if (error.name === 'TypeError' && error.message === 'Failed to fetch') {
            const networkError = new Error('Network error. Could not connect to the server. Please check your internet connection or try again later.');
            networkError.status = 0; // Indicate no HTTP status code
            throw networkError;
        }
        // Re-throw any other errors (like the ones thrown above for !response.ok)
        throw error;
    }
};

// --- Exported API Functions ---

// Authentication related API calls
export const authApi = {
    login: (email, password) => api('/api/auth/login', { method: 'POST', body: { email, password } }),
    logout: () => api('/api/auth/logout', { method: 'POST' }),
    checkAuth: () => api('/api/auth/check-auth', { method: 'GET' }), // This is the endpoint that handles token refresh on backend
    register: (userData) => api('/api/auth/register', { method: 'POST', body: userData }),
};

// Student related API calls
export const studentApi = {
    addStudent: (studentData) => api('/api/students-profile', { method: 'POST', body: studentData }),
    getStudents: () => api('/api/students-profile', { method: 'GET' }), // Assuming this fetches all without pagination/search
    updateStudent: (id, studentData) => api(`/api/students-profile/${id}`, { method: 'PUT', body: studentData }),

    // FETCH (PAGINATED/SEARCHED) STUDENTS:
    fetchStudents: (pageNum = 1, query = "", searchType = "id") => {
        let endpoint;
        if (query.trim()) {
            endpoint = `/api/students-profile/search?type=${searchType}&query=${encodeURIComponent(query.trim())}&page=${pageNum}&limit=15`;
        } else {
            endpoint = `/api/students-profile/all?page=${pageNum}`;
        }
        return api(endpoint, { method: 'GET' });
    },

    // DEACTIVATE STUDENT:
    deactivateStudent: (studentId) => api(`/api/students-profile/deactivate/${studentId}`, { method: 'PUT' }),

    // NEW: Check Admission Class Availability
    checkAdmissionClassAvailability: (className, section) => {
        return api('/api/students-profile/check-admission-class-availability', {
            method: 'GET',
            // Pass className and section as query parameters
            params: { className, section }
        });
    },
};

// Teacher related API calls (NEW ADDITION)
export const teacherApi = {
    addTeacher: (teacherData) => api('/api/teachers-profile', { method: 'POST', body: teacherData }),
    updateTeacher: (id, teacherData) => api(`/api/teachers-profile/${id}`, { method: 'PUT', body: teacherData }),
    getTeachers: (pageNum = 1) => api(`/api/teachers-profile/all?page=${pageNum}`, { method: 'GET' }), // Added
    searchTeachers: (type, query, page = 1) => api(`/api/teachers-profile/search?type=${type}&query=${encodeURIComponent(query)}&page=${page}`, { method: 'GET' }), // Added
    deactivateTeacher: (id) => api(`/api/teachers-profile/${id}`, { method: 'DELETE' }), // Added (using DELETE as per backend)
};

// Teacher Salary related API calls (NEW ADDITION)
export const teacherSalaryApi = {
    // Endpoint to check if salary is already submitted for a teacher and month
    checkTeacherSalary: (teacherId, month) => api(`/api/teacherSalary/check/${teacherId}?month=${month}`, { method: 'GET' }),
    // Endpoint to submit a new salary record
    addTeacherSalary: (salaryData) => api('/api/teacherSalary/', { method: 'POST', body: salaryData }),

    // Endpoint to view teacher salary reports
    viewReport: (year, month, page, limit = 25) =>
        api(`/api/teacherSalary/view/${year}/${month}?page=${page}&limit=${limit}`, { method: 'GET' }),

    // Endpoint to export PDF report
    exportPdf: (year, month) =>
        api(`/api/teacherSalary/export-pdf/${year}/${month}`, {
            method: 'GET',
            responseType: 'blob' // Important: Indicate that the response is a blob (for files)
        }),
};


// Expense related API calls
export const expenseApi = {
    addExpense: (expenseData) => api('/api/expenses', { method: 'POST', body: expenseData }),

    // Fetches a paginated expense report for a specific month and year
    getExpensesReport: (year, month, page = 1) => {
        return api(`/api/expenses/report`, {
            method: 'GET',
            params: { year, month, page, limit: 25 } // Match backend's query parameters
        });
    }
};


//Fee Category Configuration API calls
export const feeCategoryApi = {
    getAllCategories: () => api('/api/fee-categories/all', { method: 'GET' }),
    getFeeConfig: () => api('/api/fee-categories/config', { method: 'GET' }),
    updateFeeConfig: (activeCategories) => api('/api/fee-categories/config', { 
        method: 'PUT', 
        body: { activeCategories } 
    }),
};

// Add Dashboard related API calls (NEW ADDITION)
export const dashboardApi = {
    getSummary: () => api('/api/dashboard/summary', { method: 'GET' }),
    // Add other dashboard-specific endpoints if you create them
};


// Fee configuration and payment API calls (NEW ADDITION)
export const studentFeeConfigApi = {
    getStudentConfig: (studentId) => api(`/api/student-fee-config/init`, {
        method: 'GET',
        params: { studentId }
    }),
    saveStudentConfig: (payload) => api('/api/student-fee-config/summary', {
        method: 'POST',
        body: payload
    }),
};


// Student Fee Payment API Calls (NEW ADDITION)
export const studentFeePaymentApi = {
    getStudentPaymentInfo: (studentId) => api(`/api/fee-payment/init?studentId=${studentId}`, { method: 'GET' }),
    processPayment: (payload) => api('/api/fee-payment/pay', { method: 'POST', body: payload }),
};


export const tuitionFeeReportApi = {
    getAcademicYears: () => api('/api/report/tution/years', { method: 'GET' }),
    fetchReportData: (payload) => api('/api/report/tution/paginated', { method: 'POST', body: payload }),
    downloadPdf: (payload) => api('/api/report/tution/pdf', { method: 'POST', body: payload, responseType: 'blob' }),
};


// Student Fee Report API Calls
export const studentFeeReportApi = {
    // Fetches the available academic years for the report dropdown
    getAcademicYears: () => api('/api/fee/report/years', { method: 'GET' }),

    // Fetches the paginated and searchable fee overview data
    fetchFeeOverview: (params) => {
        return api('/api/fee/report', {
            method: 'GET',
            params: params // e.g., { year, search, type, page }
        });
    },

    // Downloads the fee overview report as a PDF
    downloadFeeOverviewPdf: (payload) => {
        return api('/api/fee/report/pdf', {
            method: 'POST',
            body: payload, // e.g., { year, search, type }
            responseType: 'blob' // Important for handling file responses
        });
    }
};



// Student Fee Details and Receipt API Calls
export const studentFeeDetailsApi = {
    // Fetches the complete fee breakdown and receipt history for a student and year
    getFeeDetails: (studentId, academicYear) => {
        return api(`/api/student/fee/desc/${studentId}`, {
            method: 'GET',
            params: { year: academicYear }
        });
    },

    // Downloads a specific fee receipt as a PDF
    downloadReceiptPdf: (receiptId) => {
        return api(`/api/student/fee/desc/pdf/${receiptId}`, {
            method: 'GET',
            responseType: 'blob' // Important for handling file responses
        });
    }
};


/**
 * Sets a callback function that will be invoked when a global logout is required.
 * This is typically used by the AuthContext to trigger a full application logout.
 * @param {Function} callback The function to call for global logout.
 */
export const setGlobalLogoutCallback = (callback) => {
    globalLogoutCallback = callback;
};