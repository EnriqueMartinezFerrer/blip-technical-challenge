import { AppError } from '../errors/app-error.js';

function githubApiError() {
  return new AppError('GITHUB_API_ERROR', 'No se pudieron obtener los repositorios de GitHub.', 502);
}

function githubApiTimeout() {
  return new AppError('GITHUB_API_TIMEOUT', 'GitHub tardó demasiado en responder.', 504);
}

function buildOrgReposUrl({ baseUrl, org, page }) {
  const url = new URL(`${baseUrl}/orgs/${org}/repos`);
  url.searchParams.set('type', 'public');
  url.searchParams.set('sort', 'created');
  url.searchParams.set('direction', 'asc');
  url.searchParams.set('per_page', '100');
  url.searchParams.set('page', String(page));
  return url;
}

function buildHeaders(token) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'blip-technical-challenge',
  };

  // El token es opcional, pero permite aumentar el límite de peticiones de GitHub.
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

export async function fetchOrgRepositoriesPage({ baseUrl, org, page, token, timeoutMs, fetchImpl = fetch }) {
  const url = buildOrgReposUrl({ baseUrl, org, page });
  const controller = new AbortController();
  // Cancela la petición para que el chatbot no quede esperando indefinidamente.
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetchImpl(url, {
      headers: buildHeaders(token),
      signal: controller.signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw githubApiTimeout();
    }
    throw githubApiError();
  } finally {
    clearTimeout(timeoutId);
  }

  // Comprobamos que la respuesta de GitHub sea válida antes de seguir procesándola.
  if (!response.ok) {
    throw githubApiError();
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw githubApiError();
  }

  if (!Array.isArray(data)) {
    throw githubApiError();
  }

  return data;
}
