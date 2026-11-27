import { request } from './files'

// Deletes the account, files, history and payment records on the server.
export async function deleteAccount() {
  await request('/account', { method: 'DELETE' })
}
