import { lazy, Suspense } from 'react';
import { useSelector } from 'react-redux';
import { hasFullAccess } from '../../utils/vendorAccess';
import ProfileOnlyGate from './ProfileOnlyGate';

const VendorDashboard = lazy(() => import('./Dashboard'));

// Dashboard is only ready for artist/performer vendor types right now —
// these 5 categories get the profile-only screen permanently (no trial, no
// ₹399 unlock — there's nothing to unlock since their dashboard isn't built),
// regardless of plan/trial state, until their version is built.
const DISABLED_SERVICE_TYPES = ['Decorator', 'Caterer', 'Photographer', 'DJ Setup', 'Videographer'];

export default function VendorDashboardGate() {
  const { user } = useSelector((s) => s.auth);

  if (DISABLED_SERVICE_TYPES.includes(user?.serviceType)) {
    return (
      <ProfileOnlyGate
        comingSoonNotice={`We're still finishing the full dashboard experience for ${user?.serviceType ? `${user.serviceType.toLowerCase()} vendors` : 'this category'} — for now, you can keep your profile up to date here. It'll be ready soon.`}
      />
    );
  }

  // No active trial and no active paid window — profile editing only, until
  // they unlock the real dashboard (14-day trial, or ₹399 for 30 days,
  // renewable anytime it runs out).
  if (!hasFullAccess(user)) {
    return <ProfileOnlyGate />;
  }

  return (
    <Suspense fallback={null}>
      <VendorDashboard />
    </Suspense>
  );
}
