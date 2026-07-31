import { getOldestCSharpRepositories } from '../services/repositories.service.js';

export async function getRepositories(req, res, next) {
  try {
    const repositories = await getOldestCSharpRepositories();
    res.status(200).json({ repositories, count: repositories.length });
  } catch (error) {
    next(error);
  }
}
