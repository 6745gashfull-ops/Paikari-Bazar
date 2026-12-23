import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  buildJsdelivrCdnUrl,
  buildWebpUploadPath,
  computeContainedDimensions,
  computeProgressiveResizeSteps,
  maskGitHubToken,
  normalizeGitHubRepoInput,
  parseJsdelivrGitHubPath,
  resolveGitHubImageFolder,
  validateGitHubImageConfigPayload,
} from './githubImageCore';
import {
  convertImageBufferToHighQualityWebp,
  deleteImageFromGitHub,
} from './githubImageServer';
import {
  cleanupUnusedGitHubImages,
  createCategory,
  createHeroSlide,
  createProduct,
  createSocialLink,
  createSubcategory,
  deleteCategory,
  deleteHeroSlide,
  deleteProduct,
  deleteSocialLink,
  deleteSubcategory,
  updateCategory,
  updateGitHubImageConfig,
  updateHeroSlide,
  updateProduct,
  updateSiteSettings,
  updateSocialLink,
  updateSubcategory,
} from './repository';

test('resolveGitHubImageFolder maps every upload target to exact repo folders and root', () => {
  assert.equal(resolveGitHubImageFolder('product'), 'products images');
  assert.equal(resolveGitHubImageFolder('category'), 'category images');
  assert.equal(resolveGitHubImageFolder('subcategory'), 'sub-category images');
  assert.equal(resolveGitHubImageFolder('slider'), 'header slider images');
  assert.equal(resolveGitHubImageFolder('logo'), '');
  assert.equal(resolveGitHubImageFolder('favicon'), '');
  assert.equal(resolveGitHubImageFolder('social_banner'), '');
});

test('buildWebpUploadPath generates .webp filenames inside target folders or root', () => {
  const prodPath = buildWebpUploadPath('product', 'photo.png', 'Ceramic Table Lamp');
  assert.ok(prodPath.startsWith('products images/ceramic-table-lamp-'));
  assert.ok(prodPath.endsWith('.webp'));

  const catPath = buildWebpUploadPath('category', 'banner.jpg', 'Cosmetics');
  assert.ok(catPath.startsWith('category images/cosmetics-'));
  assert.ok(catPath.endsWith('.webp'));

  const subPath = buildWebpUploadPath('subcategory', 'sub.jpeg', 'Lip Gloss');
  assert.ok(subPath.startsWith('sub-category images/lip-gloss-'));
  assert.ok(subPath.endsWith('.webp'));

  const sliderPath = buildWebpUploadPath('slider', 'hero.png', 'Eid Offer');
  assert.ok(sliderPath.startsWith('header slider images/eid-offer-'));
  assert.ok(sliderPath.endsWith('.webp'));

  const logoPath = buildWebpUploadPath('logo', 'brand.png', 'Paikari');
  assert.equal(logoPath.includes('/'), false);
  assert.ok(logoPath.startsWith('site-logo-'));
  assert.ok(logoPath.endsWith('.webp'));

  const favPath = buildWebpUploadPath('favicon', 'icon.png', 'favicon');
  assert.equal(favPath.includes('/'), false);
  assert.ok(favPath.startsWith('site-favicon-'));
  assert.ok(favPath.endsWith('.webp'));

  const bannerPath = buildWebpUploadPath('social_banner', 'og.jpg', 'og');
  assert.equal(bannerPath.includes('/'), false);
  assert.ok(bannerPath.startsWith('social-banner-'));
  assert.ok(bannerPath.endsWith('.webp'));
});

test('normalizeGitHubRepoInput and buildJsdelivrCdnUrl use commit SHA and encoded paths', () => {
  assert.equal(
    normalizeGitHubRepoInput('https://github.com/my-org/paikari-images.git'),
    'my-org/paikari-images'
  );
  const sha = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0';
  const cdn = buildJsdelivrCdnUrl('my-org/paikari-images', sha, 'products images/lamp-1.webp');
  assert.equal(
    cdn,
    `https://cdn.jsdelivr.net/gh/my-org/paikari-images@${sha}/products%20images/lamp-1.webp`
  );
  const rootCdn = buildJsdelivrCdnUrl('my-org/paikari-images', sha, 'site-logo-1.webp');
  assert.equal(
    rootCdn,
    `https://cdn.jsdelivr.net/gh/my-org/paikari-images@${sha}/site-logo-1.webp`
  );
});

test('validateGitHubImageConfigPayload validates token, repo, branch, quality, and masks token safely', () => {
  const missingToken = validateGitHubImageConfigPayload(
    {
      github_image_repo: 'user/assets',
      github_image_branch: 'main',
      github_image_token: '',
    },
    { hasExistingToken: false }
  );
  assert.equal(missingToken.ok, false);

  const keepExistingToken = validateGitHubImageConfigPayload(
    {
      github_image_repo: 'https://github.com/user/assets.git',
      github_image_branch: 'main',
      github_image_token: '',
      webp_quality: 92,
      max_image_width: 1600,
    },
    { hasExistingToken: true }
  );
  assert.equal(keepExistingToken.ok, true);
  assert.equal(keepExistingToken.clean.github_image_repo, 'user/assets');
  assert.equal(keepExistingToken.clean.github_image_token, '');
  assert.equal(keepExistingToken.clean.webp_quality, 92);

  assert.equal(maskGitHubToken('github_pat_1234567890abcd'), 'github_pat_••••••••abcd');
});

test('computeContainedDimensions and computeProgressiveResizeSteps preserve aspect ratio and step down >2x cleanly', () => {
  // Never upscales smaller image
  assert.deepEqual(computeContainedDimensions(500, 300, 1600, 1600), {
    width: 500,
    height: 300,
    resized: false,
  });

  // Fits oversized landscape inside product 1600x1600
  assert.deepEqual(computeContainedDimensions(4800, 3200, 1600, 1600), {
    width: 1600,
    height: 1067,
    resized: true,
  });

  // Multi-pass halving for crisp quality on >2x downscales
  const steps = computeProgressiveResizeSteps(4800, 3200, 800, 533);
  assert.deepEqual(steps, [
    { width: 2400, height: 1600 },
    { width: 1200, height: 800 },
    { width: 800, height: 533 },
  ]);

  assert.deepEqual(computeProgressiveResizeSteps(800, 533, 800, 533), []);
});

test('parseJsdelivrGitHubPath extracts decoded repo path and rejects mismatches or unsafe segments', () => {
  const sha = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0';
  const folderParsed = parseJsdelivrGitHubPath(
    `https://cdn.jsdelivr.net/gh/My-Org/paikari-images@${sha}/products%20images/ceramic-lamp-1.webp`,
    'my-org/paikari-images'
  );
  assert.deepEqual(folderParsed, {
    repo: 'My-Org/paikari-images',
    ref: sha,
    path: 'products images/ceramic-lamp-1.webp',
  });

  const rootParsed = parseJsdelivrGitHubPath(
    `https://cdn.jsdelivr.net/gh/my-org/paikari-images@${sha}/site-logo-1.webp`,
    'my-org/paikari-images'
  );
  assert.deepEqual(rootParsed, {
    repo: 'my-org/paikari-images',
    ref: sha,
    path: 'site-logo-1.webp',
  });

  assert.equal(
    parseJsdelivrGitHubPath(
      `https://cdn.jsdelivr.net/gh/other/repo@${sha}/products%20images/a.webp`,
      'my-org/paikari-images'
    ),
    null
  );
  assert.equal(
    parseJsdelivrGitHubPath(
      `https://cdn.jsdelivr.net/gh/my-org/paikari-images@${sha}/..%2Fsecret.webp`,
      'my-org/paikari-images'
    ),
    null
  );
  assert.equal(parseJsdelivrGitHubPath('/images/studio/product-1.jpg', 'my-org/paikari-images'), null);
});

test('convertImageBufferToHighQualityWebp converts PNG without upscaling and avoids double lossy compression on compliant WebP', async () => {
  const pngBuffer = await sharp({
    create: {
      width: 320,
      height: 240,
      channels: 4,
      background: { r: 200, g: 10, b: 115, alpha: 1 },
    },
  })
    .png()
    .toBuffer();

  const out = await convertImageBufferToHighQualityWebp(pngBuffer, {
    target: 'product',
    quality: 92,
    maxWidth: 1600,
  });

  const meta = await sharp(out.buffer).metadata();
  assert.equal(meta.format, 'webp');
  assert.equal(out.width, 320);
  assert.equal(out.height, 240);
  assert.ok(out.optimizedSize > 0);

  // Feed the already-compliant WebP back in (e.g. client pre-converted at 0.94):
  // bytes MUST be preserved identically with zero lossy re-compression.
  const secondPass = await convertImageBufferToHighQualityWebp(out.buffer, {
    target: 'product',
    quality: 88,
    maxWidth: 1600,
  });
  assert.equal(Buffer.compare(secondPass.buffer, out.buffer), 0);
  assert.equal(secondPass.savedPercent, 0);
});

test('deleteImageFromGitHub fetches blob SHA then deletes managed file and handles 404 gracefully', async () => {
  const calls = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', body: init.body });
    if ((init.method || 'GET') === 'GET') {
      return new Response(JSON.stringify({ sha: 'blob_sha_12345' }), { status: 200 });
    }
    if (init.method === 'DELETE') {
      return new Response(JSON.stringify({ commit: { sha: 'del_commit_1' } }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  };

  try {
    const res = await deleteImageFromGitHub({
      config: {
        github_image_token: 'github_pat_testtoken123456',
        github_image_repo: 'my-org/paikari-images',
        github_image_branch: 'main',
      },
      imageUrl:
        'https://cdn.jsdelivr.net/gh/my-org/paikari-images@commit123/products%20images/lamp-1.webp',
      reason: 'test-delete',
    });

    assert.equal(res.ok, true);
    assert.equal(res.deleted, true);
    assert.equal(res.path, 'products images/lamp-1.webp');
    assert.equal(calls.length, 2);
    assert.equal(calls[0].method, 'GET');
    assert.ok(calls[0].url.includes('/contents/products%20images/lamp-1.webp?ref=main'));
    assert.equal(calls[1].method, 'DELETE');
    const delBody = JSON.parse(calls[1].body);
    assert.equal(delBody.sha, 'blob_sha_12345');
    assert.equal(delBody.branch, 'main');

    // Graceful 404 handling
    globalThis.fetch = async () => new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
    const missingRes = await deleteImageFromGitHub({
      config: {
        github_image_token: 'github_pat_testtoken123456',
        github_image_repo: 'my-org/paikari-images',
        github_image_branch: 'main',
      },
      imageUrl: 'https://cdn.jsdelivr.net/gh/my-org/paikari-images@commit123/site-logo-1.webp',
    });
    assert.equal(missingRes.ok, true);
    assert.equal(missingRes.alreadyMissing, true);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('repository automatically cleans up orphaned GitHub images on replace, clear, and delete across entities', async () => {
  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = '';

  const deletedPaths = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const urlStr = String(url);
    if ((init.method || 'GET') === 'GET') {
      return new Response(JSON.stringify({ sha: 'blob_abc' }), { status: 200 });
    }
    if (init.method === 'DELETE') {
      const m = urlStr.match(/\/contents\/(.+)$/);
      if (m) deletedPaths.push(decodeURIComponent(m[1]));
      return new Response(JSON.stringify({ commit: { sha: 'commit_del' } }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  };

  try {
    await updateGitHubImageConfig({
      github_image_token: 'github_pat_test_secret_token_999',
      github_image_repo: 'owner/shop-assets',
      github_image_branch: 'main',
    });

    const sha = '1234567890abcdef1234567890abcdef12345678';
    const cdn = (p) => `https://cdn.jsdelivr.net/gh/owner/shop-assets@${sha}/${p}`;

    // 1. Category + cascaded Subcategory delete
    const catImg1 = cdn('category%20images/cat-1.webp');
    const catImg2 = cdn('category%20images/cat-2.webp');
    const subImg1 = cdn('sub-category%20images/sub-1.webp');
    const subImg2 = cdn('sub-category%20images/sub-2.webp');

    const catRes = await createCategory({
      name: 'টেস্ট ক্যাটাগরি',
      slug: 'test-cat-cleanup',
      logo_url: catImg1,
    });
    assert.equal(catRes.ok, true);

    await updateCategory(catRes.category.id, {
      name: 'টেস্ট ক্যাটাগরি',
      slug: 'test-cat-cleanup',
      logo_url: catImg2,
    });
    assert.ok(deletedPaths.includes('category images/cat-1.webp'));

    const subRes = await createSubcategory({
      category_id: catRes.category.id,
      name: 'টেস্ট সাব',
      slug: 'test-sub-cleanup',
      logo_url: subImg1,
    });
    assert.equal(subRes.ok, true);

    await updateSubcategory(subRes.subcategory.id, {
      category_id: catRes.category.id,
      name: 'টেস্ট সাব',
      slug: 'test-sub-cleanup',
      logo_url: subImg2,
    });
    assert.ok(deletedPaths.includes('sub-category images/sub-1.webp'));

    // 2. Product replace + shared-reference protection + delete
    const prodImg1 = cdn('products%20images/prod-1.webp');
    const prodImgShared = cdn('products%20images/prod-shared.webp');

    const p1 = await createProduct({
      category_id: catRes.category.id,
      subcategory_id: subRes.subcategory.id,
      name: 'টেস্ট পণ্য ১',
      slug: 'test-prod-cleanup-1',
      price: 250,
      stock: 10,
      image_url: prodImg1,
    });
    const p2 = await createProduct({
      category_id: catRes.category.id,
      name: 'টেস্ট পণ্য ২',
      slug: 'test-prod-cleanup-2',
      price: 300,
      stock: 5,
      image_url: prodImgShared,
    });
    assert.equal(p1.ok, true);
    assert.equal(p2.ok, true);

    // Replace p1's image with shared URL -> prod-1.webp deleted
    await updateProduct(p1.product.id, {
      category_id: catRes.category.id,
      name: 'টেস্ট পণ্য ১',
      slug: 'test-prod-cleanup-1',
      price: 250,
      stock: 10,
      image_url: prodImgShared,
    });
    assert.ok(deletedPaths.includes('products images/prod-1.webp'));

    // Delete p1 while p2 still uses prodImgShared -> MUST NOT delete prod-shared.webp!
    const countBefore = deletedPaths.length;
    await deleteProduct(p1.product.id);
    assert.equal(deletedPaths.length, countBefore);

    // Delete p2 (last reference!) -> NOW deletes prod-shared.webp
    await deleteProduct(p2.product.id);
    assert.ok(deletedPaths.includes('products images/prod-shared.webp'));

    // Delete category (cascade removes subRes too) -> deletes cat-2.webp AND sub-2.webp
    const delCat = await deleteCategory(catRes.category.id);
    assert.equal(delCat.ok, true);
    assert.ok(deletedPaths.includes('category images/cat-2.webp'));
    assert.ok(deletedPaths.includes('sub-category images/sub-2.webp'));

    // 3. Settings logo / favicon / social_banner replace & clear
    const logo1 = cdn('site-logo-1.webp');
    const fav1 = cdn('site-favicon-1.webp');
    const og1 = cdn('social-banner-1.webp');
    await updateSiteSettings({
      site_name: 'পাইকারি বাজার',
      site_title: 'পাইকারি বাজার',
      logo_url: logo1,
      favicon_url: fav1,
      social_preview_url: og1,
    });
    await updateSiteSettings({
      site_name: 'পাইকারি বাজার',
      site_title: 'পাইকারি বাজার',
      logo_url: '',
      favicon_url: '',
      social_preview_url: '',
    });
    assert.ok(deletedPaths.includes('site-logo-1.webp'));
    assert.ok(deletedPaths.includes('site-favicon-1.webp'));
    assert.ok(deletedPaths.includes('social-banner-1.webp'));

    // 4. Hero slide & Social link replace & delete
    const prodList = await createProduct({
      category_id: 1,
      name: 'স্লাইড লিংকড পণ্য',
      slug: 'slide-linked-prod',
      price: 100,
      stock: 5,
      image_url: '/images/studio/product-1.jpg',
    });
    const slide1 = cdn('header%20slider%20images/s1.webp');
    const slide2 = cdn('header%20slider%20images/s2.webp');
    const sRes = await createHeroSlide({ image_url: slide1, product_id: prodList.product.id, display_order: 1 });
    await updateHeroSlide(sRes.slide.id, { image_url: slide2, product_id: prodList.product.id, display_order: 1 });
    await deleteHeroSlide(sRes.slide.id);
    assert.ok(deletedPaths.includes('header slider images/s1.webp'));
    assert.ok(deletedPaths.includes('header slider images/s2.webp'));

    const icon1 = cdn('social%20icons/wa-1.webp');
    const icon2 = cdn('social%20icons/wa-2.webp');
    const lRes = await createSocialLink({
      platform: 'whatsapp',
      label: 'WhatsApp',
      url: 'https://wa.me/8801700000000',
      icon_url: icon1,
      is_active: true,
    });
    await updateSocialLink(lRes.link.id, {
      platform: 'whatsapp',
      label: 'WhatsApp',
      url: 'https://wa.me/8801700000000',
      icon_url: icon2,
      is_active: true,
    });
    await deleteSocialLink(lRes.link.id);
    assert.ok(deletedPaths.includes('social icons/wa-1.webp'));
    assert.ok(deletedPaths.includes('social icons/wa-2.webp'));

    // 5. External URLs or non-managed assets are never passed to DELETE
    const beforeExternal = deletedPaths.length;
    await cleanupUnusedGitHubImages(['/images/studio/product-1.jpg', 'https://example.com/a.jpg']);
    assert.equal(deletedPaths.length, beforeExternal);
  } finally {
    process.env.DATABASE_URL = prevDbUrl;
    globalThis.fetch = origFetch;
  }
});

test('legacy Bangla-slug category, subcategory, and product can replace image even if old GitHub image returns 404', async () => {
  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = '';

  const origFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });

  try {
    await updateGitHubImageConfig({
      github_image_token: 'github_pat_test_secret_token_999',
      github_image_repo: 'owner/shop-assets',
      github_image_branch: 'main',
    });

    const sha = 'abcdef1234567890abcdef1234567890abcdef12';
    const missingOldUrl = `https://cdn.jsdelivr.net/gh/owner/shop-assets@${sha}/category%20images/missing-old.webp`;
    const newUrl = `https://cdn.jsdelivr.net/gh/owner/shop-assets@${sha}/category%20images/new-ok.webp`;

    const store = globalThis.__PB_MEM_STORE__;
    const catId = store.seq.category++;
    store.categories.push({
      id: catId,
      name: 'কসমেটিকস',
      slug: 'কসমেটিকস',
      description: '',
      logo_icon: 'Package',
      logo_url: missingOldUrl,
      display_order: 1,
      created_at: new Date().toISOString(),
    });

    // Updating image while keeping the legacy Bangla slug MUST succeed even though old image is 404 in GitHub
    const catUpdateOk = await updateCategory(catId, {
      name: 'কসমেটিকস',
      slug: 'কসমেটিকস',
      description: '',
      logo_icon: 'Package',
      logo_url: newUrl,
      display_order: 1,
    });
    assert.equal(catUpdateOk.ok, true);
    assert.equal(catUpdateOk.category.logo_url, newUrl);
    assert.equal(catUpdateOk.category.slug, 'কসমেটিকস');

    // Changing to a DIFFERENT Bangla slug must still be rejected
    const catUpdateBadSlug = await updateCategory(catId, {
      name: 'কসমেটিকস',
      slug: 'নতুন-বাংলা-স্লাগ',
      description: '',
      logo_icon: 'Package',
      logo_url: newUrl,
      display_order: 1,
    });
    assert.equal(catUpdateBadSlug.ok, false);
    assert.equal(catUpdateBadSlug.status, 400);

    // Same for legacy Bangla-slug subcategory
    const subId = store.seq.subcategory++;
    store.subcategories.push({
      id: subId,
      category_id: catId,
      name: 'লিপস্টিক',
      slug: 'লিপস্টিক',
      logo_icon: 'Tag',
      logo_url: missingOldUrl,
      created_at: new Date().toISOString(),
    });
    const subUpdateOk = await updateSubcategory(subId, {
      category_id: catId,
      name: 'লিপস্টিক',
      slug: 'লিপস্টিক',
      logo_icon: 'Tag',
      logo_url: newUrl,
    });
    assert.equal(subUpdateOk.ok, true);
    assert.equal(subUpdateOk.subcategory.logo_url, newUrl);

    // Same for legacy Bangla-slug product
    const prodId = store.seq.product++;
    store.products.push({
      id: prodId,
      category_id: catId,
      subcategory_id: subId,
      name: 'পুরোনো পণ্য',
      english_name: '',
      slug: 'পুরোনো-পণ্য',
      sku: 'PB-OLD-1',
      short_description: '',
      description: '',
      price: 150,
      compare_at_price: null,
      stock: 5,
      image_url: missingOldUrl,
      is_featured: false,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    const prodUpdateOk = await updateProduct(prodId, {
      category_id: catId,
      subcategory_id: subId,
      name: 'পুরোনো পণ্য',
      slug: 'পুরোনো-পণ্য',
      price: 150,
      stock: 5,
      image_url: newUrl,
    });
    assert.equal(prodUpdateOk.ok, true);
    assert.equal(prodUpdateOk.product.image_url, newUrl);
  } finally {
    process.env.DATABASE_URL = prevDbUrl;
    globalThis.fetch = origFetch;
  }
});


