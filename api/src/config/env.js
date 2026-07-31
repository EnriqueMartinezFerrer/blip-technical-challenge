import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const envFilePath = path.resolve(currentDir, '../../.env');

function loadDotEnvFile() {
  if (!existsSync(envFilePath)) {
    return;
  }

  const lines = readFileSync(envFilePath, 'utf-8').split('\n');

  for (const line of lines) {
    const trimmedLine = line.trim();

    if (!trimmedLine || trimmedLine.startsWith('#')) {
      continue;
    }

    const separatorIndex = trimmedLine.indexOf('=');
    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmedLine.slice(0, separatorIndex).trim();
    const value = trimmedLine.slice(separatorIndex + 1).trim();

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

function toPositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

loadDotEnvFile();

export const env = {
  port: toPositiveInt(process.env.PORT, 3000),
  githubToken: process.env.GITHUB_TOKEN?.trim() || undefined,
  githubOrg: process.env.GITHUB_ORG?.trim() || 'takenet',
  githubApiBaseUrl: process.env.GITHUB_API_BASE_URL?.trim() || 'https://api.github.com',
  requestTimeoutMs: toPositiveInt(process.env.REQUEST_TIMEOUT_MS, 8000),
  cacheTtlMs: toPositiveInt(process.env.CACHE_TTL_MS, 600000),
};
