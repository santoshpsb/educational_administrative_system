import React, { useState } from "react";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
// Ensure this CSS file is correctly named and located:
import "./user-login-page.css"; 

// Import the useAuth hook from your AuthContext
import { useAuth } from "../../context/AuthContext"; 

const UserLoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const { handleLogin } = useAuth();

  const [isError, setIsError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    setIsLoading(true);
    setIsError(false);

    try {
      const loginSuccess = await handleLogin(email, password);
      if (!loginSuccess) {
        setIsError(true);
      }
    } catch (error) {
      console.error("An unexpected error occurred during login form submission:", error);
      toast.error("An unexpected error occurred. Please try again.", { autoClose: 3000 });
      setIsError(true);
    } finally {
      setIsLoading(false); 
      setTimeout(() => setIsError(false), 3000);
     
    }
  };

  return (
    // Updated container class
    <div className="user-login-page__container">
      {/* Video section - Updated classes */}
      <div className="user-login-page__video-area">
        <div className="user-login-page__caption user-login-page__caption--top">This is caption No -1</div>
        <video autoPlay muted loop playsInline>
          <source src="play.mp4" type="video/mp4" />
          Your browser does not support the video tag.
        </video>
        <div className="user-login-page__caption user-login-page__caption--bottom">This is caption No-2</div>
      </div>

      {/* Login form section - Updated classes */}
      <div className="user-login-page__form-area">
        <div className="user-login-page__card">
          <h2 className="user-login-page__heading">Staff Portal Login</h2>
          <form onSubmit={handleSubmit} id="admin_login" className="user-login-page__form">
            <input
              type="email"
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="user-login-page__input" // Updated class
              disabled={isLoading}
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="user-login-page__input" // Updated class
              disabled={isLoading}
            />

            <button
              type="submit"
              disabled={isLoading}
              className={`user-login-page__button ${isError ? "user-login-page__button--error" : ""} ${
                isError ? "user-login-page__button--shake" : ""
              }`} // Updated classes
            >
              {isLoading ? "Logging in..." : (isError ? "Failed! Try Again" : "Login")}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default UserLoginPage;
