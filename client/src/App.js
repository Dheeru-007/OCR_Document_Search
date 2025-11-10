// client/src/App.js
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import io from "socket.io-client";
import "./App.css";

function App() {
  // Auth state
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState("login"); // 'login' or 'register'
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [authMessage, setAuthMessage] = useState("");

  // Upload & search state
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [jobId, setJobId] = useState(null);
  const [progress, setProgress] = useState(null);
  const socketRef = useRef();

  // Filters & pagination
  const [filters, setFilters] = useState({
    type: "",
    startDate: "",
    endDate: "",
  });
  const [currentPage, setCurrentPage] = useState(1);

  // Dark mode state
  const [darkMode, setDarkMode] = useState(false);

  // Toggle dark mode
  const toggleDarkMode = () => {
    setDarkMode((prev) => !prev);
  };

  // Apply theme to body
  useEffect(() => {
    if (darkMode) {
      document.body.setAttribute("data-theme", "dark");
    } else {
      document.body.removeAttribute("data-theme");
    }
  }, [darkMode]);

  // Set Axios auth header on token change
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
      setUser({ token });
    }
  }, []);

  // Socket.IO setup (only when user is logged in)
  useEffect(() => {
    if (!user) return;

    socketRef.current = io("http://localhost:5000");
    const socket = socketRef.current;

    socket.on("jobProgress", (data) => {
      if (data.jobId === jobId) {
        setProgress({
          current: data.progress,
          total: data.total,
          page: data.page,
        });
      }
    });

    socket.on("jobComplete", (data) => {
      if (data.jobId === jobId) {
        setProgress(null);
        setJobId(null);
        setMessage(`✅ OCR complete! Document ID: ${data.documentId}`);
      }
    });

    socket.on("jobError", (data) => {
      if (data.jobId === jobId) {
        setProgress(null);
        setJobId(null);
        setMessage(`❌ OCR failed: ${data.error}`);
      }
    });

    return () => socket.disconnect();
  }, [user, jobId]);

  // Auth handlers
  const handleAuthChange = (e) => {
    const { name, value } = e.target;
    setAuthForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthMessage("");
    try {
      const url =
        authMode === "login"
          ? "http://localhost:5000/api/auth/login"
          : "http://localhost:5000/api/auth/register";

      const res = await axios.post(url, authForm);
      localStorage.setItem("token", res.data.token);
      axios.defaults.headers.common[
        "Authorization"
      ] = `Bearer ${res.data.token}`;
      setUser(res.data);
      setAuthForm({ name: "", email: "", password: "" });
    } catch (err) {
      setAuthMessage(err.response?.data?.error || "Authentication failed");
    }
  };

  // Upload Handler
  const handleUpload = async (e) => {
    if (!user) return alert("Please log in first");
    e.preventDefault();
    if (!file || !file.name) {
      setMessage("❌ Please select a file");
      return;
    }
    const formData = new FormData();
    formData.append("file", file);
    setUploading(true);
    setMessage("");
    setProgress(null);

    try {
      const res = await axios.post(
        "http://localhost:5000/api/upload",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
          timeout: 5000,
        }
      );
      setJobId(res.data.jobId);
      setMessage("📤 Upload accepted. OCR in progress...");
    } catch (err) {
      setMessage(
        `❌ Upload failed: ${err.response?.data?.error || err.message}`
      );
    } finally {
      setUploading(false);
    }
  };

  // Search Handler
  const handleSearch = async (e) => {
    if (!user) return alert("Please log in first");
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setCurrentPage(1); // Reset to page 1 on new search
    try {
      const res = await axios.get(`http://localhost:5000/api/search`, {
        params: {
          q: query,
          type: filters.type,
          startDate: filters.startDate,
          endDate: filters.endDate,
          page: currentPage,
          limit: 5,
        },
      });
      setSearchResults(res.data);
    } catch (err) {
      alert("Search failed: " + (err.response?.data?.error || err.message));
    } finally {
      setSearching(false);
    }
  };

  // Re-OCR Handler
  const handleReOCR = async (docId, pageNumber) => {
    if (!user) return alert("Please log in first");
    if (!window.confirm("Re-run OCR on this page?")) return;
    try {
      await axios.post("http://localhost:5000/api/reocr", {
        documentId: docId,
        pageNumber: pageNumber,
        language: "eng",
      });
      alert("✅ Re-OCR completed. Refresh to see updated text.");
    } catch (err) {
      alert("❌ Re-OCR failed: " + (err.response?.data?.error || err.message));
    }
  };

  // Logout
  const handleLogout = () => {
    localStorage.removeItem("token");
    delete axios.defaults.headers.common["Authorization"];
    setUser(null);
    setSearchResults(null);
    setMessage("");
  };

  return (
    <div className="app-container">
      {/* Header */}
      <header className="header">
        <div className="header-title">📄 Document Search System</div>
        <div className="header-actions">
          <button className="dark-mode-toggle" onClick={toggleDarkMode}>
            {darkMode ? "☀️ Light Mode" : "🌙 Dark Mode"}
          </button>
        </div>
      </header>

      {/* Auth Card */}
      {!user && (
        <div className={`auth-card ${authMode === "login" ? "" : "sign-up"}`}>
          <div className="auth-icon">🔒</div>
          <div className="auth-header">
            <div
              className={`auth-tab ${authMode === "login" ? "active" : ""}`}
              onClick={() => setAuthMode("login")}
            >
              LOGIN
            </div>
            <div
              className={`auth-tab ${authMode === "register" ? "active" : ""}`}
              onClick={() => setAuthMode("register")}
            >
              SIGN UP
            </div>
          </div>

          <form onSubmit={handleAuthSubmit}>
            {authMode === "register" && (
              <div className="input-group">
                <label>Name *</label>
                <input
                  name="name"
                  value={authForm.name}
                  onChange={handleAuthChange}
                  required
                />
              </div>
            )}

            <div className="input-group">
              <label>Email *</label>
              <input
                name="email"
                type="email"
                value={authForm.email}
                onChange={handleAuthChange}
                required
              />
            </div>

            <div className="input-group">
              <label>Password *</label>
              <input
                name="password"
                type="password"
                value={authForm.password}
                onChange={handleAuthChange}
                required
              />
            </div>

            {authMessage && (
              <p
                style={{
                  color: "red",
                  fontSize: "14px",
                  textAlign: "center",
                  marginBottom: "1rem",
                }}
              >
                {authMessage}
              </p>
            )}

            <button type="submit" className="btn btn-primary">
              {authMode === "login" ? "LOGIN" : "SIGN UP"}
            </button>

            <div className="switch-link">
              {authMode === "login" ? (
                <>
                  Don&apos;t have an account? Click SIGN UP
                  <a onClick={() => setAuthMode("register")}>Click SIGN UP</a>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <a onClick={() => setAuthMode("login")}>Click LOGIN</a>
                </>
              )}
            </div>
          </form>
        </div>
      )}

      {/* User Greeting */}
      {user && (
        <div className="user-greeting">
          👋 {user.name || "User"} &nbsp;&nbsp;
          <button onClick={handleLogout}>Logout</button>
        </div>
      )}

      {/* Main Content */}
      {user && (
        <div className="main-content">
          {/* Upload Section */}
          <div className="app-card">
            <h2>📤 Upload Document (PDF or Image)</h2>
            <form onSubmit={handleUpload} style={{ marginTop: "1rem" }}>
              <input
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                accept=".png,.jpg,.jpeg,.pdf"
                disabled={uploading}
                style={{
                  marginRight: "10px",
                  padding: "8px",
                  borderRadius: "4px",
                  border: "1px solid #ddd",
                  backgroundColor: "#fff",
                  fontSize: "14px",
                }}
              />
              <button
                type="submit"
                disabled={!file || uploading}
                style={{
                  padding: "8px 16px",
                  borderRadius: "4px",
                  border: "none",
                  backgroundColor: "#007bff",
                  color: "#fff",
                  cursor: !file || uploading ? "not-allowed" : "pointer",
                  fontSize: "14px",
                  fontWeight: "500",
                }}
              >
                {uploading ? "Uploading..." : "Upload & OCR"}
              </button>
            </form>
            {message && (
              <p
                style={{
                  marginTop: "10px",
                  color: message.startsWith("✅") ? "#4caf50" : "#f44336",
                  fontSize: "14px",
                }}
              >
                {message}
              </p>
            )}
            {progress && (
              <div style={{ marginTop: "10px" }}>
                <p style={{ color: "#000", fontSize: "14px" }}>
                  🔄 OCR Progress: Page {progress.page} of {progress.total}
                </p>
                <progress
                  value={progress.current}
                  max={progress.total}
                  style={{
                    width: "100%",
                    height: "8px",
                    borderRadius: "4px",
                    backgroundColor: "#eee",
                    accentColor: "#007bff",
                  }}
                />
              </div>
            )}
          </div>

          {/* Search Section */}
          <div className="app-card">
            <h2>🔍 Search Documents</h2>
            <form
              onSubmit={handleSearch}
              style={{
                marginBottom: "1rem",
                display: "flex",
                gap: "10px",
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Enter search term (e.g., 'Sample', 'OCR')..."
                style={{
                  flex: "1",
                  minWidth: "200px",
                  padding: "8px",
                  borderRadius: "4px",
                  border: "1px solid #ddd",
                  backgroundColor: "#fff",
                  fontSize: "14px",
                }}
              />
              <button
                type="submit"
                disabled={searching}
                style={{
                  padding: "8px 16px",
                  borderRadius: "4px",
                  border: "none",
                  backgroundColor: "#007bff",
                  color: "#fff",
                  cursor: searching ? "not-allowed" : "pointer",
                  fontSize: "14px",
                  fontWeight: "500",
                }}
              >
                {searching ? "Searching..." : "Search"}
              </button>
            </form>

            {/* Filters */}
            <div
              style={{
                marginTop: "1rem",
                display: "flex",
                gap: "10px",
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <select
                value={filters.type}
                onChange={(e) =>
                  setFilters({ ...filters, type: e.target.value })
                }
                style={{
                  padding: "4px",
                  borderRadius: "4px",
                  border: "1px solid #ddd",
                  backgroundColor: "#fff",
                  fontSize: "14px",
                }}
              >
                <option value="">All Types</option>
                <option value="pdf">PDF</option>
                <option value="image">Image</option>
              </select>

              <input
                type="date"
                value={filters.startDate}
                onChange={(e) =>
                  setFilters({ ...filters, startDate: e.target.value })
                }
                style={{
                  padding: "4px",
                  borderRadius: "4px",
                  border: "1px solid #ddd",
                  backgroundColor: "#fff",
                  fontSize: "14px",
                }}
              />

              <span style={{ color: "#000", fontSize: "14px" }}>to</span>

              <input
                type="date"
                value={filters.endDate}
                onChange={(e) =>
                  setFilters({ ...filters, endDate: e.target.value })
                }
                style={{
                  padding: "4px",
                  borderRadius: "4px",
                  border: "1px solid #ddd",
                  backgroundColor: "#fff",
                  fontSize: "14px",
                }}
              />

              <button
                onClick={() => {
                  setFilters({ type: "", startDate: "", endDate: "" });
                  setCurrentPage(1);
                }}
                style={{
                  padding: "4px 8px",
                  borderRadius: "4px",
                  border: "1px solid #ddd",
                  backgroundColor: "#fff",
                  color: "#000",
                  cursor: "pointer",
                  fontSize: "14px",
                }}
              >
                Clear Filters
              </button>
            </div>

            {/* Results */}
            {searchResults && (
              <div style={{ marginTop: "1.5rem" }}>
                <p style={{ color: "#000", fontSize: "14px" }}>
                  Found <strong>{searchResults.total}</strong> document(s) for{" "}
                  <em>{searchResults.query}</em>
                </p>
                {searchResults.results.length === 0 ? (
                  <p style={{ color: "#666", fontSize: "14px" }}>
                    No results found.
                  </p>
                ) : (
                  searchResults.results.map((doc) => (
                    <div
                      key={doc._id}
                      style={{
                        marginTop: "1.5rem",
                        padding: "1rem",
                        border: "1px solid #eee",
                        borderRadius: "6px",
                        backgroundColor: "#fff",
                        boxShadow: "0 1px 4px rgba(0,0,0,0.1)",
                        transition: "box-shadow 0.3s ease",
                      }}
                    >
                      <h3 style={{ color: "#000", fontSize: "16px" }}>
                        📂 {doc.originalName}
                      </h3>
                      {doc.pages.map((page) => {
                        const isLowConfidence = page.confidence < 80;
                        return (
                          <div
                            key={page.pageNumber}
                            style={{ marginTop: "1rem" }}
                          >
                            <div
                              style={{
                                display: "flex",
                                gap: "1.5rem",
                                alignItems: "flex-start",
                              }}
                            >
                              <img
                                src={`http://localhost:5000/uploads/${page.imageUrl}`}
                                alt={`Page ${page.pageNumber}`}
                                style={{
                                  width: "180px",
                                  height: "auto",
                                  border: "1px solid #ddd",
                                  borderRadius: "4px",
                                  objectFit: "contain",
                                }}
                              />
                              <div style={{ width: "100%" }}>
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                  }}
                                >
                                  <em
                                    style={{ color: "#555", fontSize: "14px" }}
                                  >
                                    📄 Page {page.pageNumber} (Confidence:{" "}
                                    {page.confidence?.toFixed(2)}%)
                                  </em>
                                  {isLowConfidence && (
                                    <button
                                      onClick={() =>
                                        handleReOCR(doc._id, page.pageNumber)
                                      }
                                      style={{
                                        padding: "4px 8px",
                                        fontSize: "12px",
                                        backgroundColor: "#ffeb3b",
                                        border: "none",
                                        borderRadius: "4px",
                                        cursor: "pointer",
                                        fontWeight: "500",
                                      }}
                                    >
                                      Re-OCR
                                    </button>
                                  )}
                                </div>
                                <div
                                  style={{
                                    marginTop: "0.75rem",
                                    padding: "0.75rem",
                                    backgroundColor: "#fff",
                                    border: "1px solid #eee",
                                    borderRadius: "4px",
                                    lineHeight: 1.5,
                                    color: "#000",
                                    fontSize: "14px",
                                  }}
                                  dangerouslySetInnerHTML={{
                                    __html: page.highlightedText,
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Pagination */}
            {searchResults && searchResults.totalPages > 1 && (
              <div style={{ marginTop: "1rem", textAlign: "center" }}>
                <button
                  onClick={() =>
                    setCurrentPage((prev) => Math.max(1, prev - 1))
                  }
                  disabled={currentPage === 1}
                  style={{
                    margin: "0 5px",
                    padding: "4px 8px",
                    borderRadius: "4px",
                    border: "1px solid #ddd",
                    backgroundColor: "#fff",
                    color: "#000",
                    cursor: currentPage === 1 ? "not-allowed" : "pointer",
                    fontSize: "14px",
                  }}
                >
                  Prev
                </button>

                <span
                  style={{ margin: "0 10px", color: "#000", fontSize: "14px" }}
                >
                  Page {currentPage} of {searchResults.totalPages}
                </span>

                <button
                  onClick={() =>
                    setCurrentPage((prev) =>
                      Math.min(searchResults.totalPages, prev + 1)
                    )
                  }
                  disabled={currentPage === searchResults.totalPages}
                  style={{
                    margin: "0 5px",
                    padding: "4px 8px",
                    borderRadius: "4px",
                    border: "1px solid #ddd",
                    backgroundColor: "#fff",
                    color: "#000",
                    cursor:
                      currentPage === searchResults.totalPages
                        ? "not-allowed"
                        : "pointer",
                    fontSize: "14px",
                  }}
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
