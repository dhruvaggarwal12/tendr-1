// Shared "List Your Service" / "Register as Vendor" / "Become a Coordinator"
// entry-point logic, used by Navbar.jsx, MobileBottomNav.jsx, HamburgerNav.jsx
// and CoordinatorLanding.jsx so every entry point routes the same way instead
// of always dropping back to a blank application form regardless of what's
// already true for the signed-in account (a pending application, or an
// already-approved one).
function goToProfessionalFlow(navigate, kind, { user, token } = {}) {
  if (!token || !user) {
    // Declares intent up front so Auth.jsx's signup chooser doesn't ask again,
    // and so logging in instead of signing up still lands on the right status
    // check afterward (see Auth.jsx's handleLoginSubmit).
    navigate("/signup", { state: { intent: kind } });
    return;
  }
  if (user.isAdmin) { navigate("/AdminDashboard"); return; }
  if (kind === "coordinator") {
    if (user.role === "coordinator") { navigate("/coordinator/dashboard"); return; }
  } else {
    if (user.serviceType || user.role === "vendor") { navigate("/vendor/dashboard"); return; }
  }
  // Plain personal account — may or may not have a professional side started
  // yet. ProfessionalAccount.jsx's own status check (pending/approved/none)
  // decides what happens next; autoStart=1 skips its "Get Started" click when
  // nothing's been started, since clicking here already declares intent.
  navigate("/account/professional?autoStart=1");
}

export function goToListYourService(navigate, opts) {
  return goToProfessionalFlow(navigate, "vendor", opts);
}

export function goToBecomeCoordinator(navigate, opts) {
  return goToProfessionalFlow(navigate, "coordinator", opts);
}
