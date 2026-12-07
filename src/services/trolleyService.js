
import {
  doc,
  getDoc,
  getDocs,
  query,
  where,
  limit,
  runTransaction,
  collection,
  addDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";

import { db, auth } from "../firebase";

// Find trolley
// DEMO MODE: Allow any non-empty trolley QR code
export const getTrolley = async (trolleyId) => {
  if (!trolleyId || !trolleyId.trim()) {
    return {
      success: false,
      message: "Invalid trolley QR code."
    };
  }

  return {
    success: true,
    data: {
      trolleyId: trolleyId.trim(),
      status: "available",
      hardwareStatus: "demo",
    }
  };
};

// Connect trolley to customer (software-only mode)


// DEMO MODE: Connect without checking Firebase availability
export const connectTrolley = async (trolleyId) => {
  if (!trolleyId || !trolleyId.trim()) {
    return {
      success: false,
      message: "Invalid trolley QR code."
    };
  }

  return {
    success: true,
    message: "Trolley connected successfully!",
    data: {
      trolleyId: trolleyId.trim(),
      status: "in-use",
      hardwareStatus: "demo"
    }
  };
};


// Find product using RFID UID
export const getProductByRFID = async (rfidUid) => {
  try {
    const uid = String(rfidUid)
      .replace(/\s+/g, "")
      .toUpperCase();

    // Find RFID tag document
    const tagRef = doc(db, "rfidTags", uid);
    const tagSnap = await getDoc(tagRef);

    if (!tagSnap.exists()) {
      return {
        success: false,
        message: "RFID tag not registered."
      };
    }

    const tagData = tagSnap.data();

    if (tagData.active !== true) {
      return {
        success: false,
        message: "RFID tag is inactive."
      };
    }

    // Find matching product using barcode
    const barcode = String(tagData.barcode);

    const productRef = doc(db, "products", barcode);
    const productSnap = await getDoc(productRef);

    if (!productSnap.exists()) {
      return {
        success: false,
        message: "Product not found."
      };
    }

    return {
      success: true,
      data: {
        id: productSnap.id,
        ...productSnap.data()
      }
    };

  } catch (error) {
    console.error("RFID product lookup:", error);

    return {
      success: false,
      message: error.message
    };
  }
};



// Send RFID verification command to ESP32
export const requestRFIDVerification = async (trolleyId, product) => {
  const user = auth.currentUser;

  if (!user) throw new Error("Please log in first.");
  if (!trolleyId) throw new Error("Connect your trolley first.");

  const commandRef = await addDoc(
    collection(db, "trolleys", trolleyId, "commands"),
    {
      type: "VERIFY_PRODUCT",
      barcode: String(product.barcode),
      productName: String(product.name),
      expectedWeight: 0,
      status: "pending",
      createdAt: serverTimestamp(),
    }
  );

  return commandRef.id;
};

// Listen for ESP32 verification events
export const listenForHardwareEvents = (trolleyId, callback) => {
  return onSnapshot(
    collection(db, "trolleys", trolleyId, "events"),
    (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === "added") {
          callback({ id: change.doc.id, ...change.doc.data() });
        }
      });
    },
    (error) => console.error("Hardware event listener:", error)
  );
};

export const getProductByBarcode = async (barcode) => {
  try {
    const productRef = doc(db, "products", barcode);
    const productSnap = await getDoc(productRef);

    if (!productSnap.exists()) {
      return {
        success: false,
        message: "Product not found.",
      };
    }

    return {
      success: true,
      data: productSnap.data(),
    };

  } catch (error) {
    console.error("Product lookup error:", error);

    return {
      success: false,
      message: error.message || "Unable to fetch product.",
    };
  }
};
