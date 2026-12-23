import { NextResponse } from 'next/server';
import { authenticateAdminRequest } from '@/lib/auth';
import { getGitHubImageConfig } from '@/lib/repository';
import { resolveGitHubImageTarget } from '@/lib/githubImageCore';
import { uploadWebpImageToGitHub } from '@/lib/githubImageServer';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const admin = authenticateAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ error: 'অনুমোদন প্রয়োজন।' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const rawTarget = String(formData.get('target') || 'product').trim();
    const hintName = String(formData.get('hint') || '').trim();

    const targetMeta = resolveGitHubImageTarget(rawTarget);
    if (!targetMeta) {
      return NextResponse.json(
        { error: 'অবৈধ আপলোড গন্তব্য নির্বাচন করা হয়েছে।' },
        { status: 400 }
      );
    }

    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json(
        { error: 'অনুগ্রহ করে একটি ছবির ফাইল নির্বাচন করুন।' },
        { status: 400 }
      );
    }

    const mimeType = String(file.type || '').toLowerCase();
    if (mimeType && !mimeType.startsWith('image/')) {
      return NextResponse.json(
        { error: 'শুধুমাত্র ছবির ফাইল (JPG, PNG, WebP, SVG ইত্যাদি) আপলোড করা যাবে।' },
        { status: 400 }
      );
    }

    const config = await getGitHubImageConfig({ includeToken: true });
    if (!config.configured) {
      return NextResponse.json(
        {
          error:
            'GitHub ইমেজ কনফিগ সেট করা হয়নি। "GitHub ইমেজ কনফিগ" ট্যাবে গিয়ে টোকেন ও রিপোজিটরি সংরক্ষণ করুন।',
          needsConfig: true,
        },
        { status: 400 }
      );
    }

    const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
    if (Number(file.size) > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'ছবির ফাইল ১৫ মেগাবাইটের কম হতে হবে।' },
        { status: 413 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const inputBuffer = Buffer.from(arrayBuffer);
    const clientOriginalSize = Math.max(0, Number(formData.get('originalSize')) || 0);

    const uploaded = await uploadWebpImageToGitHub({
      config,
      inputBuffer,
      target: targetMeta.key,
      originalFilename: String(file.name || ''),
      hintName,
    });

    const reportedOriginalSize = Math.max(clientOriginalSize, uploaded.originalSize || 0);
    const reportedSavedPercent =
      reportedOriginalSize > uploaded.optimizedSize
        ? Math.round(((reportedOriginalSize - uploaded.optimizedSize) / reportedOriginalSize) * 100)
        : 0;

    return NextResponse.json({
      ...uploaded,
      originalSize: reportedOriginalSize,
      savedPercent: reportedSavedPercent,
    });
  } catch (err) {
    const status = Number(err?.status) || 400;
    return NextResponse.json(
      { error: err?.message || 'ছবি আপলোড সম্পন্ন করা যায়নি।' },
      { status }
    );
  }
}
