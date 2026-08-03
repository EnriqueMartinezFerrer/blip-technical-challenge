import { fetchOrgRepositoriesPage } from '../clients/github.client.js';
import { env } from '../config/env.js';

const TARGET_LANGUAGE = 'C#';
const TARGET_COUNT = 5;
const GITHUB_MAX_PAGE_SIZE = 100;
const DEFAULT_DESCRIPTION = 'Sin descripción disponible.';

let cachedRepositories = null;
let cachedAt = 0;

export function clearRepositoriesCache() {
  cachedRepositories = null;
  cachedAt = 0;
}

function isCacheValid() {
  return cachedRepositories !== null && Date.now() - cachedAt < env.cacheTtlMs;
}

function normalizeRepository(repo) {
  return {
    fullName: repo.full_name,
    description: repo.description?.trim() ? repo.description : DEFAULT_DESCRIPTION,
    avatarUrl: repo.owner?.avatar_url ?? null,
    createdAt: repo.created_at,
    language: repo.language,
    repositoryUrl: repo.html_url,
  };
}

async function collectOldestCSharpRepositories(fetchPage) {
  const matches = [];
  let page = 1;

  // Sigue paginando hasta encontrar cinco repositorios de C# o llegar a la última página.
  while (true) {
    const repos = await fetchPage(page);
    matches.push(...repos.filter((repo) => repo.language === TARGET_LANGUAGE));

    const isLastPage = repos.length < GITHUB_MAX_PAGE_SIZE;
    if (matches.length >= TARGET_COUNT || isLastPage) {
      break;
    }

    page += 1;
  }

  // Nos quedamos con los cinco más antiguos una vez ordenados por fecha de creación.
  return matches
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    .slice(0, TARGET_COUNT);
}

function defaultFetchPage(page) {
  return fetchOrgRepositoriesPage({
    baseUrl: env.githubApiBaseUrl,
    org: env.githubOrg,
    page,
    token: env.githubToken,
    timeoutMs: env.requestTimeoutMs,
  });
}

export async function getOldestCSharpRepositories({ fetchPage = defaultFetchPage } = {}) {
  // Evita consultar GitHub de nuevo mientras la caché siga siendo válida.
  if (isCacheValid()) {
    return cachedRepositories;
  }

  const repos = await collectOldestCSharpRepositories(fetchPage);
  cachedRepositories = repos.map(normalizeRepository);
  cachedAt = Date.now();

  return cachedRepositories;
}
