import { cloudgate } from './cloudgate';
// Configure existing, verified workflow actions. This starter creates no backend.
const listAction = import.meta.env.VITE_BUSINESS_REQUESTS_LIST_ACTION;
const createAction = import.meta.env.VITE_BUSINESS_REQUESTS_CREATE_ACTION;
export const canListRequests = !!listAction;
export const canCreateRequest = !!createAction;
export async function listRequests() {
  if (!listAction) return [];
  const result = await cloudgate.gateway.get(listAction);
  if (!Array.isArray(result?.items)) throw new Error('The request list action must return an items array.');
  return result.items;
}
export async function createRequest(input) {
  if (!createAction) throw new Error('Request submission is not connected yet. Please contact the business.');
  const result = await cloudgate.gateway.post(createAction, input);
  if (!result?.id || !result?.title) throw new Error('Submission could not be confirmed. Check your requests before trying again.');
  return result;
}
