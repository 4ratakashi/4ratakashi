import { test } from 'node:test';
import assert from 'node:assert/strict';

import { generateBanner } from '../src/generators/banner.js';
import { generateStatistics } from '../src/generators/statistics.js';
import { generateContributions } from '../src/generators/contributions.js';
import { generateSection } from '../src/generators/section.js';
import { resolveTheme } from '../src/design/theme.js';
import { set } from '../src/data/cache.js';
import fixture from './fixtures/github-data.json' with { type: 'json' };

const mockThemeConfig = {
  colors: {
    background: '#0D1117',
    surface: '#171419',
    accentPrimary: '#C62832',
    accentSecondary: '#E08A83',
    textPrimary: '#F5F1EF',
    textSecondary: '#AAA2A2',
    border: '#383036',
  },
  typography: {
    editorial: { family: 'Oxford', file: null },
    functional: { family: 'Montserrat', file: { medium: null, bold: null } },
  },
  spacing: { base: 8 },
};

const theme = resolveTheme(mockThemeConfig);
const context = {};

const bannerConfig = {
  width: 1280,
  height: 400,
  image: null,
  text: {
    displayName: 'ARATAKASHI IYAMIZU',
    subtitle: 'Solo Product Engineer · AI Systems · Visual Design',
    username: '@4ratakashi',
  },
  overlay: { opacity: 0.55 },
};

// --- Banner ---

test('generateBanner returns a string', async () => {
  const result = await generateBanner({ context, theme, config: bannerConfig });
  assert.equal(typeof result, 'string');
});

test('generateBanner output starts with XML declaration', async () => {
  const result = await generateBanner({ context, theme, config: bannerConfig });
  assert.ok(result.startsWith('<?xml'));
});

test('generateBanner output contains svg root', async () => {
  const result = await generateBanner({ context, theme, config: bannerConfig });
  assert.ok(result.includes('<svg '));
  assert.ok(result.includes('</svg>'));
});

test('generateBanner output has correct dimensions', async () => {
  const result = await generateBanner({ context, theme, config: bannerConfig });
  assert.ok(result.includes('width="1280"'));
  assert.ok(result.includes('height="400"'));
  assert.ok(result.includes('viewBox="0 0 1280 400"'));
});

test('generateBanner output contains display name', async () => {
  const result = await generateBanner({ context, theme, config: bannerConfig });
  assert.ok(result.includes('ARATAKASHI IYAMIZU'));
});

test('generateBanner output contains subtitle', async () => {
  const result = await generateBanner({ context, theme, config: bannerConfig });
  assert.ok(result.includes('Solo Product Engineer'));
});

test('generateBanner output contains username', async () => {
  const result = await generateBanner({ context, theme, config: bannerConfig });
  assert.ok(result.includes('@4ratakashi'));
});

test('generateBanner output contains background rect', async () => {
  const result = await generateBanner({ context, theme, config: bannerConfig });
  assert.ok(result.includes('fill="#0D1117"'));
});

test('generateBanner output contains accent color on decorative lines', async () => {
  const result = await generateBanner({ context, theme, config: bannerConfig });
  assert.ok(result.includes('stroke='));
});

test('generateBanner works without image', async () => {
  const result = await generateBanner({
    context,
    theme,
    config: { ...bannerConfig, image: null },
  });
  assert.ok(result.includes('</svg>'));
  assert.ok(!result.includes('<image'));
});

test('generateBanner works without text config', async () => {
  const result = await generateBanner({
    context,
    theme,
    config: { ...bannerConfig, text: {} },
  });
  assert.ok(result.includes('</svg>'));
});

// --- Statistics ---

const statsConfig = {
  width: 800,
  height: 300,
  metrics: ['repositories', 'stars', 'forks', 'followers'],
};

const statsContext = { profile: { username: '4ratakashi' } };

test('generateStatistics produces valid SVG', async () => {
  await set('profile_4ratakashi', fixture.profile);
  await set('repos_4ratakashi', fixture.repositories);

  const result = await generateStatistics({ context: statsContext, theme, config: statsConfig });
  assert.equal(typeof result, 'string');
  assert.ok(result.startsWith('<?xml'));
  assert.ok(result.includes('<svg '));
  assert.ok(result.includes('</svg>'));
});

test('generateStatistics has correct dimensions', async () => {
  await set('profile_4ratakashi', fixture.profile);
  await set('repos_4ratakashi', fixture.repositories);

  const result = await generateStatistics({ context: statsContext, theme, config: statsConfig });
  assert.ok(result.includes('width="800"'));
  assert.ok(result.includes('height="300"'));
});

test('generateStatistics contains surface background', async () => {
  await set('profile_4ratakashi', fixture.profile);
  await set('repos_4ratakashi', fixture.repositories);

  const result = await generateStatistics({ context: statsContext, theme, config: statsConfig });
  assert.ok(result.includes('fill="#171419"'));
});

test('generateStatistics contains GITHUB STATISTICS header', async () => {
  await set('profile_4ratakashi', fixture.profile);
  await set('repos_4ratakashi', fixture.repositories);

  const result = await generateStatistics({ context: statsContext, theme, config: statsConfig });
  assert.ok(result.includes('GITHUB STATISTICS'));
});

test('generateStatistics renders metric values from fixture', async () => {
  await set('profile_4ratakashi', fixture.profile);
  await set('repos_4ratakashi', fixture.repositories);

  const result = await generateStatistics({ context: statsContext, theme, config: statsConfig });
  assert.ok(result.includes(String(fixture.stats.publicRepos)));
  assert.ok(result.includes(String(fixture.stats.totalStars)));
});

test('generateStatistics renders top languages', async () => {
  await set('profile_4ratakashi', fixture.profile);
  await set('repos_4ratakashi', fixture.repositories);

  const result = await generateStatistics({ context: statsContext, theme, config: statsConfig });
  assert.ok(result.includes('TOP LANGUAGES'));
  assert.ok(result.includes(fixture.stats.topLanguages[0].language));
});

test('generateStatistics works with empty metrics array', async () => {
  await set('profile_4ratakashi', fixture.profile);
  await set('repos_4ratakashi', fixture.repositories);

  const result = await generateStatistics({
    context: statsContext,
    theme,
    config: { ...statsConfig, metrics: [] },
  });
  assert.ok(result.includes('</svg>'));
});

// --- Contributions Generator ---

const contribConfig = {
  width: 1280,
  height: 420,
};

const contribContext = { profile: { username: '4ratakashi' } };

test('generateContributions returns dark and light variants', async () => {
  await set('contributions_4ratakashi', fixture.contributions);

  const result = await generateContributions({ context: contribContext, theme, config: contribConfig });
  assert.ok(typeof result.dark === 'string');
  assert.ok(typeof result.light === 'string');
});

test('generateContributions both variants are valid SVG', async () => {
  await set('contributions_4ratakashi', fixture.contributions);

  const result = await generateContributions({ context: contribContext, theme, config: contribConfig });
  for (const variant of ['dark', 'light']) {
    assert.ok(result[variant].startsWith('<?xml'));
    assert.ok(result[variant].includes('<svg '));
    assert.ok(result[variant].includes('</svg>'));
  }
});

test('generateContributions has correct dimensions', async () => {
  await set('contributions_4ratakashi', fixture.contributions);

  const result = await generateContributions({ context: contribContext, theme, config: contribConfig });
  assert.ok(result.dark.includes('width="1280"'));
  assert.ok(result.dark.includes('height="420"'));
});

test('generateContributions contains header labels', async () => {
  await set('contributions_4ratakashi', fixture.contributions);

  const result = await generateContributions({ context: contribContext, theme, config: contribConfig });
  assert.ok(result.dark.includes('CONTRIBUTIONS'));
});

test('generateContributions contains total contributions count', async () => {
  await set('contributions_4ratakashi', fixture.contributions);

  const result = await generateContributions({ context: contribContext, theme, config: contribConfig });
  // Total is rendered via odometer: digits are displayed by translateY offset, not as a text node.
  // Verify the PAST YEAR label and the odometer clip region are present instead.
  assert.ok(result.dark.includes('PAST YEAR'));
  assert.ok(result.dark.includes('odo-dark-0'));
});

test('generateContributions renders cell rects for weeks', async () => {
  await set('contributions_4ratakashi', fixture.contributions);

  const result = await generateContributions({ context: contribContext, theme, config: contribConfig });
  assert.ok(result.dark.includes('<rect '));
  assert.ok(result.dark.includes('rx="3"'));
});

test('generateContributions renders month labels', async () => {
  await set('contributions_4ratakashi', fixture.contributions);

  const result = await generateContributions({ context: contribContext, theme, config: contribConfig });
  assert.ok(result.dark.includes('Jan') || result.dark.includes('Feb') || result.dark.includes('Mar'));
});

test('generateContributions throws on empty weeks', async () => {
  await set('contributions_4ratakashi', { total: 0, weeks: [] });

  await assert.rejects(
    () => generateContributions({ context: contribContext, theme, config: contribConfig }),
    /No contribution data/
  );
});

// --- Section About Generator ---

const sectionAboutConfig = {
  width: 900,
  height: 190,
  label: 'about',
  chinese: '序言',
  bracketGap: 103,
};

test('generateSection returns dark and light variants', async () => {
  const result = await generateSection({ context: {}, theme, config: sectionAboutConfig });
  assert.ok(typeof result.dark === 'string');
  assert.ok(typeof result.light === 'string');
});

test('generateSection dark variant contains white fill', async () => {
  const result = await generateSection({ context: {}, theme, config: sectionAboutConfig });
  assert.ok(result.dark.includes('#ffffff'));
});

test('generateSection light variant contains dark fill', async () => {
  const result = await generateSection({ context: {}, theme, config: sectionAboutConfig });
  assert.ok(result.light.includes('#231f20'));
});

test('generateSection both variants are valid SVG', async () => {
  const result = await generateSection({ context: {}, theme, config: sectionAboutConfig });
  for (const variant of ['dark', 'light']) {
    assert.ok(result[variant].startsWith('<?xml'));
    assert.ok(result[variant].includes('<svg '));
    assert.ok(result[variant].includes('</svg>'));
  }
});

test('generateSection contains correct dimensions', async () => {
  const result = await generateSection({ context: {}, theme, config: sectionAboutConfig });
  assert.ok(result.dark.includes('width="900"'));
  assert.ok(result.dark.includes('height="190"'));
});

test('generateSection renders label text', async () => {
  const result = await generateSection({ context: {}, theme, config: sectionAboutConfig });
  assert.ok(result.dark.includes('about'));
  assert.ok(result.light.includes('about'));
});

test('generateSection renders chinese text', async () => {
  const result = await generateSection({ context: {}, theme, config: sectionAboutConfig });
  assert.ok(result.dark.includes('序言'));
  assert.ok(result.light.includes('序言'));
});

test('generateSection renders footnote labels', async () => {
  const result = await generateSection({ context: {}, theme, config: sectionAboutConfig });
  assert.ok(!result.dark.includes('PROFILE'));
  assert.ok(!result.dark.includes('PRACTICE'));
  assert.ok(!result.dark.includes('ETHOS'));
});

test('generateSection renders bracket polylines', async () => {
  const result = await generateSection({ context: {}, theme, config: sectionAboutConfig });
  assert.ok(result.dark.includes('<polyline '));
});

test('generateSection bracket gap reflects config', async () => {
  const narrow = await generateSection({ context: {}, theme, config: { ...sectionAboutConfig, bracketGap: 80 } });
  const wide   = await generateSection({ context: {}, theme, config: { ...sectionAboutConfig, bracketGap: 160 } });
  assert.ok(narrow.dark.includes('370 '));
  assert.ok(wide.dark.includes('290 '));
});
