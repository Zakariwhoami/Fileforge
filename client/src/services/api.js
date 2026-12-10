
import { auth } from '../firebase/config'
import { API_ROOT } from '../config'

export async function syncUser() {
  const currentUser = auth.currentUser

  if (!currentUser) {
    throw new Error('No authenticated user found')
  }

  const token = await currentUser.getIdToken()

  const response = await fetch(`${API_ROOT}/api/auth/sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    }
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.message || 'User synchronization failed')
  }

  return data
}
