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

// --- calculateStats ---

import { calculateStats } from '../src/generators/statistics.js';

function makeWeeks(days) {
  // Wrap flat days array into a single week for calculateStats input
  return [{ days }];
}

function makeDay(date, count) {
  return { date, count, level: count === 0 ? 'NONE' : 'FIRST_QUARTILE' };
}

test('calculateStats returns zeros when no contributions', () => {
  const days = [
    makeDay('2024-01-01', 0),
    makeDay('2024-01-02', 0),
    makeDay('2024-01-03', 0),
  ];
  const stats = calculateStats(makeWeeks(days));
  assert.equal(stats.total, 0);
  assert.equal(stats.longestStreak, 0);
  assert.equal(stats.currentStreak, 0);
  assert.equal(stats.bestDay.count, 0);
  assert.equal(stats.bestDay.date, null);
  assert.equal(stats.dailyAverage, 0);
  assert.equal(stats.peakMonth.label, null);
  assert.equal(stats.activityRate, 0);
  assert.equal(stats.longestGap, 0);
});

test('calculateStats handles single active day', () => {
  const days = [
    makeDay('2024-03-01', 0),
    makeDay('2024-03-02', 5),
    makeDay('2024-03-03', 0),
  ];
  const stats = calculateStats(makeWeeks(days));
  assert.equal(stats.total, 5);
  assert.equal(stats.longestStreak, 1);
  assert.equal(stats.bestDay.count, 5);
  assert.equal(stats.bestDay.date, '2024-03-02');
  assert.equal(stats.longestGap, 0);
  assert.equal(stats.peakMonth.label, 'Mar');
});

test('calculateStats handles all days active', () => {
  const days = [
    makeDay('2024-04-01', 3),
    makeDay('2024-04-02', 3),
    makeDay('2024-04-03', 3),
  ];
  const stats = calculateStats(makeWeeks(days));
  assert.equal(stats.longestStreak, 3);
  assert.equal(stats.currentStreak, 3);
  assert.equal(stats.longestGap, 0);
  assert.equal(stats.activityRate, 100);
});

test('calculateStats streak at period boundary', () => {
  // Streak starts from first day
  const days = [
    makeDay('2024-05-01', 4),
    makeDay('2024-05-02', 4),
    makeDay('2024-05-03', 4),
    makeDay('2024-05-04', 0),
    makeDay('2024-05-05', 2),
  ];
  const stats = calculateStats(makeWeeks(days));
  assert.equal(stats.longestStreak, 3);
});

test('calculateStats current streak grace — last day inactive does not break streak', () => {
  const days = [
    makeDay('2024-06-01', 2),
    makeDay('2024-06-02', 3),
    makeDay('2024-06-03', 0), // today, not yet contributed
  ];
  const stats = calculateStats(makeWeeks(days));
  // currentStreak skips trailing inactive day
  assert.equal(stats.currentStreak, 2);
});

test('calculateStats peak month tie-break picks latest month', () => {
  const days = [
    makeDay('2024-01-01', 5),
    makeDay('2024-01-02', 5),
    makeDay('2024-03-01', 5),
    makeDay('2024-03-02', 5),
  ];
  const stats = calculateStats(makeWeeks(days));
  // Jan = 10, Mar = 10 — tie goes to Mar (later)
  assert.equal(stats.peakMonth.label, 'Mar');
});

test('calculateStats best day tie-break picks latest date', () => {
  const days = [
    makeDay('2024-02-10', 8),
    makeDay('2024-02-15', 8),
    makeDay('2024-02-20', 8),
  ];
  const stats = calculateStats(makeWeeks(days));
  assert.equal(stats.bestDay.count, 8);
  assert.equal(stats.bestDay.date, '2024-02-20');
});

test('calculateStats longest gap excludes leading and trailing empty days', () => {
  const days = [
    makeDay('2024-07-01', 0), // leading
    makeDay('2024-07-02', 0), // leading
    makeDay('2024-07-03', 2), // first active
    makeDay('2024-07-04', 0),
    makeDay('2024-07-05', 0),
    makeDay('2024-07-06', 0), // gap of 3
    makeDay('2024-07-07', 2), // last active
    makeDay('2024-07-08', 0), // trailing
    makeDay('2024-07-09', 0), // trailing
  ];
  const stats = calculateStats(makeWeeks(days));
  assert.equal(stats.longestGap, 3);
});

test('calculateStats longest gap with multiple internal gaps picks longest', () => {
  const days = [
    makeDay('2024-08-01', 1),
    makeDay('2024-08-02', 0),
    makeDay('2024-08-03', 0), // gap 2
    makeDay('2024-08-04', 1),
    makeDay('2024-08-05', 0),
    makeDay('2024-08-06', 0),
    makeDay('2024-08-07', 0), // gap 3
    makeDay('2024-08-08', 1),
  ];
  const stats = calculateStats(makeWeeks(days));
  assert.equal(stats.longestGap, 3);
});

test('calculateStats daily average uses total days as denominator', () => {
  const days = [
    makeDay('2024-09-01', 10),
    makeDay('2024-09-02', 0),
    makeDay('2024-09-03', 0),
    makeDay('2024-09-04', 0),
    makeDay('2024-09-05', 0),
  ];
  const stats = calculateStats(makeWeeks(days));
  // 10 / 5 = 2.00
  assert.equal(stats.dailyAverage, 2.00);
});

test('calculateStats activity rate calculation', () => {
  const days = [
    makeDay('2024-10-01', 1),
    makeDay('2024-10-02', 0),
    makeDay('2024-10-03', 1),
    makeDay('2024-10-04', 0),
  ];
  const stats = calculateStats(makeWeeks(days));
  // 2 active / 4 total = 50.0%
  assert.equal(stats.activityRate, 50.0);
});

test('calculateStats handles data from multiple weeks', () => {
  const result = calculateStats(fixture.contributions.weeks);
  assert.ok(result.total > 0);
  assert.ok(result.longestStreak >= 0);
  assert.ok(result.activityRate >= 0 && result.activityRate <= 100);
  assert.ok(result.peakMonth.label !== undefined);
});

test('calculateStats total matches manual sum', () => {
  const days = [
    makeDay('2024-11-01', 3),
    makeDay('2024-11-02', 7),
    makeDay('2024-11-03', 0),
    makeDay('2024-11-04', 12),
  ];
  const stats = calculateStats(makeWeeks(days));
  assert.equal(stats.total, 22);
});
