import { slugify } from './commerce';

export const GITHUB_IMAGE_TARGETS = {
  product: {
    key: 'product',
    label: 'পণ্যের ছবি',
    folder: 'products images',
    maxWidth: 1600,
    maxHeight: 1600,
  },
  category: {
    key: 'category',
    label: 'ক্যাটাগরি ছবি',
    folder: 'category images',
    maxWidth: 800,
    maxHeight: 800,
  },
  subcategory: {
    key: 'subcategory',
    label: 'সাব-ক্যাটাগরি ছবি',
    folder: 'sub-category images',
    maxWidth: 800,
    maxHeight: 800,
  },
  slider: {
    key: 'slider',
    label: 'হেডার স্লাইডার ছবি',
    folder: 'header slider images',
    maxWidth: 1920,
    maxHeight: 1080,
  },
  logo: {
    key: 'logo',
    label: 'ওয়েবসাইট লোগো',
    folder: '',
    maxWidth: 900,
    maxHeight: 400,
  },
  favicon: {
    key: 'favicon',
    label: 'ফ্যাভিকন আইকন',
    folder: '',
    maxWidth: 256,
    maxHeight: 256,
  },
  social_banner: {
    key: 'social_banner',
    label: 'সোশ্যাল প্রিভিউ ব্যানার',
    folder: '',
    maxWidth: 1600,
    maxHeight: 900,
  },
  social_icon: {
    key: 'social_icon',
    label: 'সোশ্যাল আইকন',
    folder: 'social icons',
    maxWidth: 256,
    maxHeight: 256,
  },
};

export function resolveGitHubImageTarget(rawTarget) {
  const key = String(rawTarget || '').trim().toLowerCase();
  return GITHUB_IMAGE_TARGETS[key] || null;
}

export function resolveGitHubImageFolder(rawTarget) {
  const meta = resolveGitHubImageTarget(rawTarget);
  return meta ? meta.folder : 'products images';
}

export function normalizeGitHubRepoInput(rawRepo) {
  let val = String(rawRepo || '').trim();
  if (!val) return '';
  val = val
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/^github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = val.split('/').filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]}/${parts[1]}`;
  }
  return val;
}

export function isValidGitHubRepoSlug(repo) {
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(String(repo || '').trim());
}

export function isValidGitHubBranch(branch) {
  const val = String(branch || '').trim();
  if (!val || val.length > 80) return false;
  if (/\s|\.\.|^\/|\/$|\\/.test(val)) return false;
  return /^[A-Za-z0-9_.\-/]+$/.test(val);
}

export function maskGitHubToken(token) {
  const raw = String(token || '').trim();
  if (!raw) return '';
  if (raw.length <= 10) {
    return `${raw.slice(0, 2)}••••${raw.slice(-2)}`;
  }
  const prefix = raw.startsWith('github_pat_')
    ? 'github_pat_'
    : raw.startsWith('ghp_')
    ? 'ghp_'
    : raw.slice(0, 4);
  return `${prefix}••••••••${raw.slice(-4)}`;
}

export function validateGitHubImageConfigPayload(payload, { hasExistingToken = false } = {}) {
  const rawRepo = normalizeGitHubRepoInput(payload?.github_image_repo);
  const rawBranch = String(payload?.github_image_branch ?? 'main').trim() || 'main';
  const rawToken = String(payload?.github_image_token ?? '').trim();
  const clearToken = Boolean(payload?.clear_token);

  const qualityRaw = Number(payload?.webp_quality ?? 92);
  const maxWidthRaw = Number(payload?.max_image_width ?? 1600);

  if (!isValidGitHubRepoSlug(rawRepo)) {
    return {
      ok: false,
      error: 'সঠিক GitHub রিপোজিটরি লিখুন (যেমন: username/paikari-bazar-images)।',
    };
  }

  if (!isValidGitHubBranch(rawBranch)) {
    return {
      ok: false,
      error: 'সঠিক ব্রাঞ্চের নাম লিখুন (যেমন: main)।',
    };
  }

  if (!rawToken && (!hasExistingToken || clearToken)) {
    return {
      ok: false,
      error: 'GitHub Personal Access Token (GITHUB_IMAGE_TOKEN) দিন।',
    };
  }

  const webp_quality = Number.isFinite(qualityRaw)
    ? Math.min(100, Math.max(75, Math.round(qualityRaw)))
    : 92;
  const max_image_width = Number.isFinite(maxWidthRaw)
    ? Math.min(4000, Math.max(600, Math.round(maxWidthRaw)))
    : 1600;

  return {
    ok: true,
    clean: {
      github_image_repo: rawRepo,
      github_image_branch: rawBranch,
      github_image_token: rawToken, // Empty string means keep existing token when hasExistingToken === true
      webp_quality,
      max_image_width,
    },
  };
}

export function buildWebpUploadPath(rawTarget, originalFilename = '', hintName = '') {
  const meta = resolveGitHubImageTarget(rawTarget) || GITHUB_IMAGE_TARGETS.product;
  const rawBase = String(originalFilename || '').replace(/\.[^/.]+$/, '');
  const prefixMap = {
    logo: 'site-logo',
    favicon: 'site-favicon',
    social_banner: 'social-banner',
    social_icon: 'social-icon',
    slider: 'hero-slide',
    category: 'category',
    subcategory: 'subcategory',
    product: 'product',
  };

  const candidateSlug =
    slugify(hintName || '') ||
    slugify(rawBase || '') ||
    prefixMap[meta.key] ||
    'image';

  const safeBase = candidateSlug
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 56);

  const rootPrefix =
    meta.key === 'logo' || meta.key === 'favicon' || meta.key === 'social_banner'
      ? `${prefixMap[meta.key]}-`
      : '';

  const timestamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  const filename = `${rootPrefix}${safeBase || prefixMap[meta.key] || 'image'}-${timestamp}-${rand}.webp`;

  return meta.folder ? `${meta.folder}/${filename}` : filename;
}

export function encodeRepoPath(filePath) {
  return String(filePath || '')
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

export function buildJsdelivrCdnUrl(repo, commitSha, filePath) {
  const cleanRepo = normalizeGitHubRepoInput(repo);
  const cleanSha = String(commitSha || '').trim();
  const encodedPath = encodeRepoPath(filePath);
  if (!isValidGitHubRepoSlug(cleanRepo) || !cleanSha || !encodedPath) {
    return '';
  }
  return `https://cdn.jsdelivr.net/gh/${cleanRepo}@${cleanSha}/${encodedPath}`;
}

export function computeContainedDimensions(srcWidth, srcHeight, maxWidth, maxHeight) {
  const w = Math.max(1, Math.round(Number(srcWidth) || 0));
  const h = Math.max(1, Math.round(Number(srcHeight) || 0));
  const mw = Math.max(1, Math.round(Number(maxWidth) || w));
  const mh = Math.max(1, Math.round(Number(maxHeight) || h));

  const scale = Math.min(1, mw / w, mh / h);
  if (scale >= 1) {
    return { width: w, height: h, resized: false };
  }
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
    resized: true,
  };
}

export function computeProgressiveResizeSteps(srcWidth, srcHeight, targetWidth, targetHeight) {
  let curW = Math.max(1, Math.round(Number(srcWidth) || 0));
  let curH = Math.max(1, Math.round(Number(srcHeight) || 0));
  const endW = Math.max(1, Math.min(curW, Math.round(Number(targetWidth) || curW)));
  const endH = Math.max(1, Math.min(curH, Math.round(Number(targetHeight) || curH)));

  if (curW === endW && curH === endH) {
    return [];
  }

  const steps = [];
  let guard = 0;
  while ((curW * 0.5 > endW || curH * 0.5 > endH) && guard < 8) {
    curW = Math.max(endW, Math.round(curW * 0.5));
    curH = Math.max(endH, Math.round(curH * 0.5));
    steps.push({ width: curW, height: curH });
    guard += 1;
  }

  const last = steps[steps.length - 1];
  if (!last || last.width !== endW || last.height !== endH) {
    steps.push({ width: endW, height: endH });
  }
  return steps;
}

export function parseJsdelivrGitHubPath(imageUrl, configuredRepo = '') {
  const raw = String(imageUrl || '').trim();
  if (!raw || !raw.startsWith('https://cdn.jsdelivr.net/gh/')) {
    return null;
  }

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }

  if (parsed.origin !== 'https://cdn.jsdelivr.net') {
    return null;
  }

  const prefix = '/gh/';
  if (!parsed.pathname.startsWith(prefix)) {
    return null;
  }

  const rest = parsed.pathname.slice(prefix.length);
  const parts = rest.split('/').filter(Boolean);
  // Expect at least: owner, repo@ref, filename
  if (parts.length < 3) {
    return null;
  }

  const owner = parts[0];
  const repoAndRef = parts[1];
  const atIdx = repoAndRef.indexOf('@');
  if (atIdx <= 0 || atIdx === repoAndRef.length - 1) {
    return null;
  }

  const repoName = repoAndRef.slice(0, atIdx);
  const ref = repoAndRef.slice(atIdx + 1);
  const repo = normalizeGitHubRepoInput(`${owner}/${repoName}`);
  if (!isValidGitHubRepoSlug(repo)) {
    return null;
  }

  if (configuredRepo) {
    const cleanConfigured = normalizeGitHubRepoInput(configuredRepo);
    if (!cleanConfigured || repo.toLowerCase() !== cleanConfigured.toLowerCase()) {
      return null;
    }
  }

  const decodedSegments = [];
  for (const seg of parts.slice(2)) {
    let decoded;
    try {
      decoded = decodeURIComponent(seg);
    } catch {
      return null;
    }
    if (
      !decoded ||
      decoded === '.' ||
      decoded === '..' ||
      decoded.includes('/') ||
      decoded.includes('\\') ||
      decoded.includes('\0')
    ) {
      return null;
    }
    decodedSegments.push(decoded);
  }

  if (decodedSegments.length === 0) {
    return null;
  }

  return {
    repo,
    ref,
    path: decodedSegments.join('/'),
  };
}

