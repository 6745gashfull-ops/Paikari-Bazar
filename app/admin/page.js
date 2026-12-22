import { AdminDashboardClient } from '@/components/AdminDashboardClient';
import { getSiteSettings } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const settings = await getSiteSettings();
  return {
    title: `অ্যাডমিন প্যানেল — ${settings?.site_name || 'পাইকারি বাজার'}`,
    description: 'পণ্য, ক্যাটাগরি, অর্ডার এবং ওয়েবসাইট সেটিংস পরিচালনা করুন।',
    robots: { index: false, follow: false },
  };
}

export default async function AdminPage() {
  const settings = await getSiteSettings();
  return <AdminDashboardClient initialSettings={settings} />;
}
