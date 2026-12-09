import { Navigate } from "react-router-dom";

// The standalone vendor profile editor used to live on this page. Its content
// (About/Setlist/Packages/Bank tabs) has moved into the main vendor dashboard
// as the Portfolio/About/Packages/Reviews/Bank tabs, matching the structure of
// the customer-facing profile. This redirect keeps old links/bookmarks to
// /vendor/profile landing somewhere useful instead of a dead duplicate page.
export default function VendorProfile() {
  return <Navigate to="/vendor/dashboard" replace />;
}
