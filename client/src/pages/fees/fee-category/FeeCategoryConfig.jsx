import React, { useEffect, useState } from "react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { useAuth } from "../../../context/AuthContext";
import { feeCategoryApi } from "../../../services/apiService"; // Use dedicated API object
import "./fee-category-config.css"; // Renamed CSS file

const FeeCategoryConfig = () => {
  const [allCategories, setAllCategories] = useState([]);
  const [activeCategories, setActiveCategories] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // We can use the useAuth hook if we need role-based access for this report
  // const { userRole } = useAuth();  

  useEffect(() => {
    // Fetch all available categories from the backend
    feeCategoryApi.getAllCategories()
      .then((data) => setAllCategories(data.categories))
      .catch((err) => {
        console.error(err);
        toast.error("Failed to load available fee categories.");
      });

    // Fetch the current configuration
    feeCategoryApi.getFeeConfig()
      .then((data) => {
        setActiveCategories(data.config?.activeCategories || []);
        setLoaded(true);
      })
      .catch((err) => {
        console.error(err);
        toast.error(err.message || "Failed to load current configuration.");
        setLoaded(true);
      });
  }, []);

  const toggleCategory = (category) => {
    setActiveCategories((prev) =>
      prev.includes(category)
        ? prev.filter((c) => c !== category)
        : [...prev, category]
    );
  };

  const saveConfig = async () => {
    setIsSaving(true);
    try {
      const data = await feeCategoryApi.updateFeeConfig(activeCategories);
      toast.success(data.message || "Configuration updated successfully!");
    } catch (err) {
      toast.error(err.message || "Failed to update configuration.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fee-category-config__container">
      <h2 className="fee-category-config__title">Configure Fee Categories</h2>

      {loaded ? (
        <>
          <div className="fee-category-config__categories">
            {allCategories.map((category) => (
              <button
                key={category}
                onClick={() => toggleCategory(category)}
                className={`fee-category-config__category-btn ${
                  activeCategories.includes(category)
                    ? "fee-category-config__category-btn--active"
                    : ""
                }`}
              >
                {category.replace("_", " ")}
              </button>
            ))}
          </div>

          <button
            onClick={saveConfig}
            disabled={isSaving}
            className="fee-category-config__save-btn"
          >
            {isSaving ? "Saving..." : "Save Selection"}
          </button>
        </>
      ) : (
        <p className="fee-category-config__loading-text">Loading configuration...</p>
      )}
      <ToastContainer position="top-right" autoClose={5000} hideProgressBar={false} newestOnTop={false} closeOnClick rtl={false} pauseOnFocusLoss draggable pauseOnHover />
    </div>
  );
};

export default FeeCategoryConfig;