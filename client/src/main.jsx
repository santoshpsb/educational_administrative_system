// /frontend/src/main.jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom'; // Import BrowserRouter
import { AuthProvider } from './context/AuthContext'; // Import AuthProvider
import App from './App.jsx';
import './index.css'; // Your global CSS, if any

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter> {/* BrowserRouter must be the outermost router */}
      <AuthProvider> {/* AuthProvider wraps App to provide context */}
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
