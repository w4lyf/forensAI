import { useState, useEffect } from "react";
import axios from "axios";
import { Loader2 } from "lucide-react"; // Using Lucide for the spinner
import bgImage from "./assets/crime-bg-1.jpeg";
import logo from "./assets/logo.png";

const API = "http://localhost:8000";

export default function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [message, setMessage] = useState("");
  
  // UI States
  const [isLoading, setIsLoading] = useState(false);
  const [focusedInput, setFocusedInput] = useState(null);

  // System info state
  const [systemInfo, setSystemInfo] = useState({
    mac: "Fetching...",
    ip: "Fetching...",
  });

  // Fetch IP + device info
  useEffect(() => {
    const fetchSystemInfo = async () => {
      try {
        const res = await axios.get("http://localhost:8000/system-info");
        setSystemInfo({
          ip: res.data.ip,
          mac: res.data.mac,
        });
      } catch {
        setSystemInfo({
          ip: "Unknown",
          mac: "Unknown",
        });
      }
    };
    fetchSystemInfo();
  }, []);

  // Email Validation Helper
  const isValidEmail = (email) => {
    return /\S+@\S+\.\S+/.test(email);
  };

  // Send OTP
  const sendOtp = async () => {
    setMessage(""); // Clear errors
    
    if (!email) {
      setMessage("Please enter email");
      return;
    }
    if (!isValidEmail(email)) {
        setMessage("Invalid email format");
        return;
    }

    setIsLoading(true);
    try {
      const res = await axios.post(`${API}/send-otp`, { email });
      if (res.data.status === "OTP sent") {
        setOtpSent(true);
        setMessage("OTP sent. Check your inbox (or console).");
      }
    } catch (err) {
      setMessage(err.response?.data?.message || "Access denied");
    } finally {
        setIsLoading(false);
    }
  };

  // Verify OTP
  const verifyOtp = async () => {
    if (!otp) return;
    
    setIsLoading(true);
    setMessage("");
    
    try {
      const res = await axios.post(`${API}/verify-otp`, {
        email,
        otp,
      });

      if (res.data.status === "Login success") {
        onLogin();
      } else {
        setMessage("Invalid OTP");
      }
    } catch {
      setMessage("Verification failed");
    } finally {
        setIsLoading(false);
    }
  };

  // Handle Enter Key
  const handleKeyDown = (e, action) => {
      if (e.key === 'Enter') action();
  };

  return (
    <div style={{ display: "flex", height: "100vh", width: "100%" }}>
      {/* LEFT SIDE */}
      <div
        style={{
          flex: 1,
          backgroundImage: `url(${bgImage})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          position: "relative",
          color: "white",
        }}
      >
        {/* Dark overlay */}
        <div
          style={{
            position: "absolute",
            height: "100%",
            width: "100%",
            background: "rgba(0,0,0,0.6)", // Darker for better text contrast
          }}
        />

        {/* System Info Panel */}
        <div
          style={{
            position: "absolute",
            bottom: 60,
            left: 60,
            maxWidth: 450,
          }}
        >
          <h1 style={{ fontSize: 42, marginBottom: 12, fontWeight: '800', letterSpacing: '-1px' }}>ForensAI</h1>

          <p style={{ color: "#ccc", marginBottom: 24, fontSize: 15, lineHeight: 1.6 }}>
            System hardware verification enabled. <br/>
            Any mismatch in registered device details will result in immediate access denial.
          </p>

          <div style={{ 
              background: "rgba(0,0,0,0.4)", 
              padding: "16px", 
              borderRadius: "12px",
              backdropFilter: "blur(4px)",
              border: "1px solid rgba(255,255,255,0.1)"
          }}>
            <div style={{ marginBottom: 4, fontFamily: 'monospace', color: '#88aaff' }}>
              <strong>IP_ADDR :</strong> {systemInfo.ip}
            </div>
            <div style={{ fontFamily: 'monospace', color: '#88aaff' }}>
              <strong>MAC_ID :</strong> {systemInfo.mac}
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT SIDE */}
      <div
        style={{
          width: "450px", // Slightly wider for comfort
          background: "#0a0a0a", // Deep black/grey
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          color: "white",
          borderLeft: "1px solid #222"
        }}
      >
        <div style={{ width: "320px", display: 'flex', flexDirection: 'column' }}>
          
          {/* LOGO - Fixed: No ugly grey box */}
          <div style={{ marginBottom: 30, textAlign: 'center' }}>
            <img
              src={logo}
              alt="ForensAI"
              style={{
                height: 50, // Controlled height, let width adjust
                objectFit: 'contain',
                filter: "brightness(1.2)", // Make it pop slightly on dark bg
              }}
            />
          </div>

          <div style={{ textAlign: 'left', marginBottom: 24 }}>
            <h2 style={{ fontSize: 24, fontWeight: '600', marginBottom: 6 }}>Welcome Back</h2>
            <p style={{ color: "#666", fontSize: 14 }}>
              Please enter your credentials to access the terminal.
            </p>
          </div>

          {/* Email Input */}
          <div style={{ marginBottom: 16 }}>
            <input
              type="email"
              placeholder="name@agency.gov"
              value={email}
              disabled={otpSent || isLoading}
              onChange={(e) => setEmail(e.target.value)}
              onFocus={() => setFocusedInput('email')}
              onBlur={() => setFocusedInput(null)}
              onKeyDown={(e) => handleKeyDown(e, sendOtp)}
              style={{
                  ...baseInputStyle,
                  borderColor: focusedInput === 'email' ? '#2f5fd7' : '#333',
                  opacity: otpSent ? 0.5 : 1
              }}
            />
          </div>

          {/* SEND OTP BUTTON */}
          {!otpSent && (
            <button 
                style={{
                    ...baseButtonStyle,
                    background: isLoading ? "#1a3a7a" : "#2f5fd7",
                    cursor: isLoading ? "not-allowed" : "pointer"
                }} 
                onClick={sendOtp}
                disabled={isLoading}
            >
              {isLoading ? (
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                      <Loader2 className="animate-spin" size={18} /> Sending...
                  </span>
              ) : "Send Access Code"}
            </button>
          )}

          {/* OTP Input Section - Animate in simply by conditional rendering */}
          {otpSent && (
            <div style={{ animation: "fadeIn 0.5s ease-out" }}>
              <div style={{ marginBottom: 16 }}>
                  <input
                    placeholder="Enter 6-digit Code"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    onFocus={() => setFocusedInput('otp')}
                    onBlur={() => setFocusedInput(null)}
                    onKeyDown={(e) => handleKeyDown(e, verifyOtp)}
                    maxLength={6}
                    style={{
                        ...baseInputStyle,
                        borderColor: focusedInput === 'otp' ? '#2f5fd7' : '#333',
                        letterSpacing: '4px', // Spacing for OTP looks pro
                        textAlign: 'center',
                        fontSize: '18px',
                        fontWeight: 'bold'
                    }}
                  />
              </div>

              <button 
                  style={{
                    ...baseButtonStyle,
                    background: isLoading ? "#1a3a7a" : "#2f5fd7",
                    cursor: isLoading ? "not-allowed" : "pointer"
                  }} 
                  onClick={verifyOtp}
                  disabled={isLoading}
              >
                 {isLoading ? (
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                      <Loader2 className="animate-spin" size={18} /> Verifying...
                  </span>
                 ) : "Verify & Login"}
              </button>
              
              <button 
                onClick={() => { setOtpSent(false); setMessage(""); }}
                style={{ background: 'none', border: 'none', color: '#444', marginTop: 12, fontSize: 12, cursor: 'pointer', width: '100%' }}
              >
                  Change Email?
              </button>
            </div>
          )}

          {/* Error Message */}
          <div style={{ height: 24, marginTop: 12, textAlign: 'center' }}>
            {message && (
                <p style={{ color: message.includes("sent") ? "#4ade80" : "#ef4444", fontSize: 13, fontWeight: '500' }}>
                    {message}
                </p>
            )}
          </div>

        </div>
      </div>
      
      {/* Simple CSS for the spinner rotation */}
      <style>{`
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        .animate-spin { animation: spin 1s linear infinite; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
    </div>
  );
}

// --- SHARED STYLES ---

const baseInputStyle = {
  width: "100%",
  padding: "14px",
  borderRadius: "8px", // Rounder
  border: "1px solid #333",
  background: "#161616",
  color: "#fff",
  outline: "none",
  transition: "border-color 0.2s ease",
  fontSize: "14px"
};

const baseButtonStyle = {
  width: "100%",
  padding: "14px",
  color: "white",
  border: "none",
  borderRadius: "8px", // Rounder
  fontWeight: "600",
  fontSize: "14px",
  transition: "background 0.2s ease"
};