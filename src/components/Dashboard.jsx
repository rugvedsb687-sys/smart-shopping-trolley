
import { useEffect, useRef, useState } from "react";
import {
  Html5Qrcode,
  Html5QrcodeSupportedFormats,
} from "html5-qrcode";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import {
  getTrolley,
  connectTrolley,
  getProductByBarcode,
  getProductByRFID,
  listenForHardwareEvents,
} from "../services/trolleyService";

function Dashboard({ user }) {
  const [activeTab, setActiveTab] = useState("home");

  // Trolley QR scanner
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannedCode, setScannedCode] = useState("");
  const [scanError, setScanError] = useState("");

  const [trolleyId, setTrolleyId] = useState("");
  const [trolleyResult, setTrolleyResult] = useState(null);
  const [trolleyLookupLoading, setTrolleyLookupLoading] = useState(false);
  const [trolleyConnectMessage, setTrolleyConnectMessage] = useState("");
  const [trolleyConnectLoading, setTrolleyConnectLoading] = useState(false);

  // Product barcode scanner
  const [productScannerOpen, setProductScannerOpen] = useState(false);
  const [scannedBarcode, setScannedBarcode] = useState("");
  const [productResult, setProductResult] = useState(null);
  const [productLoading, setProductLoading] = useState(false);
  const [productMessage, setProductMessage] = useState("");

  // Cart and account
  const [cart, setCart] = useState([]);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const scannerRef = useRef(null);
  const productScannerRef = useRef(null);

  const total = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const itemCount = cart.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

const triggerHaptic = (type = "success") => {
  if (!("vibrate" in navigator)) return;

  if (type === "success") {
    navigator.vibrate([30, 40, 30]);
  } else if (type === "warning") {
    navigator.vibrate([100, 50, 100]);
  } else {
    navigator.vibrate(20);
  }
};


  // TROLLEY QR CAMERA
  useEffect(() => {
    if (!scannerOpen) return;

    let disposed = false;

    const scanner = new Html5Qrcode("trolley-qr-reader");
    scannerRef.current = scanner;

    const startCamera = async () => {
      try {
        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 230, height: 230 },
            aspectRatio: 1,
          },
          (decodedText) => {
            if (disposed) return;

            const code = decodedText.trim();
            if (!code) return;

            disposed = true;
            setScanError("");
            setTrolleyResult(null);
            setScannedCode(code);
            setScannerOpen(false);
          },
          () => {}
        );

        if (disposed && scanner.isScanning) {
          await scanner.stop();
          scanner.clear();
        }
      } catch (error) {
        if (!disposed) {
          console.error("Trolley scanner error:", error);
          setScanError(
            "Camera unavailable. Please allow camera permission and try again."
          );
        }
      }
    };

    startCamera();

    return () => {
      disposed = true;

      const cleanup = async () => {
        try {
          if (scanner.isScanning) {
            await scanner.stop();
          }
        } catch (error) {
          console.warn("Trolley scanner stop:", error);
        }

        try {
          scanner.clear();
        } catch (error) {
          console.warn("Trolley scanner cleanup:", error);
        }

        if (scannerRef.current === scanner) {
          scannerRef.current = null;
        }
      };

      cleanup();
    };
  }, [scannerOpen]);

  // LOOK UP TROLLEY IN FIREBASE
  useEffect(() => {
    if (!scannedCode) return;

    let cancelled = false;

    const lookupTrolley = async () => {
      setTrolleyLookupLoading(true);
      setTrolleyResult(null);

      try {
        const result = await getTrolley(scannedCode);

        if (!cancelled) {
          setTrolleyResult(result);
        }
      } catch (error) {
        console.error("Trolley lookup error:", error);

        if (!cancelled) {
          setTrolleyResult({
            success: false,
            message: "Unable to connect to the trolley database.",
          });
        }
      } finally {
        if (!cancelled) {
          setTrolleyLookupLoading(false);
        }
      }
    };

    lookupTrolley();

    return () => {
      cancelled = true;
    };
  }, [scannedCode]);

  // PRODUCT BARCODE CAMERA
  useEffect(() => {
    if (!productScannerOpen) return;

    let disposed = false;

    const scanner = new Html5Qrcode("product-barcode-reader", {
      formatsToSupport: [
        Html5QrcodeSupportedFormats.EAN_13,
        Html5QrcodeSupportedFormats.EAN_8,
        Html5QrcodeSupportedFormats.UPC_A,
        Html5QrcodeSupportedFormats.UPC_E,
        Html5QrcodeSupportedFormats.CODE_128,
        Html5QrcodeSupportedFormats.CODE_39,
      ],
    });

    productScannerRef.current = scanner;

    const startCamera = async () => {
      try {
        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 280, height: 150 },
            aspectRatio: 1.5,
          },
          (decodedText) => {
            if (disposed) return;

            const barcode = decodedText.trim();
            if (!barcode) return;

            disposed = true;
            setScannedBarcode(barcode);
            setProductResult(null);
            setProductMessage("");
            setProductScannerOpen(false);
          },
          () => {}
        );

        if (disposed && scanner.isScanning) {
          await scanner.stop();
          scanner.clear();
        }
      } catch (error) {
        if (!disposed) {
          console.error("Product scanner error:", error);
          setProductMessage(
            "Camera unavailable. Please allow camera permission and try again."
          );
        }
      }
    };

    startCamera();

    return () => {
      disposed = true;

      const cleanup = async () => {
        try {
          if (scanner.isScanning) {
            await scanner.stop();
          }
        } catch (error) {
          console.warn("Product scanner stop:", error);
        }

        try {
          scanner.clear();
        } catch (error) {
          console.warn("Product scanner cleanup:", error);
        }

        if (productScannerRef.current === scanner) {
          productScannerRef.current = null;
        }
      };

      cleanup();
    };
  }, [productScannerOpen]);

  // LOOK UP PRODUCT IN FIREBASE
  useEffect(() => {
    if (!scannedBarcode) return;

    let cancelled = false;

    const lookupProduct = async () => {
      setProductLoading(true);
      setProductResult(null);
      setProductMessage("");

      try {
        const result = await getProductByBarcode(scannedBarcode);

        if (!cancelled) {
          setProductResult(result);

          if (!result.success) {
            setProductMessage(
              result.message || "Product not found in database."
            );
          }
        }
      } catch (error) {
        console.error("Product lookup error:", error);

        if (!cancelled) {
          setProductMessage(
            "Unable to retrieve product details. Please try again."
          );
        }
      } finally {
        if (!cancelled) {
          setProductLoading(false);
        }
      }
    };

    lookupProduct();

    return () => {
      cancelled = true;
    };
  }, [scannedBarcode]);


  // LISTEN FOR RFID HARDWARE EVENTS
  useEffect(() => {
    if (!trolleyId) return;

    const unsubscribe = listenForHardwareEvents(
      trolleyId,
      async (event) => {
        console.log("RFID EVENT:", event);

        if (event.type !== "RFID_SCAN" || !event.uid) {
          return;
        }

        const result = await getProductByRFID(event.uid);

        if (!result.success) {
          setProductMessage(result.message);
          triggerHaptic("warning");
          return;
        }

        const product = result.data;
        const barcode = product.barcode || product.id;
        const price = Number(product.price);

        if (!Number.isFinite(price)) {
          setProductMessage("Invalid product price.");
          return;
        }

        setCart((previous) => {
          const existing = previous.find(
            (item) => item.id === barcode
          );

          if (existing) {
            return previous.map((item) =>
              item.id === barcode
                ? { ...item, quantity: item.quantity + 1 }
                : item
            );
          }

          return [
            ...previous,
            {
              id: barcode,
              name: product.name,
              price,
              quantity: 1,
            },
          ];
        });

        setProductMessage(
          `${product.name} added through RFID!`
        );

        triggerHaptic("success");
      }
    );

    return () => unsubscribe();
  }, [trolleyId]);


  // LOGOUT
  const handleLogout = async () => {
    try {
      setLogoutError("");
      await signOut(auth);
    } catch (error) {
      console.error("Logout error:", error);
      setLogoutError("Unable to logout. Please try again.");
    }
  };

  // OPEN TROLLEY SCANNER
  const startScanner = () => {
    setScanError("");
    setScannedCode("");
    setTrolleyResult(null);
    setTrolleyConnectMessage("");
    setScannerOpen(true);
  };

  // CLOSE TROLLEY SCANNER
  const closeScanner = () => {
    setScannerOpen(false);
  };

  // CLOSE TROLLEY RESULT
  const closeScanResult = () => {
    setScannedCode("");
    setTrolleyResult(null);
    setTrolleyLookupLoading(false);
    setTrolleyConnectMessage("");
  };

  // CONNECT TROLLEY
  const handleConnectTrolley = async () => {
    if (!scannedCode) return;

    setTrolleyConnectLoading(true);
    setTrolleyConnectMessage("");

    try {
      const result = await connectTrolley(scannedCode);

      if (result.success) {
        setTrolleyId(scannedCode);

        setTrolleyResult((previous) => ({
          ...previous,
          success: true,
          data: {
            ...previous.data,
            customerId: auth.currentUser.uid,
            status: "in-use",
          },
        }));

        setTrolleyConnectMessage("Trolley connected successfully!");
      } else {
        setTrolleyConnectMessage(
          result.message || "Unable to connect trolley."
        );
      }
    } catch (error) {
      console.error("Trolley connection error:", error);
      setTrolleyConnectMessage(
        "Something went wrong. Please try again."
      );
    } finally {
      setTrolleyConnectLoading(false);
    }
  };

  // OPEN PRODUCT SCANNER
  const startProductScanner = () => {
    setScannedBarcode("");
    setProductResult(null);
    setProductMessage("");
    setProductScannerOpen(true);
  };

  // ADD SCANNED PRODUCT TO CART
  const addScannedProduct = () => {
    if (!productResult?.success || !productResult.data) return;

    const product = productResult.data;
    const barcode = product.barcode || scannedBarcode;
    const price = Number(product.price);

    if (!Number.isFinite(price)) {
      setProductMessage("This product has an invalid price.");
      return;
    }

    setCart((previous) => {
      const existing = previous.find((item) => item.id === barcode);

      if (existing) {
        return previous.map((item) =>
          item.id === barcode
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [
        ...previous,
        {
          id: barcode,
          name: product.name,
          price,
          quantity: 1,
        },
      ];
    });

    setProductMessage(`${product.name} added to your cart!`);
    triggerHaptic("success");
  };
  

  // REMOVE PRODUCT FROM CART
  const removeProduct = (id) => {
    setCart((previous) =>
      previous.filter((item) => item.id !== id)
    );
    triggerHaptic("light");
  };

const increaseQuantity = (id) => {
  setCart((previous) =>
    previous.map((item) =>
      item.id === id
        ? { ...item, quantity: item.quantity + 1 }
        : item
    )
  );

  triggerHaptic("light");
};

const decreaseQuantity = (id) => {
  setCart((previous) =>
    previous
      .map((item) =>
        item.id === id
          ? { ...item, quantity: item.quantity - 1 }
          : item
      )
      .filter((item) => item.quantity > 0)
  );

  triggerHaptic("light");
};


  // ADD DEMO PRODUCT
  const addDemoProduct = () => {
    const product = {
      id: `demo-${Date.now()}`,
      name: "Demo Product",
      price: 50,
      quantity: 1,
    };

    setCart((previous) => [...previous, product]);
  };

  return (
    <div className="dashboard">

      {/* HEADER */}
      <header className="dashboard-header">
        <div className="dashboard-logo">
          🛒 SmartTrolley
        </div>

        <button className="logout-btn" onClick={handleLogout}>
          Logout
        </button>
      </header>

      {logoutError && (
        <p className="auth-error">{logoutError}</p>
      )}

      {/* MAIN CONTENT */}
      <main className="dashboard-main">

        {/* HOME */}
        {activeTab === "home" && (
          <>
            <section className="welcome-section">
              <p className="dashboard-greeting">
                YOUR SMART SHOPPING SPACE
              </p>

              <h1>
                Hello, {user?.displayName || "Customer"}! 👋
              </h1>

              <p>
                Ready for a smarter shopping experience?
              </p>
            </section>

            <section className="bill-card">
              <p>CURRENT SHOPPING BILL</p>
              <h2>₹{total.toFixed(2)}</h2>
              <span>{itemCount} items in cart</span>
            </section>

            {/* TROLLEY CONNECTION */}
            <section className="trolley-card">
              <div className="trolley-icon">🛒</div>

              <h2>
                {trolleyId ? "Trolley Scanned" : "Connect Your Trolley"}
              </h2>

              <p>
                {trolleyId
                  ? `Trolley ID: ${trolleyId}`
                  : "Scan the QR code attached to your physical trolley."}
              </p>

              <button
                className="primary-action"
                onClick={startScanner}
              >
                ▦ Scan Trolley QR
              </button>

              {trolleyId && (
                <p className="notice">
                  Trolley connection status is being managed through Firebase.
                </p>
              )}
            </section>

            {/* QUICK ACTIONS */}
            <section className="quick-actions">
              <h2>Quick Actions</h2>

              <div className="action-grid">
                <button onClick={() => setActiveTab("scan")}>
                  <span>▦</span>
                  <strong>Scan Products</strong>
                  <small>Find product details</small>
                </button>

                <button onClick={() => setActiveTab("cart")}>
                  <span>🛍️</span>
                  <strong>My Cart</strong>
                  <small>View your items</small>
                </button>

                <button onClick={() => setActiveTab("profile")}>
                  <span>👤</span>
                  <strong>My Profile</strong>
                  <small>Customer details</small>
                </button>

                <button onClick={startScanner}>
                  <span>📡</span>
                  <strong>Connect Trolley</strong>
                  <small>Scan trolley QR</small>
                </button>
              </div>
            </section>
          </>
        )}

        {/* PRODUCT SCANNING */}
        {activeTab === "scan" && (
          <section className="dashboard-section">
            <h1>Product Scanning</h1>

            <p>
              Scan a product barcode to find its details and add it to your cart.
            </p>

            <div className="empty-state">
              📦
            </div>

            <button
              className="primary-action"
              onClick={startProductScanner}
            >
              ▦ Scan Product Barcode
            </button>

            {productLoading && (
              <p className="notice">
                Searching for product in Firebase...
              </p>
            )}

            {productMessage && (
              <p className="notice">{productMessage}</p>
            )}
            {scannedBarcode && (
  <p className="notice">
    Scanned barcode: {scannedBarcode}
  </p>
)}

            {productResult?.success && productResult.data && (
              <div className="trolley-result">
                <h2>✓ Product Found!</h2>

                <p>
                  <strong>Name:</strong> {productResult.data.name}
                </p>

                <p>
                  <strong>Barcode:</strong> {scannedBarcode}
                </p>

                <p>
                  <strong>Price:</strong> ₹{productResult.data.price}
                </p>

                <p>
                  <strong>Weight:</strong> {productResult.data.weight} g
                </p>

                <p>
                  <strong>Category:</strong> {productResult.data.category}
                </p>

                <button
                  className="primary-action"
                  onClick={addScannedProduct}
                >
                  Add to Cart
                </button>
              </div>
            )}

            <p className="notice">
              Point your camera at the product's barcode.
            </p>

            <button
              className="secondary-action"
              onClick={addDemoProduct}
            >
              Add Demo Product – ₹50
            </button>
          </section>
        )}

        {/* CART */}
        {activeTab === "cart" && (
          <section className="dashboard-section">
            <h1>My Shopping Cart</h1>

            {cart.length === 0 ? (
              <div className="empty-state">
                <span>🛒</span>
                <p>Your cart is empty.</p>
              </div>
            ) : (
              cart.map((item) => (
                
<div className="cart-item" key={item.id}>
  <div>
    <strong>{item.name}</strong>
    <p>₹{item.price} each</p>

    <div className="quantity-controls">
      <button onClick={() => decreaseQuantity(item.id)}>
        −
      </button>

      <strong>{item.quantity}</strong>

      <button onClick={() => increaseQuantity(item.id)}>
        +
      </button>
    </div>
  </div>

  <div>
    <strong>
      ₹{(item.price * item.quantity).toFixed(2)}
    </strong>

    <button onClick={() => removeProduct(item.id)}>
      Remove
    </button>
  </div>
</div>

              ))
            )}

            <div className="cart-total">
              Total: ₹{total.toFixed(2)}
            </div>
            <button
  className="primary-action"
  onClick={() => {
    setPaymentConfirmed(false);
    setActiveTab("payment");
  }}
  disabled={cart.length === 0}
>
  Proceed to Checkout
</button>
          </section>
        )}

{/* PAYMENT SCREEN */}
{activeTab === "payment" && (
  <section className="dashboard-section">
    {!paymentConfirmed ? (
      <>
        <h1>Complete Your Payment</h1>
        <p>Scan this QR code using PhonePe or any UPI app.</p>

        <div className="payment-card">
          <h2>Amount to Pay</h2>
          <h1>₹{total.toFixed(2)}</h1>

          <img
            src="/images/smarttrolley-phonepe-qr.png"
            alt="PhonePe Payment QR"
            style={{
              width: "250px",
              maxWidth: "100%",
              display: "block",
              margin: "20px auto",
              borderRadius: "12px"
            }}
          />

          <p>Scan and pay using your UPI app.</p>

          <button
            className="primary-action"
            onClick={() => setPaymentConfirmed(true)}
          >
            I Have Paid
          </button>

          <button
            className="secondary-action"
            onClick={() => setActiveTab("cart")}
          >
            Back to Cart
          </button>
        </div>
      </>
    ) : (
      <>
        <h1>Payment Received! ✓</h1>
        <h2>Thank you for shopping with SmartTrolley!</h2>

        <div className="payment-card">
          <h2>Final Bill</h2>

          {cart.map((item) => (
            <div className="cart-item" key={item.id}>
              <span>{item.name} × {item.quantity}</span>
              <strong>
                ₹{(item.price * item.quantity).toFixed(2)}
              </strong>
            </div>
          ))}

          <div className="cart-total">
            Total Paid: ₹{total.toFixed(2)}
          </div>
        </div>

        <button
          className="primary-action"
          onClick={() => {
            setCart([]);
            setPaymentConfirmed(false);
            setActiveTab("home");
          }}
        >
          Finish Shopping
        </button>
      </>
    )}
  </section>
)}


        {/* PROFILE */}
        {activeTab === "profile" && (
          <section className="dashboard-section">
            <h1>My Profile</h1>

            <div className="profile-card">
              <div className="profile-avatar">👤</div>

              <h2>
                {user?.displayName || "Customer"}
              </h2>

              <p>{user?.email}</p>

              <p className="profile-status">
                Firebase authenticated
              </p>
            </div>
          </section>
        )}

      </main>

      {/* BOTTOM NAVIGATION */}
      <nav className="bottom-nav">
        <button
          className={activeTab === "home" ? "active" : ""}
          onClick={() => setActiveTab("home")}
        >
          <span>⌂</span>
          Home
        </button>

        <button
          className={activeTab === "scan" ? "active" : ""}
          onClick={() => setActiveTab("scan")}
        >
          <span>▦</span>
          Scan
        </button>

        <button
          className={activeTab === "cart" ? "active" : ""}
          onClick={() => setActiveTab("cart")}
        >
          <span>🛒</span>
          Cart
        </button>

        <button
          className={activeTab === "profile" ? "active" : ""}
          onClick={() => setActiveTab("profile")}
        >
          <span>👤</span>
          Profile
        </button>
      </nav>

      {/* TROLLEY QR CAMERA MODAL */}
      {scannerOpen && (
        <div className="scanner-overlay">
          <div className="scanner-modal">
            <h2>Scan Trolley QR</h2>

            <p>
              Position the trolley QR code inside the camera frame.
            </p>

            <div
              id="trolley-qr-reader"
              style={{
                width: "100%",
                minHeight: "280px",
                overflow: "hidden",
              }}
            />

            {scanError && (
              <p className="auth-error">{scanError}</p>
            )}

            <button
              className="secondary-action"
              onClick={closeScanner}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* TROLLEY SCAN RESULT MODAL */}
      {scannedCode && (
        <div className="scanner-overlay">
          <div className="scanner-modal">
            <h2>QR Code Detected! ✓</h2>

            <p>Scanned QR content:</p>

            <div className="scanned-value">
              {scannedCode}
            </div>

            {trolleyLookupLoading && (
              <p className="notice">
                Checking trolley in Firebase...
              </p>
            )}

            {!trolleyLookupLoading && trolleyResult && (
              <div className="trolley-result">
                {trolleyResult.success ? (
                  <>
                    <h3>✓ Trolley Found!</h3>

                    <p>
                      <strong>Trolley ID:</strong>{" "}
                      {trolleyResult.data.trolleyId}
                    </p>

                    <p>
                      <strong>Status:</strong>{" "}
                      {trolleyResult.data.status}
                    </p>

                    <p>
                      <strong>Hardware:</strong>{" "}
                      {trolleyResult.data.hardwareStatus}
                    </p>

                    <p>
                      <strong>Customer:</strong>{" "}
                      {trolleyResult.data.customerId || "Not assigned"}
                    </p>
                  </>
                ) : (
                  <p className="auth-error">
                    {trolleyResult.message || "Trolley not found."}
                  </p>
                )}
              </div>
            )}

            <button
              className="primary-action"
              onClick={handleConnectTrolley}
              disabled={
                trolleyLookupLoading ||
                trolleyConnectLoading ||
                !trolleyResult?.success ||
                trolleyId === scannedCode
              }
            >
              {trolleyConnectLoading
                ? "Connecting..."
                : trolleyId === scannedCode
                ? "Trolley Connected ✓"
                : "Connect This Trolley"}
            </button>

            {trolleyConnectMessage && (
              <p className="notice">{trolleyConnectMessage}</p>
            )}

            <button
              className="secondary-action"
              onClick={closeScanResult}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* PRODUCT BARCODE CAMERA MODAL */}
      {productScannerOpen && (
        <div className="scanner-overlay">
          <div className="scanner-modal">
            <h2>Scan Product Barcode</h2>

            <p>
              Position the product barcode inside the camera frame.
            </p>

            <div
              id="product-barcode-reader"
              style={{
                width: "100%",
                minHeight: "280px",
                overflow: "hidden",
              }}
            />

            <button
              className="secondary-action"
              onClick={() => setProductScannerOpen(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

export default Dashboard;
