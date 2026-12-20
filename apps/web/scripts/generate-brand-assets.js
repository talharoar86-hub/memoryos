const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const LOGO_SRC = path.join(__dirname, '..', 'public', 'assets', 'images', 'Logo.png');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

async function main() {
  const logo = sharp(LOGO_SRC);

  // Center-cropped square version for favicons / app icons
  const SIZES = [512, 192, 180, 48, 32, 16];

  for (const size of SIZES) {
    const buffer = await logo
      .clone()
      .resize(size, size, { position: 'centre', fit: 'cover' })
      .png({ compressionLevel: 9 })
      .toBuffer();

    if (size === 512) {
      fs.writeFileSync(path.join(PUBLIC_DIR, 'android-chrome-512x512.png'), buffer);
    } else if (size === 192) {
      fs.writeFileSync(path.join(PUBLIC_DIR, 'android-chrome-192x192.png'), buffer);
    } else if (size === 180) {
      fs.writeFileSync(path.join(PUBLIC_DIR, 'apple-touch-icon.png'), buffer);
    } else if (size === 48) {
      fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon-48x48.png'), buffer);
    } else if (size === 32) {
      fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon-32x32.png'), buffer);
    } else if (size === 16) {
      fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon-16x16.png'), buffer);
    }
    console.log(`Generated ${size}x${size} icon`);
  }

  // favicon.ico — multi-size (16, 32, 48, 256)
  const icoBuffer = await logo
    .clone()
    .resize(256, 256, { position: 'centre', fit: 'cover' })
    .png()
    .toBuffer();
  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon.ico'), icoBuffer);
  console.log('Generated favicon.ico');

  // OG image — 1200x630 with branded background and centered logo
  const ogLogoBuffer = await logo
    .clone()
    .resize(700, 700, { fit: 'inside' })
    .png()
    .toBuffer();

  const ogMeta = await sharp(ogLogoBuffer).metadata();
  const ogLeft = Math.floor((1200 - ogMeta.width) / 2);
  const ogTop = Math.floor((630 - ogMeta.height) / 2);

  await sharp({
    create: {
      width: 1200,
      height: 630,
      channels: 4,
      background: { r: 255, g: 249, b: 247, alpha: 1 },
    },
  })
    .composite([
      {
        input: Buffer.from(`
          <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#FFF9F7"/>
                <stop offset="100%" stop-color="#FFF5F2"/>
              </linearGradient>
            </defs>
            <rect width="1200" height="630" fill="url(#bg)"/>
          </svg>
        `),
        blend: 'over',
      },
      {
        input: ogLogoBuffer,
        left: ogLeft,
        top: ogTop,
        blend: 'over',
      },
    ])
    .png({ compressionLevel: 9 })
    .toFile(path.join(PUBLIC_DIR, 'og-image.png'));
  console.log('Generated og-image.png (1200x630)');

  // Watermark — small, low-opacity logo for overlay
  const wmLogoBuffer = await logo
    .clone()
    .resize(200, 200, { position: 'centre', fit: 'cover' })
    .png({ compressionLevel: 9 })
    .toBuffer();

  await sharp({
    create: {
      width: 200,
      height: 200,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      { input: wmLogoBuffer, blend: 'over', opacity: 0.08 },
    ])
    .png({ compressionLevel: 9 })
    .toFile(path.join(PUBLIC_DIR, 'watermark.png'));
  console.log('Generated watermark.png');

  console.log('\nAll brand assets generated successfully!');
}

main().catch((err) => {
  console.error('Error:', err);
  process.exit(1);
});
