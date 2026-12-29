import React, { useEffect } from "react";

// Shared bottom-sheet shell for vendor/performer profiles — every category
// (GigPro and the generic vendor branches in VendorDetails.jsx both use this)
// opens as a popup over whatever triggered it instead of a bare full page,
// while /vendor/:id stays a real, deep-linkable route rendering the same
// popup pre-opened.
export default function ProfilePopup({ onClose, children }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 20000, background: "rgba(10,4,0,0.55)", backdropFilter: "blur(3px)" }}
    >
      <div onClick={(e) => e.stopPropagation()} className="profile-popup-sheet">
        <button
          onClick={onClose}
          aria-label="Close"
          title="Close"
          style={{
            position: "fixed", top: "calc(14px + env(safe-area-inset-top, 0px))", right: 14, zIndex: 20001,
            width: 38, height: 38, borderRadius: "50%", border: "none",
            background: "rgba(20,10,4,0.6)", backdropFilter: "blur(10px)", color: "#fff",
            fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center",
            cursor: "pointer", fontFamily: "'Outfit',sans-serif",
          }}
        >
          ✕
        </button>
        {children}
      </div>
      <style>{`
        @keyframes ppu-mobile { from { transform: translateY(100%); } to { transform: translateY(0); } }
        @keyframes ppu-desktop { from { opacity: 0; transform: translate(-50%, 24px); } to { opacity: 1; transform: translate(-50%, 0); } }
        .profile-popup-sheet {
          position: absolute; inset: 0; overflow-y: auto; -webkit-overflow-scrolling: touch;
          background: #F8F4EF;
          animation: ppu-mobile 0.28s cubic-bezier(0.4,0,0.2,1) both;
        }
        @media (min-width: 900px) {
          .profile-popup-sheet {
            position: fixed; top: 4vh; left: 50%; right: auto; bottom: auto; inset: auto;
            width: min(92vw, 1100px); height: 92vh; border-radius: 20px;
            box-shadow: 0 32px 90px rgba(10,4,0,0.35);
            animation: ppu-desktop 0.28s cubic-bezier(0.4,0,0.2,1) both;
          }
        }
      `}</style>
    </div>
  );
}
