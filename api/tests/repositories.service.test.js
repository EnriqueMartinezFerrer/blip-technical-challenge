import { describe, it, expect, beforeEach } from 'vitest';
import { getOldestCSharpRepositories, clearRepositoriesCache } from '../src/services/repositories.service.js';

function buildRepo(overrides = {}) {
  const fullName = overrides.full_name ?? 'takenet/example';
  return {
    full_name: fullName,
    description: 'A repo',
    owner: { avatar_url: 'https://avatars.githubusercontent.com/u/1' },
    created_at: '2020-01-01T00:00:00Z',
    language: 'C#',
    html_url: `https://github.com/${fullName}`,
    ...overrides,
  };
}

beforeEach(() => {
  clearRepositoriesCache();
});

describe('getOldestCSharpRepositories', () => {
  it('returns five normalized repositories', async () => {
    const repos = Array.from({ length: 5 }, (_, i) =>
      buildRepo({ full_name: `takenet/repo-${i}`, created_at: `2020-01-0${i + 1}T00:00:00Z` }),
    );
    const fetchPage = async (page) => (page === 1 ? repos : []);

    const result = await getOldestCSharpRepositories({ fetchPage });

    expect(result).toHaveLength(5);
    expect(result[0]).toEqual({
      fullName: 'takenet/repo-0',
      description: 'A repo',
      avatarUrl: 'https://avatars.githubusercontent.com/u/1',
      createdAt: '2020-01-01T00:00:00Z',
      language: 'C#',
      repositoryUrl: 'https://github.com/takenet/repo-0',
    });
  });

  it('filters out repositories whose language is not C#', async () => {
    const repos = [
      ...Array.from({ length: 5 }, (_, i) =>
        buildRepo({ full_name: `takenet/cs-${i}`, created_at: `2020-01-0${i + 1}T00:00:00Z` }),
      ),
      buildRepo({ full_name: 'takenet/js-repo', language: 'JavaScript', created_at: '2020-01-10T00:00:00Z' }),
    ];
    const fetchPage = async (page) => (page === 1 ? repos : []);

    const result = await getOldestCSharpRepositories({ fetchPage });

    expect(result.every((repo) => repo.language === 'C#')).toBe(true);
    expect(result.find((repo) => repo.fullName === 'takenet/js-repo')).toBeUndefined();
  });

  it('orders results by createdAt ascending', async () => {
    const repos = [
      buildRepo({ full_name: 'takenet/c', created_at: '2020-03-01T00:00:00Z' }),
      buildRepo({ full_name: 'takenet/a', created_at: '2020-01-01T00:00:00Z' }),
      buildRepo({ full_name: 'takenet/e', created_at: '2020-05-01T00:00:00Z' }),
      buildRepo({ full_name: 'takenet/b', created_at: '2020-02-01T00:00:00Z' }),
      buildRepo({ full_name: 'takenet/d', created_at: '2020-04-01T00:00:00Z' }),
    ];
    const fetchPage = async (page) => (page === 1 ? repos : []);

    const result = await getOldestCSharpRepositories({ fetchPage });

    expect(result.map((repo) => repo.fullName)).toEqual([
      'takenet/a',
      'takenet/b',
      'takenet/c',
      'takenet/d',
      'takenet/e',
    ]);
  });

  it('walks additional pages when the first page does not contain five matches', async () => {
    const pageOne = [
      ...Array.from({ length: 98 }, (_, i) => buildRepo({ full_name: `takenet/other-${i}`, language: 'JavaScript' })),
      buildRepo({ full_name: 'takenet/cs-1', created_at: '2020-01-01T00:00:00Z' }),
      buildRepo({ full_name: 'takenet/cs-2', created_at: '2020-01-02T00:00:00Z' }),
    ];
    const pageTwo = [
      buildRepo({ full_name: 'takenet/cs-3', created_at: '2020-01-03T00:00:00Z' }),
      buildRepo({ full_name: 'takenet/cs-4', created_at: '2020-01-04T00:00:00Z' }),
      buildRepo({ full_name: 'takenet/cs-5', created_at: '2020-01-05T00:00:00Z' }),
    ];
    let calls = 0;
    const fetchPage = async (page) => {
      calls += 1;
      if (page === 1) return pageOne;
      if (page === 2) return pageTwo;
      return [];
    };

    const result = await getOldestCSharpRepositories({ fetchPage });

    expect(calls).toBe(2);
    expect(result).toHaveLength(5);
    expect(result.map((repo) => repo.fullName)).toEqual([
      'takenet/cs-1',
      'takenet/cs-2',
      'takenet/cs-3',
      'takenet/cs-4',
      'takenet/cs-5',
    ]);
  });

  it('stops requesting pages once five matches are found', async () => {
    const pageOne = Array.from({ length: 100 }, (_, i) =>
      buildRepo({
        full_name: `takenet/repo-${i}`,
        language: i < 5 ? 'C#' : 'JavaScript',
        created_at: `2020-01-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
      }),
    );
    let calls = 0;
    const fetchPage = async () => {
      calls += 1;
      return pageOne;
    };

    await getOldestCSharpRepositories({ fetchPage });

    expect(calls).toBe(1);
  });

  it('falls back to the default description when it is null', async () => {
    const repos = [buildRepo({ description: null })];
    const fetchPage = async (page) => (page === 1 ? repos : []);

    const result = await getOldestCSharpRepositories({ fetchPage });

    expect(result[0].description).toBe('Sin descripción disponible.');
  });

  it('uses owner.avatar_url for the avatarUrl field', async () => {
    const repos = [buildRepo({ owner: { avatar_url: 'https://avatars.githubusercontent.com/u/42' } })];
    const fetchPage = async (page) => (page === 1 ? repos : []);

    const result = await getOldestCSharpRepositories({ fetchPage });

    expect(result[0].avatarUrl).toBe('https://avatars.githubusercontent.com/u/42');
  });
});
