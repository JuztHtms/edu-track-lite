import { apiRequest } from '../core/api.js';

export async function searchAcademicPublications({
  query,
  page = 1,
  perPage = 10,
  fromYear = '',
}) {
  const response = await apiRequest('openalex_search.php', {
    method: 'GET',
    query: {
      q: query,
      page,
      per_page: perPage,
      from_year: fromYear,
    },
  });

  return {
    query: response?.query || query,
    page: Number(response?.page || page),
    perPage: Number(response?.per_page || perPage),
    total: Number(response?.total || 0),
    results: Array.isArray(response?.data) ? response.data : [],
  };
}
