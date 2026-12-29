import { get, set } from './cache.js';

const GITHUB_API = 'https://api.github.com';

function headers() {
  const token = process.env.GITHUB_TOKEN;
  const base = { 'User-Agent': '4ratakashi-profile-engine', Accept: 'application/vnd.github+json' };
  return token ? { ...base, Authorization: `Bearer ${token}` } : base;
}

async function request(url) {
  const res = await fetch(url, { headers: headers() });
  if (!res.ok) throw new Error(`GitHub API error ${res.status}: ${url}`);
  return res.json();
}

export async function fetchProfile(username) {
  const cached = await get(`profile_${username}`);
  if (cached) return cached;

  const data = await request(`${GITHUB_API}/users/${username}`);

  const profile = {
    username: data.login,
    displayName: data.name ?? data.login,
    bio: data.bio ?? null,
    location: data.location ?? null,
    publicRepos: data.public_repos,
    followers: data.followers,
    following: data.following,
    createdAt: data.created_at,
  };

  await set(`profile_${username}`, profile);
  return profile;
}

export async function fetchRepositories(username) {
  const cached = await get(`repos_${username}`);
  if (cached) return cached;

  const data = await request(
    `${GITHUB_API}/users/${username}/repos?per_page=100&sort=updated&type=owner`
  );

  const repos = data.map((repo) => ({
    name: repo.name,
    description: repo.description ?? null,
    language: repo.language ?? null,
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    isPrivate: repo.private,
    isFork: repo.fork,
    updatedAt: repo.updated_at,
  }));

  await set(`repos_${username}`, repos);
  return repos;
}

export async function fetchContributions(username) {
  const cached = await get(`contributions_${username}`);
  if (cached) return cached;

  // GitHub REST API does not expose contribution calendar data.
  // The contributions endpoint requires GraphQL with authentication.
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.warn('GITHUB_TOKEN not set — contribution data unavailable.');
    return { weeks: [] };
  }

  const query = `{
    user(login: "${username}") {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }`;

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });

  if (!res.ok) throw new Error(`GitHub GraphQL error ${res.status}`);

  const json = await res.json();
  if (json.errors) throw new Error(`GitHub GraphQL: ${json.errors[0].message}`);

  const calendar = json.data.user.contributionsCollection.contributionCalendar;
  const contributions = {
    total: calendar.totalContributions,
    weeks: calendar.weeks.map((week) => ({
      days: week.contributionDays.map((day) => ({
        date: day.date,
        count: day.contributionCount,
        level: day.contributionLevel,
      })),
    })),
  };

  await set(`contributions_${username}`, contributions);
  return contributions;
}

export async function fetchStats(username) {
  const [profile, repos] = await Promise.all([
    fetchProfile(username),
    fetchRepositories(username),
  ]);

  const ownRepos = repos.filter((r) => !r.isFork);
  const totalStars = ownRepos.reduce((sum, r) => sum + r.stars, 0);
  const totalForks = ownRepos.reduce((sum, r) => sum + r.forks, 0);

  const languageCounts = {};
  for (const repo of ownRepos) {
    if (repo.language) languageCounts[repo.language] = (languageCounts[repo.language] ?? 0) + 1;
  }
  const topLanguages = Object.entries(languageCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([language, count]) => ({ language, count }));

  return {
    publicRepos: profile.publicRepos,
    followers: profile.followers,
    totalStars,
    totalForks,
    topLanguages,
  };
}
