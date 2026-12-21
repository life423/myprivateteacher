// The tutor's progress reports (server/ai/progressReportRoutes.js).
async function request(path = '', { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch(`/api/progress-reports${path}`, { method, credentials: 'same-origin', cache: 'no-store', signal, ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Could not connect. Your writing is still here. Please try again.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw Object.assign(new Error(response.status === 401 ? 'Sign in again to continue.' : data?.error || 'Progress reports are not available right now.'), { status: response.status });
  return data || {};
}
const id = (value) => `/${encodeURIComponent(value)}`;
export const listReports = (signal) => request('', { signal });
export const draftReport = async (body) => (await request('', { method: 'POST', body })).report;
export const getReport = async (reportId, signal) => (await request(id(reportId), { signal })).report;
export const saveReport = async (reportId, body) => (await request(id(reportId), { method: 'PUT', body })).report;
export const deleteReport = (reportId) => request(id(reportId), { method: 'DELETE' });
export const gatherReport = (body, signal) => request('/gather', { method: 'POST', body, signal });
