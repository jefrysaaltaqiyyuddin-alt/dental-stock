import AppShell from '@/components/AppShell';
import type { Profile } from '@/types/database';

const DEFAULT_PROFILE: Profile = {
  id: 'public-admin',
  full_name: 'Administrator',
  email: 'admin@dentalstock.local',
  role: 'admin',
  created_at: '2026-01-01T00:00:00.000Z',
};

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShell profile={DEFAULT_PROFILE}>{children}</AppShell>;
}
