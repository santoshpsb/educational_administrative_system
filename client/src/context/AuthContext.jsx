import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { authApi, setGlobalLogoutCallback } from '../services/apiService';

// Create the Auth Context
const AuthContext = createContext();

// Create the Auth Provider Component
export const AuthProvider = ({ children }) => {
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [loadingAuth, setLoadingAuth] = useState(true);
    const [userRole, setUserRole] = useState(null); // Now keeping userRole
    const [userName, setUserName] = useState(null); // Now keeping userName

    const navigate = useNavigate();
    const location = useLocation();

    // --- Function to clear user state and redirect ---
    // Added a 'showToast' parameter to control toast visibility
    const clearAuthStateAndRedirect = useCallback((message = "Session expired or invalid. Please log in again.", redirectPath = '/', showToast = true) => {
        setIsLoggedIn(false);
        setUserRole(null); // Clear userRole
        setUserName(null); // Clear userName
        // Removed localStorage.removeItem calls as per security discussion
        if (showToast) { // Only show toast if explicitly allowed
            toast.error(message, { autoClose: 3000 });
        }
        navigate(redirectPath, { replace: true });
    }, [navigate]); // navigate is a stable reference from react-router-dom

    // --- Function to check authentication status with backend ---
    const checkAuthentication = useCallback(async () => {
        setLoadingAuth(true); // Set loading true at the start of the check
        try {
            const data = await authApi.checkAuth();
            if (data.isAuthenticated) {
                setIsLoggedIn(true);
                setUserRole(data.role); // Set userRole from backend response
                setUserName(data.name); // Set userName from backend response
                console.log("Session active:", data.message);

                // If user is authenticated and on the login page, redirect to dashboard
                if (location.pathname === '/') {
                    navigate('/user-dashboard', { replace: true });
                }
            } else {
                // If not authenticated:
                console.log("Session inactive:", data.message || "Not authenticated.");
                // Suppress toast if already on the login page and it's just an inactive session
                const suppressToast = location.pathname === '/';
                clearAuthStateAndRedirect("Session inactive. Please log in.", '/', !suppressToast);
            }
        } catch (error) {
            console.error("Error during initial check-auth:", error);
            // Always show toast for actual errors (network, server issues, etc.)
            if (error.status === 0) { // Network error from apiService
                clearAuthStateAndRedirect("Could not connect to server. Please try again later.", '/', true);
            } else if (error.status === 401 || error.status === 403) { // Unauthorized/Forbidden statuses from backend
                // For 401/403, if on login page, still suppress toast unless it's a fresh attempt to login
                const suppressToast = location.pathname === '/';
                clearAuthStateAndRedirect("Authentication failed or forbidden. Please log in.", '/', !suppressToast);
            } else { // Other API errors (e.g., 500 Internal Server Error)
                clearAuthStateAndRedirect(error.message || "An unexpected error occurred during session check.", '/', true);
            }
        } finally {
            setLoadingAuth(false); // Always set loading false in finally
        }
    }, [clearAuthStateAndRedirect, location.pathname, navigate]); // Dependencies for useCallback

    // --- Function to handle user login (to be called from LoginPage) ---
    const handleLogin = useCallback(async (email, password) => {
        setLoadingAuth(true); // Set loading true at the start of login attempt
        try {
            const data = await authApi.login(email, password);
            toast.success(data.message || "Login successful!", { autoClose: 2000 });
            setIsLoggedIn(true);
            setUserRole(data.user.role); // Set userRole from backend response
            setUserName(data.user.name); // Set userName from backend response
            navigate('/user-dashboard', { replace: true });
            return true; // Indicate success
        } catch (error) {
            console.error("Error during handleLogin:", error);
            toast.error(error.message || "Login failed. Please check your credentials and try again.", { autoClose: 3000 });
            setIsLoggedIn(false);
            setUserRole(null); // Clear on failure
            setUserName(null); // Clear on failure
            return false; // Indicate failure
        } finally {
            setLoadingAuth(false); // Always set loading false in finally
        }
    }, [navigate]); // navigate is a stable reference

    // --- Function to handle user logout ---
    const handleLogout = useCallback(async () => {
        try {
            await authApi.logout();
            // Always show toast on explicit logout
            clearAuthStateAndRedirect("Logged out successfully!", '/', true);
        } catch (error) {
            console.error("Error during logout:", error);
            // Even if logout API fails, we should still clear client-side state
            clearAuthStateAndRedirect(error.message || "Logout failed. Please try again.", '/', true);
        }
    }, [clearAuthStateAndRedirect]); // clearAuthStateAndRedirect is a dependency

    // Effect to set the global logout callback for apiService
    useEffect(() => {
        setGlobalLogoutCallback(() => handleLogout);
    }, [handleLogout]); // handleLogout is now a stable reference due to useCallback

    // Effect to run initial authentication check on mount
    useEffect(() => {
        checkAuthentication();
    }, [checkAuthentication]); // checkAuthentication is now a stable reference due to useCallback

    // Provide the auth state and functions to consumers
    const authContextValue = {
        isLoggedIn,
        loadingAuth,
        userRole, // Now provided
        userName, // Now provided
        handleLogin,
        handleLogout,
        checkAuthentication
    };

    return (
        <AuthContext.Provider value={authContextValue}>
            {children}
        </AuthContext.Provider>
    );
};

// Custom hook to use the Auth Context
export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
