import { readError } from './apiClient';

/** A failed fetch Response as a throwable Error, carrying the API's own message (parsed by readError). */
export async function responseError(res: Response): Promise<Error> {
  return new Error(await readError(res, 'Request failed'));
}
