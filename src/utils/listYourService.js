// Shared "List Your Service" / "Register as Vendor" entry-point logic, used by
// Navbar.jsx, MobileBottomNav.jsx and HamburgerNav.jsx so all three route the
// same way instead of always dropping back to the public /vendor/register form
// regardless of what's already true for the signed-in account.
export function goToListYourService(navigate, { user, token } = {}) {
  if (!token || !user) {
    // Declares intent up front so Auth.jsx's signup chooser doesn't ask again.
    navigate("/signup", { state: { intent: "vendor" } });
    return;
  }
  if (user.isAdmin) { navigate("/AdminDashboard"); return; }
  if (user.role === "coordinator") { navigate("/coordinator/dashboard"); return; }
  if (user.serviceType || user.role === "vendor") { navigate("/vendor/dashboard"); return; }
  // Plain personal account — may or may not have a professional side started
  // yet. ProfessionalAccount.jsx's own status check (pending/approved/none)
  // decides what happens next; autoStart=1 skips its "Get Started" click when
  // nothing's been started, since clicking here already declares intent.
  navigate("/account/professional?autoStart=1");
}
