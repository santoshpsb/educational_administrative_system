import React, { useEffect, useState } from "react";
import "./admin-dashboard-page.css"; 
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  Users,
  GraduationCap,
  DollarSign,
  UserRoundPlus,
  UserPlus,
  ReceiptText,
  Banknote,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";

// Import useAuth hook and dashboardApi
import { useAuth } from "../../context/AuthContext";
import { dashboardApi } from "../../services/apiService";

const Dashboard = () => {
  const { userRole, loadingAuth } = useAuth();
  const navigate = useNavigate();

  const [totalStudents, setTotalStudents] = useState(null);
  const [totalTeachers, setTotalTeachers] = useState(null);
  const [classDistributionData, setClassDistributionData] = useState([]);
  const [feePaymentStatus, setFeePaymentStatus] = useState(null);
  const [currentMonthExpenses, setCurrentMonthExpenses] = useState(null);

  // Define roles that can access ANY part of the dashboard.
  const ALLOWED_ROLES_FOR_DASHBOARD_ACCESS = ["superadmin", "admin", "teacher"];

  // Define roles for specific sections/actions
  const ADMIN_ONLY_ROLES = ["superadmin", "admin"];
  const SUPERADMIN_ONLY_ROLES = ["superadmin"];

  const quickActions = [
    {
      name: "Add New Student",
      icon: UserRoundPlus,
      description: "Enroll a new student into the system.",
      route: "/student-add",
      roles: ADMIN_ONLY_ROLES,
    },
    {
      name: "Add New Teacher",
      icon: UserPlus,
      description: "Onboard a new teacher to your staff.",
      route: "/teacher-add",
      roles: SUPERADMIN_ONLY_ROLES,
    },
    {
      name: "Record Fee Payment",
      icon: ReceiptText,
      description: "Log a new fee payment received.",
      route: "/fee/pay",
      roles: ADMIN_ONLY_ROLES,
    },
    {
      name: "Track New Expense",
      icon: Banknote,
      description: "Add a new general school expense.",
      route: "/expense-entry",
      roles: ADMIN_ONLY_ROLES,
    },
  ];

  useEffect(() => {
    if (!loadingAuth && userRole && ALLOWED_ROLES_FOR_DASHBOARD_ACCESS.includes(userRole)) {
      const fetchDashboardData = async () => {
        try {
          const data = await dashboardApi.getSummary();
          setTotalStudents(data.totalStudents);
          setTotalTeachers(data.totalTeachers);
          setClassDistributionData(data.classDistribution);

          if (ADMIN_ONLY_ROLES.includes(userRole)) {
            setFeePaymentStatus(data.feePaymentStatus);
            setCurrentMonthExpenses(data.currentMonthExpenses);
          } else {
            setFeePaymentStatus(null);
            setCurrentMonthExpenses(null);
          }
        } catch (error) {
          console.error("Failed to fetch dashboard data:", error);
          toast.error(error.message || "Failed to load dashboard data. Please try again.", {
            autoClose: 3000,
          });
        }
      };
      fetchDashboardData();
    }
  }, [loadingAuth, userRole]);

  if (loadingAuth) {
    return (
      <div className="hd-dashboard-loading">
        <p>Authenticating...</p>
      </div>
    );
  }

  if (!userRole || !ALLOWED_ROLES_FOR_DASHBOARD_ACCESS.includes(userRole)) {
    return (
      <div className="hd-dashboard-unauthorized">
        <h1>Access Denied</h1>
        <p>You do not have the necessary permissions to view this dashboard.</p>
        <button onClick={() => navigate("/")}>Go to Login</button>
      </div>
    );
  }

  return ( 
    <div className="hd-dashboard-container">
      <header className="hd-dashboard-header">
        <h1>Preschool Admin Dashboard</h1>
        <p>Your command center for seamless school management.</p>
      </header>

      <section className="hd-metrics-section">
        {totalStudents !== null && (
          <div className="hd-card hd-clickable-card" onClick={() => navigate("/student-view")}>
            <div className="hd-icon hd-metric-icon-bg-blue">
              <Users size={32} />
            </div>
            <div> 
              <p>Total Students</p>
              <h2>{totalStudents}</h2>
            </div>
          </div>
        )}

        {totalTeachers !== null && (
          <div className="hd-card hd-clickable-card" onClick={() => navigate("/teacher-view")}>
            <div className="hd-icon hd-metric-icon-bg-green">
              <GraduationCap size={32} />
            </div>
            <div>
              <p>Total Teachers</p>
              <h2>{totalTeachers}</h2>
            </div>
          </div>
        )}

        {ADMIN_ONLY_ROLES.includes(userRole) && currentMonthExpenses !== null && (
          <div className="hd-card hd-clickable-card" onClick={() => navigate("/expense-report")}>
            <div className="hd-icon hd-metric-icon-bg-red">
              <DollarSign size={32} />
            </div>
            <div>
              <p>Total Expenses</p>
              <h2>₹{currentMonthExpenses.totalExpense.toLocaleString()}</h2>
            </div>
          </div>
        )}

        {(totalStudents === null || totalTeachers === null || (ADMIN_ONLY_ROLES.includes(userRole) && currentMonthExpenses === null)) && (
             <div className="hd-card">
                <p>Loading metrics...</p>
             </div>
        )}
      </section>

      <section className="hd-chart-section">
        {classDistributionData.length > 0 && (
          <div className="hd-card">
            <h3>Class-wise Student Distribution</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={classDistributionData}>
                <CartesianGrid strokeDasharray="4 4" stroke="#e5e7eb" vertical={false} />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  angle={-15}
                  dy={10}
                  height={60}
                  tick={{ fill: "#4B5563", fontSize: 12 }}
                />
                <YAxis axisLine={false} tickLine={false} />
                <Tooltip cursor={{fill:'transparent'}} />
                <Bar dataKey="students" fill="#4F46E5" radius={[10, 10, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        {classDistributionData.length === 0 && !loadingAuth && (
            <div className="hd-card">
                <p>Loading class distribution data...</p>
            </div>
        )}

        {ADMIN_ONLY_ROLES.includes(userRole) && feePaymentStatus && (
          <div
            className="hd-card hd-fee-status-card hd-clickable-card"
            onClick={() => navigate("/fee/report")}
          >
            <h3>Fee Payment Status</h3>
            <>
              <p>
                <strong>{feePaymentStatus.paidStudents}</strong> out of{" "}
                <strong>{feePaymentStatus.totalStudents}</strong> students have paid.
              </p>
              <div className="hd-progress-bar-container">
                <div
                  className="hd-progress-bar-fill"
                  style={{ width: `${feePaymentStatus.paidPercentage}%` }}
                ></div>
              </div>
              <div className="hd-fee-summary">
                <div className="hd-paid">Paid: {feePaymentStatus.paidStudents}</div>
                <div className="hd-due">Due: {feePaymentStatus.dueStudents}</div>
              </div>
            </>
          </div>
        )}
        {ADMIN_ONLY_ROLES.includes(userRole) && !feePaymentStatus && !loadingAuth && (
            <div className="hd-card">
                <p>Loading fee payment status...</p>
            </div>
        )}
      </section>

      {ADMIN_ONLY_ROLES.includes(userRole) && (
        <section className="hd-quick-actions">
          <h3>Quick Actions</h3>
          <div className="hd-actions-grid">
            {quickActions.map((action, idx) => {
              const Icon = action.icon;
              if (action.roles && !action.roles.includes(userRole)) {
                return null;
              }

              return (
                <button key={idx} className="hd-btn-action" onClick={() => navigate(action.route)}>
                  <Icon size={32} />
                  <span>{action.name}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <footer className="hd-footer">
        &copy; {new Date().getFullYear()} Preschool Management System. All rights reserved.
      </footer>
    </div>
  );
};

export default Dashboard;