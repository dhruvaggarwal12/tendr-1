import { useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Capacitor } from "@capacitor/core";

const BASE_URL = import.meta.env.VITE_BASE_URL;
const authHeaders = (token) => ({ "Content-Type": "application/json", Authorization: `Bearer ${token}` });

// The real ₹399 Razorpay checkout that unlocks a vendor's full dashboard for
// 30 days (not permanent — planPaidUntil is what actually gates access;
// paying again anytime, including after it lapses, just resets it to another
// 30 days from that moment). Shared between the dashboard's own Bank tab and
// the profile-only gate shown before a vendor has full access (plan upgrade
// behaves identically from either place).
export default function useVendorPlanUpgrade() {
  const { user, token } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const [upgrading, setUpgrading] = useState(false);
  const [upgradeError, setUpgradeError] = useState("");

  const handleUpgradePlan = async () => {
    setUpgradeError("");
    // Apple disallows a paid-upgrade checkout inside the app binary itself
    // (Guideline 3.1.1) unless it goes through StoreKit/IAP — send the vendor to
    // this same page in Safari instead of opening Razorpay in the wrapped webview.
    if (Capacitor.getPlatform() === "ios") {
      window.open(window.location.href, "_blank", "noopener");
      return;
    }
    setUpgrading(true);
    try {
      const orderRes = await fetch(`${BASE_URL}/vendor-plan/create-order`, {
        method: "POST", headers: authHeaders(token),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) throw new Error(orderData.error || "Could not start checkout");

      const options = {
        key: orderData.razorpayKey,
        amount: orderData.amount * 100,
        currency: "INR",
        name: "Tendr",
        description: "Tendr Business Dashboard — 30-Day Unlock",
        order_id: orderData.orderId,
        handler: async (response) => {
          try {
            const verifyRes = await fetch(`${BASE_URL}/vendor-plan/verify`, {
              method: "POST", headers: authHeaders(token),
              body: JSON.stringify({
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || verifyData.plan !== "paid") throw new Error(verifyData.error || "Payment could not be verified");
            const updatedUser = { ...user, plan: "paid", planPaidUntil: verifyData.planPaidUntil };
            localStorage.setItem("tendr_user", JSON.stringify(updatedUser));
            dispatch({ type: "auth/login/fulfilled", payload: { consumer: updatedUser, token } });
          } catch (e) {
            setUpgradeError(e.message || "Payment verification failed — contact support if you were charged.");
          } finally {
            setUpgrading(false);
          }
        },
        modal: { ondismiss: () => setUpgrading(false) },
        theme: { color: "#C47A2E" },
      };
      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (e) {
      setUpgradeError(e.message || "Something went wrong. Please try again.");
      setUpgrading(false);
    }
  };

  return { handleUpgradePlan, upgrading, upgradeError };
}
