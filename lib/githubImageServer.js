import sharp from 'sharp';
import {
  buildJsdelivrCdnUrl,
  buildWebpUploadPath,
  encodeRepoPath,
  isValidGitHubBranch,
  isValidGitHubRepoSlug,
  parseJsdelivrGitHubPath,
  resolveGitHubImageTarget,
} from './githubImageCore';

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB raw input limit
const MAX_PRESERVED_WEBP_BYTES = 4 * 1024 * 1024; // Preserve compliant client WebP up to 4 MB

function looksLikeSvgBuffer(buf) {
  const head = buf.subarray(0, 512).toString('utf8').trimStart().toLowerCase();
  return head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'));
}

export async function convertImageBufferToHighQualityWebp(
  inputBuffer,
  { target = 'product', quality = 92, maxWidth = 1600 } = {}
) {
  if (!Buffer.isBuffer(inputBuffer) || inputBuffer.length === 0) {
    throw new Error('ছবির ফাইলটি খালি বা অকার্যকর।');
  }
  if (inputBuffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('ছবির ফাইল ১৫ মেগাবাইটের কম হতে হবে।');
  }

  const targetMeta = resolveGitHubImageTarget(target);
  if (!targetMeta) {
    throw new Error('অবৈধ ইমেজ ধরন নির্বাচন করা হয়েছে।');
  }

  const effectiveMaxWidth =
    targetMeta.key === 'product'
      ? Math.max(600, Math.min(4000, Number(maxWidth) || 1600))
      : targetMeta.key === 'slider' || targetMeta.key === 'social_banner'
      ? Math.max(targetMeta.maxWidth, Math.min(4000, Number(maxWidth) || 1920))
      : targetMeta.maxWidth;

  const effectiveMaxHeight =
    targetMeta.key === 'product' ? effectiveMaxWidth : targetMeta.maxHeight;

  const clampedQuality = Math.min(100, Math.max(75, Math.round(Number(quality) || 92)));
  const sharpInputOpts = {
    limitInputPixels: 40_000_000,
    animated: false,
    ...(looksLikeSvgBuffer(inputBuffer) ? { density: 300 } : {}),
  };

  let meta;
  try {
    meta = await sharp(inputBuffer, sharpInputOpts).metadata();
  } catch {
    throw new Error('ফাইলটি সঠিক ছবি হিসেবে পড়া যায়নি। অনুগ্রহ করে JPG, PNG, WebP বা SVG দিন।');
  }

  const needsResize =
    (meta.width && meta.width > effectiveMaxWidth) ||
    (meta.height && meta.height > effectiveMaxHeight);

  // Zero double-lossy compression: if the input is already an unrotated compliant WebP
  // within target bounds, preserve the original crisp WebP bytes untouched.
  const isUnrotatedCompliantWebp =
    meta.format === 'webp' &&
    !needsResize &&
    (!meta.orientation || meta.orientation === 1) &&
    inputBuffer.length <= MAX_PRESERVED_WEBP_BYTES;

  if (isUnrotatedCompliantWebp) {
    return {
      buffer: inputBuffer,
      width: meta.width || 0,
      height: meta.height || 0,
      originalSize: inputBuffer.length,
      optimizedSize: inputBuffer.length,
      savedPercent: 0,
    };
  }

  const pipeline = sharp(inputBuffer, sharpInputOpts).rotate();

  if (needsResize) {
    pipeline.resize({
      width: effectiveMaxWidth,
      height: effectiveMaxHeight,
      fit: 'inside',
      withoutEnlargement: true,
      kernel: sharp.kernel.lanczos3,
    });
  }

  const webpOptions =
    clampedQuality >= 98
      ? {
          nearLossless: true,
          quality: 96,
          alphaQuality: 100,
          effort: 6,
          smartSubsample: true,
        }
      : {
          quality: clampedQuality,
          alphaQuality: 100,
          effort: 6,
          smartSubsample: true,
        };

  let outputBuffer = await pipeline.webp(webpOptions).toBuffer();

  if (
    meta.format === 'webp' &&
    !needsResize &&
    (!meta.orientation || meta.orientation === 1) &&
    inputBuffer.length <= outputBuffer.length
  ) {
    outputBuffer = inputBuffer;
  }

  const outMeta = await sharp(outputBuffer).metadata();
  const originalSize = inputBuffer.length;
  const optimizedSize = outputBuffer.length;
  const savedPercent =
    originalSize > optimizedSize
      ? Math.round(((originalSize - optimizedSize) / originalSize) * 100)
      : 0;

  return {
    buffer: outputBuffer,
    width: outMeta.width || meta.width || 0,
    height: outMeta.height || meta.height || 0,
    originalSize,
    optimizedSize,
    savedPercent,
  };
}

function buildGitHubHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'Paikari-Bazar-Image-Uploader/1.0',
  };
}

export async function testGitHubImageRepositoryConnection(config) {
  const token = String(config?.github_image_token || '').trim();
  const repo = String(config?.github_image_repo || '').trim();
  const branch = String(config?.github_image_branch || 'main').trim() || 'main';

  if (!token || !isValidGitHubRepoSlug(repo) || !isValidGitHubBranch(branch)) {
    return {
      ok: false,
      error: 'আগে টোকেন, রিপোজিটরি এবং ব্রাঞ্চ সঠিকভাবে পূরণ করে সংরক্ষণ করুন।',
    };
  }

  const headers = buildGitHubHeaders(token);
  let repoRes;
  try {
    repoRes = await fetch(`https://api.github.com/repos/${repo}`, {
      method: 'GET',
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      return { ok: false, error: 'GitHub সার্ভারের সাথে সংযোগ করতে বেশি সময় লাগছে। আবার চেষ্টা করুন।' };
    }
    throw err;
  }
  const repoData = await repoRes.json().catch(() => ({}));

  if (!repoRes.ok) {
    if (repoRes.status === 401) {
      return { ok: false, error: 'GitHub টোকেনটি সঠিক নয় বা মেয়াদ শেষ হয়ে গেছে।' };
    }
    if (repoRes.status === 404) {
      return {
        ok: false,
        error: `"${repo}" রিপোজিটরিটি পাওয়া যায়নি অথবা এই টোকেনের অ্যাক্সেস নেই।`,
      };
    }
    return {
      ok: false,
      error: repoData?.message || 'GitHub রিপোজিটরি যাচাই করা যায়নি।',
    };
  }

  const isPrivate = Boolean(repoData.private);
  const canPush = Boolean(repoData.permissions?.push);

  let branchRes;
  try {
    branchRes = await fetch(
      `https://api.github.com/repos/${repo}/branches/${encodeURIComponent(branch)}`,
      {
        method: 'GET',
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      }
    );
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      return { ok: false, error: 'GitHub ব্রাঞ্চ যাচাইয়ে সময়সীমা শেষ হয়ে গেছে। আবার চেষ্টা করুন।' };
    }
    throw err;
  }

  if (!branchRes.ok) {
    return {
      ok: false,
      isPrivate,
      canPush,
      error:
        branchRes.status === 404
          ? `"${branch}" ব্রাঞ্চটি রিপোজিটরিতে পাওয়া যায়নি। রিপোতে অন্তত একটি ফাইল (যেমন README.md) কমিট করে ব্রাঞ্চ চালু করুন।`
          : 'GitHub ব্রাঞ্চ যাচাই করা যায়নি।',
    };
  }

  if (!canPush) {
    return {
      ok: false,
      isPrivate,
      canPush: false,
      error:
        'এই টোকেনে রিপোজিটরিতে ফাইল আপলোড (Contents: Read and write) করার অনুমতি নেই।',
    };
  }

  return {
    ok: true,
    isPrivate,
    canPush: true,
    repo: repoData.full_name || repo,
    branch,
    warning: isPrivate
      ? 'সতর্কতা: রিপোজিটরিটি বর্তমানে Private! jsDelivr CDN লিংকে ছবি দেখাতে রিপোটি অবশ্যই Public করতে হবে।'
      : '',
  };
}

export async function uploadWebpImageToGitHub({
  config,
  inputBuffer,
  target = 'product',
  originalFilename = '',
  hintName = '',
}) {
  const token = String(config?.github_image_token || '').trim();
  const repo = String(config?.github_image_repo || '').trim();
  const branch = String(config?.github_image_branch || 'main').trim() || 'main';

  if (!token || !isValidGitHubRepoSlug(repo)) {
    const err = new Error(
      'GitHub ইমেজ কনফিগ সেট করা হয়নি। অ্যাডমিন প্যানেলের "GitHub ইমেজ কনফিগ" ট্যাব থেকে টোকেন ও রিপো সেট করুন।'
    );
    err.status = 400;
    throw err;
  }

  const converted = await convertImageBufferToHighQualityWebp(inputBuffer, {
    target,
    quality: config?.webp_quality ?? 92,
    maxWidth: config?.max_image_width ?? 1600,
  });

  const repoPath = buildWebpUploadPath(target, originalFilename, hintName);
  const encodedPath = encodeRepoPath(repoPath);

  let ghRes;
  try {
    ghRes = await fetch(
      `https://api.github.com/repos/${repo}/contents/${encodedPath}`,
      {
        method: 'PUT',
        headers: {
          ...buildGitHubHeaders(token),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: `Upload ${repoPath} (WebP optimized)`,
          content: converted.buffer.toString('base64'),
          branch,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      }
    );
  } catch (cause) {
    if (cause?.name === 'TimeoutError' || cause?.name === 'AbortError') {
      const err = new Error('GitHub-এ ছবি আপলোডের সময়সীমা শেষ হয়ে গেছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
      err.status = 504;
      throw err;
    }
    throw cause;
  }

  const ghData = await ghRes.json().catch(() => ({}));
  if (!ghRes.ok) {
    let msg = ghData?.message || 'GitHub-এ ছবি আপলোড করা যায়নি।';
    if (ghRes.status === 401 || ghRes.status === 403) {
      msg = 'GitHub টোকেনের অনুমোদন নেই বা মেয়াদ শেষ হয়েছে। কনফিগ পরীক্ষা করুন।';
    } else if (ghRes.status === 404) {
      msg = `GitHub রিপোজিটরি (${repo}) বা ব্রাঞ্চ (${branch}) পাওয়া যায়নি।`;
    }
    const err = new Error(msg);
    err.status = ghRes.status >= 400 && ghRes.status < 500 ? 400 : 502;
    throw err;
  }

  const commitSha = String(ghData?.commit?.sha || '').trim();
  const cdnUrl = buildJsdelivrCdnUrl(repo, commitSha || branch, repoPath);

  return {
    ok: true,
    url: cdnUrl,
    path: repoPath,
    commitSha,
    branch,
    width: converted.width,
    height: converted.height,
    originalSize: converted.originalSize,
    optimizedSize: converted.optimizedSize,
    savedPercent: converted.savedPercent,
  };
}

export async function deleteImageFromGitHub({
  config,
  imageUrl = '',
  repoPath = '',
  reason = 'cleanup',
}) {
  const token = String(config?.github_image_token || '').trim();
  const repo = String(config?.github_image_repo || '').trim();
  const branch = String(config?.github_image_branch || 'main').trim() || 'main';

  if (!token || !isValidGitHubRepoSlug(repo) || !isValidGitHubBranch(branch)) {
    return { ok: false, skipped: true, reason: 'config-incomplete' };
  }

  let targetPath = String(repoPath || '').trim().replace(/^\/+/, '');
  if (!targetPath && imageUrl) {
    const parsed = parseJsdelivrGitHubPath(imageUrl, repo);
    if (!parsed) {
      return { ok: true, skipped: true, reason: 'not-managed-repo-url' };
    }
    targetPath = parsed.path;
  }

  if (!targetPath) {
    return { ok: true, skipped: true, reason: 'empty-path' };
  }

  const encodedPath = encodeRepoPath(targetPath);
  const headers = buildGitHubHeaders(token);

  const lookupRes = await fetch(
    `https://api.github.com/repos/${repo}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`,
    {
      method: 'GET',
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    }
  );

  if (lookupRes.status === 404) {
    return { ok: true, alreadyMissing: true, path: targetPath };
  }

  const lookupData = await lookupRes.json().catch(() => ({}));
  if (!lookupRes.ok || !lookupData?.sha) {
    return {
      ok: false,
      path: targetPath,
      error: lookupData?.message || 'GitHub ফাইল তথ্য পাওয়া যায়নি।',
    };
  }

  const deleteRes = await fetch(
    `https://api.github.com/repos/${repo}/contents/${encodedPath}`,
    {
      method: 'DELETE',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: `Remove unused image ${targetPath} (${reason})`,
        sha: lookupData.sha,
        branch,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    }
  );

  if (deleteRes.status === 404) {
    return { ok: true, alreadyMissing: true, path: targetPath };
  }

  const deleteData = await deleteRes.json().catch(() => ({}));
  if (!deleteRes.ok) {
    return {
      ok: false,
      path: targetPath,
      error: deleteData?.message || 'GitHub থেকে পুরোনো ছবি মুছে ফেলা যায়নি।',
    };
  }

  return {
    ok: true,
    deleted: true,
    path: targetPath,
  };
}

