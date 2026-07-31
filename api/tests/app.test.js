import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearRepositoriesCache } from '../src/services/repositories.service.js';

const app = createApp();

function githubRepo(overrides = {}) {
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

function jsonResponse(body, { ok = true, status = 200 } = {}) {
  return { ok, status, json: async () => body };
}

beforeEach(() => {
  clearRepositoriesCache();
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('GET /health', () => {
  it('responds with 200 and status ok', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });
});

describe('GET /api/repositories', () => {
  it('returns 200 with five repositories', async () => {
    const repos = Array.from({ length: 5 }, (_, i) =>
      githubRepo({ full_name: `takenet/repo-${i}`, created_at: `2020-01-0${i + 1}T00:00:00Z` }),
    );
    fetch.mockResolvedValueOnce(jsonResponse(repos));

    const response = await request(app).get('/api/repositories');

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.repositories)).toBe(true);
    expect(response.body.repositories).toHaveLength(5);
    expect(response.body.count).toBe(5);
  });

  it('returns 502 when GitHub responds with an error', async () => {
    fetch.mockResolvedValueOnce(jsonResponse({ message: 'Server error' }, { ok: false, status: 500 }));

    const response = await request(app).get('/api/repositories');

    expect(response.status).toBe(502);
    expect(response.body.error.code).toBe('GITHUB_API_ERROR');
  });

  it('returns 502 when GitHub responds with an invalid JSON body', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Unexpected end of JSON input');
      },
    });

    const response = await request(app).get('/api/repositories');

    expect(response.status).toBe(502);
    expect(response.body.error.code).toBe('GITHUB_API_ERROR');
  });

  it('returns 504 when the request to GitHub times out', async () => {
    const abortError = Object.assign(new Error('The operation was aborted'), { name: 'AbortError' });
    fetch.mockRejectedValueOnce(abortError);

    const response = await request(app).get('/api/repositories');

    expect(response.status).toBe(504);
    expect(response.body.error.code).toBe('GITHUB_API_TIMEOUT');
  });

  it('serves the second request from the cache without calling GitHub again', async () => {
    const repos = Array.from({ length: 5 }, (_, i) => githubRepo({ full_name: `takenet/repo-${i}` }));
    fetch.mockResolvedValueOnce(jsonResponse(repos));

    const first = await request(app).get('/api/repositories');
    const second = await request(app).get('/api/repositories');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('Unknown routes', () => {
  it('returns 404 for a route that does not exist', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
