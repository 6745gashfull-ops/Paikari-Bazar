import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { getSiteSettings, updateFlashSaleSettings } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  const settings = await getSiteSettings();
  return NextResponse.json({
    flash_sale: {
      flash_sale_enabled: settings.flash_sale_enabled !== false,
      flash_sale_badge: settings.flash_sale_badge || 'ফ্ল্যাশ সেল',
      flash_sale_title: settings.flash_sale_title || '',
      flash_sale_subtitle: settings.flash_sale_subtitle || '',
      flash_sale_cta_label: settings.flash_sale_cta_label || '',
      flash_sale_cta_url: settings.flash_sale_cta_url || '',
      flash_sale_ends_at: settings.flash_sale_ends_at || '',
    },
  });
}

export async function PUT(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }
  try {
    const body = await request.json();
    const result = await updateFlashSaleSettings(body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    return NextResponse.json({ settings: result.settings });
  } catch {
    return NextResponse.json({ error: 'ফ্ল্যাশ সেল তথ্য সংরক্ষণ করা যায়নি।' }, { status: 400 });
  }
}
