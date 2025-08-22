import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { authApi } from "../../services/apiService"; // Corrected import path
import "./add-user-page.css"; // Renamed CSS file for uniqueness and consistency

const AccountForm = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("admin");
  const [isLoading, setIsLoading] = useState(false);

  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsLoading(true);

    try {
      const userData = { email, password, name, role };
      const data = await authApi.register(userData);

      toast.success(data.message || "Account created successfully!", { autoClose: 3000 });
      setEmail("");
      setPassword("");
      setName("");
      setRole("admin");
      
    } catch (error) {
      console.error("Account creation failed:", error);
      toast.error(error.message || "Failed to create account. Please try again.", { autoClose: 5000 });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="account-form__container">
      <div className="account-form__block">
        <h2>Create New Account</h2>
        <form onSubmit={handleSubmit} className="account-form__form">
          <div className="account-form__group">
            <label htmlFor="name">Full Name</label>
            <input
              type="text"
              id="name"
              placeholder="Enter full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              disabled={isLoading}
            />
          </div>

          <div className="account-form__group">
            <label htmlFor="email">Email Address</label>
            <input
              type="email"
              id="email"
              placeholder="Enter email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={isLoading}
            />
          </div>

          <div className="account-form__group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={isLoading}
            />
          </div>

          <div className="account-form__group">
            <label htmlFor="role">Account Role</label>
            <select
              id="role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              required
              disabled={isLoading}
            >
              <option value="superadmin">SuperAdmin</option>
              <option value="admin">Admin</option>
              <option value="teacher">Teacher</option>
            </select>
          </div>

          <button type="submit" disabled={isLoading} className="account-form__button">
            {isLoading ? "Creating..." : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default AccountForm;