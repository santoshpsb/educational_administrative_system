import React from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

// Import your components
import UserLoginPage from "./pages/auth/UserLoginPage";
import AdminDashboard from "./pages/dashboard/AdminDashboardPage";
import AppNavbar from "./components/navbar/AppNavbar";
import AddStudent from "./pages/student/AddStudentPage";
import ViewStudent from "./pages/student/StudentListPage";
import AddTeacher from "./pages/teacher/AddTeacherPage";
import ViewTeacher from "./pages/teacher/TeacherListPage";
import TeacherSalaryForm from "./pages/teacher-salary/RecordTeacherSalaryPage";
import TeacherSalaryView from "./pages/teacher-salary/TeacherSalaryReportPage";
import ExpenseForm from "./pages/expense/ExpenseForm";
import MonthlyExpenseReport from "./pages/expense/MonthlyExpenseReport";
import AddAccountPage from "./pages/auth/AddUserPage";
import FeeCategoryConfig from "./pages/fees/fee-category/FeeCategoryConfig";
import ConfigureStudentFee from "./pages/fees/configure-student-fee/ConfigureStudentFeePage";
import FeePayment from "./pages/fees/configure-student-fee/StudentFeePaymentPage";
import TuitionFeeInstallmentReport from "./pages/fees/fee-reports/StudentTutionFeeReport";
import FeeOverview from "./pages/fees/fee-reports/StudentOverallFeeReport";
import StudentFeeDetails from "./pages/fees/fee-reports/StudentFeeDetails";

// Import AuthProvider and useAuth hook
import { useAuth } from "./context/AuthContext";

import "./App.css"; // Your global app CSS

// --- ProtectedRoute Component (uses useAuth hook) ---
// This component acts as a guard for routes that require authentication and specific roles
const ProtectedRoute = ({ children, requiredRoles }) => {
  const { isLoggedIn, loadingAuth, userRole } = useAuth();
  const navigate = useNavigate();

  if (loadingAuth) {
    return (
      <div style={{ textAlign: "center", padding: "50px" }}>
        Loading application...
      </div>
    );
  }

  if (!isLoggedIn) {
    return <Navigate to="/" replace />;
  }

  // Check if userRole is included in the requiredRoles array
  // If requiredRoles is not provided, assume any logged-in user can access (e.g., for Dashboard)
  if (requiredRoles && !requiredRoles.includes(userRole)) {
    toast.error("You don't have permission to access this page.", {
      autoClose: 3000,
    });
    return <Navigate to="/user-dashboard" replace />; // Redirect to dashboard if unauthorized
  }

  return children;
};

// --- Main App Component ---
function App() {
  const { isLoggedIn } = useAuth();

  // Define roles for clarity and consistency
  const ROLES = {
    SUPERADMIN: "superadmin", // Ensure these match your actual backend roles (lowercase)
    ADMIN: "admin",
    TEACHER: "teacher",
    // Add other roles as needed
  };

  return (
    <>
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

      <AuthConsumerNavbar />

      <main className={isLoggedIn ? "content-with-navbar" : ""}>
        <Routes>
          {/* Login Page: Always accessible */}
          <Route path="/" element={<UserLoginPage />} />
          {/* Protected Routes with Role-Based Access */}
          {/* Admin Dashboard: Accessible by all authenticated roles */}
          <Route
            path="/user-dashboard"
            element={
              <ProtectedRoute
                requiredRoles={[ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER]}
              >
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          {/* Student Routes: Accessible by SuperAdmin, Admin, Teacher */}
          <Route
            path="/student-view"
            element={
              <ProtectedRoute
                requiredRoles={[ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER]}
              >
                <ViewStudent />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student-add"
            element={
              <ProtectedRoute requiredRoles={[ROLES.SUPERADMIN, ROLES.ADMIN]}>
                <AddStudent />
              </ProtectedRoute>
            }
          />
          {/* Teacher Routes: Accessible by SuperAdmin, Admin, Teacher */}
          <Route
            path="/teacher-view"
            element={
              <ProtectedRoute
                requiredRoles={[ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER]}
              >
                <ViewTeacher />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher-add"
            element={
              <ProtectedRoute requiredRoles={[ROLES.SUPERADMIN, ROLES.ADMIN]}>
                <AddTeacher />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher-salary-add"
            element={
              <ProtectedRoute requiredRoles={[ROLES.SUPERADMIN, ROLES.ADMIN]}>
                <TeacherSalaryForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher-salary-view"
            element={
              <ProtectedRoute requiredRoles={[ROLES.SUPERADMIN, ROLES.ADMIN]}>
                <TeacherSalaryView />
              </ProtectedRoute>
            }
          />
          {/* Fee Routes: Accessible by SuperAdmin, Admin, TEACHER (for tuition/report) */}
          <Route
            path="/fee/tution"
            element={
              <ProtectedRoute
                requiredRoles={[ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER]}
              >
                <TuitionFeeInstallmentReport />
              </ProtectedRoute>
            }
          />{" "}
          {/* Added TEACHER */}
          <Route
            path="/fee/pay"
            element={
              <ProtectedRoute requiredRoles={[ROLES.SUPERADMIN, ROLES.ADMIN]}>
                <FeePayment />
              </ProtectedRoute>
            }
          />
          <Route
            path="/fee/enroll"
            element={
              <ProtectedRoute requiredRoles={[ROLES.SUPERADMIN, ROLES.ADMIN]}>
                <ConfigureStudentFee />
              </ProtectedRoute>
            }
          />
          <Route
            path="/fee/report"
            element={
              <ProtectedRoute
                requiredRoles={[ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER]}
              >
                <FeeOverview />
              </ProtectedRoute>
            }
          />{" "}
          {/* Added TEACHER */}
          <Route
            path="/fee/types"
            element={
              <ProtectedRoute requiredRoles={[ROLES.SUPERADMIN]}>
                <FeeCategoryConfig />
              </ProtectedRoute>
            }
          />
          {/* Expense Routes: Accessible by SuperAdmin, Admin */}
          <Route
            path="/expense-entry"
            element={
              <ProtectedRoute requiredRoles={[ROLES.SUPERADMIN, ROLES.ADMIN]}>
                <ExpenseForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/expense-report"
            element={
              <ProtectedRoute requiredRoles={[ROLES.SUPERADMIN, ROLES.ADMIN]}>
                <MonthlyExpenseReport />
              </ProtectedRoute>
            }
          />
          <Route
            path="/fee/desc/:studentId"
            element={
              <ProtectedRoute
                requiredRoles={[ROLES.SUPERADMIN, ROLES.ADMIN]}
              >
                <StudentFeeDetails />
              </ProtectedRoute>
            }
          />
          {/* Account Management Route: Accessible by SuperAdmin ONLY */}
          <Route
            path="/add-account"
            element={
              <ProtectedRoute requiredRoles={[ROLES.SUPERADMIN]}>
                <AddAccountPage />
              </ProtectedRoute>
            }
          />
          {/* Default route: Redirect based on auth status */}
          <Route path="*" element={<AuthRedirect />} />
        </Routes>
      </main>
    </>
  );
}

// Helper component for Navbar to consume AuthContext
const AuthConsumerNavbar = () => {
  const { isLoggedIn, loadingAuth, userRole, userName, handleLogout } =
    useAuth();

  if (loadingAuth || !isLoggedIn) {
    return null;
  }

  return (
    <AppNavbar
      userRole={userRole}
      userName={userName}
      handleLogout={handleLogout}
    />
  );
};

// Helper component for default redirect
const AuthRedirect = () => {
  const { isLoggedIn, loadingAuth } = useAuth();

  if (loadingAuth) {
    return (
      <div style={{ textAlign: "center", padding: "50px" }}>
        Loading application...
      </div>
    );
  }

  return isLoggedIn ? (
    <Navigate to="/user-dashboard" replace />
  ) : (
    <Navigate to="/" replace />
  );
};

export default App;
