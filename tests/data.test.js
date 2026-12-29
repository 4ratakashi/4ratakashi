import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// --- Cache ---

import { get, set } from '../src/data/cache.js';

test('cache set and get round-trips data', async () => {
  await set('test_key', { value: 42 });
  const result = await get('test_key');
  assert.deepEqual(result, { value: 42 });
});

test('cache get returns null for missing key', async () => {
  const result = await get('nonexistent_key_xyz');
  assert.equal(result, null);
});

test('cache get returns null for expired entry', async () => {
  const file = '.cache/expired_key.json';
  const expired = { timestamp: Date.now() - 2 * 60 * 60 * 1000, data: { value: 'old' } };
  const { writeFile, ensureDirectory } = await import('../src/utils/fs.js');
  await ensureDirectory('.cache');
  await writeFile(file, JSON.stringify(expired));

  const result = await get('expired_key');
  assert.equal(result, null);
});

// --- Stats transformation (using fixture data, no network) ---

import fixture from './fixtures/github-data.json' with { type: 'json' };

test('fixture profile has required fields', () => {
  assert.ok(fixture.profile.username);
  assert.ok(fixture.profile.publicRepos >= 0);
  assert.ok(fixture.profile.followers >= 0);
});

test('fixture repositories are well-formed', () => {
  for (const repo of fixture.repositories) {
    assert.ok(typeof repo.name === 'string');
    assert.ok(typeof repo.stars === 'number');
    assert.ok(typeof repo.isFork === 'boolean');
  }
});

test('fixture stats totalStars matches manual sum of non-fork repos', () => {
  const ownRepos = fixture.repositories.filter((r) => !r.isFork);
  const sum = ownRepos.reduce((acc, r) => acc + r.stars, 0);
  assert.equal(sum, fixture.stats.totalStars);
});

test('fixture contributions weeks contain valid day entries', () => {
  for (const week of fixture.contributions.weeks) {
    assert.ok(Array.isArray(week.days));
    for (const day of week.days) {
      assert.ok(typeof day.date === 'string');
      assert.ok(typeof day.count === 'number');
      assert.ok(typeof day.level === 'string');
    }
  }
});

test('fixture top languages are sorted descending by count', () => {
  const langs = fixture.stats.topLanguages;
  for (let i = 1; i < langs.length; i++) {
    assert.ok(langs[i - 1].count >= langs[i].count);
  }
});
