
import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./firebase";
import Auth from "./pages/Auth";
import "./App.css";
import Dashboard from "./components/Dashboard";

function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [page, setPage] = useState("home");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setChecking(false);
    });

    return unsubscribe;
  }, []);

  const handleLogout = async () => {
    await signOut(auth);
    setPage("home");
  };

  if (checking) {
    return <div className="loading-screen">Loading SmartTrolley...</div>;
  }

   if (user) {
  return <Dashboard user={user} />;
}

  if (page === "login" || page === "register") {
    return <Auth mode={page} onSwitch={setPage} />;
  }

  return (
    <div className="app">
      <nav className="navbar">
        <div className="logo">🛒 SmartTrolley</div>

        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#features">Features</a>
          <a href="#about">About</a>
        </div>

        <div className="nav-buttons">
          <button className="login-btn" onClick={() => setPage("login")}>
            Login
          </button>
          <button className="register-btn" onClick={() => setPage("register")}>
            Register
          </button>
        </div>
      </nav>

      <main>
        <section className="hero" id="home">
          <div className="hero-content">
            <span className="tagline">THE FUTURE OF SMART SHOPPING</span>
            <h1>Shopping Made <span>Smarter & Easier.</span></h1>
            <p>
              Experience a smarter way to shop with instant product scanning,
              automated billing and intelligent anti-theft verification.
            </p>

            <div className="hero-buttons">
              <button className="start-btn" onClick={() => setPage("login")}>
                Start Shopping →
              </button>
              <button
                className="learn-btn"
                onClick={() => document.getElementById("features")?.scrollIntoView({ behavior: "smooth" })}
              >
                Explore Features
              </button>
            </div>

            <div className="highlights">
              <div><strong>Smart</strong><small>Product Scanning</small></div>
              <div><strong>Instant</strong><small>Automated Billing</small></div>
              <div><strong>Secure</strong><small>RFID Verification</small></div>
            </div>
          </div>

          <div className="hero-visual">
            <div className="cart-icon">🛒</div>
            <h2>Your Smart Shopping Companion</h2>
            <p>Scan. Shop. Verify. Checkout.</p>
            <div className="visual-card">✓ Smart product verification</div>
            <div className="visual-card">✓ Real-time bill calculation</div>
            <div className="visual-card">✓ Secure shopping experience</div>
          </div>
        </section>

        <section className="features" id="features">
          <div className="section-heading">
            <span>WHY SMART TROLLEY?</span>
            <h2>Everything you need for smarter shopping</h2>
          </div>

          <div className="feature-grid">
            <article className="feature-card">
              <div className="feature-icon">📱</div>
              <h3>Smart Scanning</h3>
              <p>Scan product barcodes using your smartphone.</p>
            </article>
            <article className="feature-card">
              <div className="feature-icon">🧾</div>
              <h3>Instant Billing</h3>
              <p>Automatically calculate your shopping total.</p>
            </article>
            <article className="feature-card">
              <div className="feature-icon">🛡️</div>
              <h3>Anti-Theft Security</h3>
              <p>RFID and weight verification help identify mismatches.</p>
            </article>
          </div>
        </section>
      </main>

      <footer id="about">
        © 2026 SmartTrolley | Smart Shopping, Simplified.
      </footer>
    </div>
  );
}

export default App;
