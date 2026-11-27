import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  updateProfile
} from 'firebase/auth'

import { auth } from '../firebase/config'

const googleProvider = new GoogleAuthProvider()

export async function registerUser(name, email, password) {
  try {
    const result = await createUserWithEmailAndPassword(auth, email, password)

    await updateProfile(result.user, { displayName: name })

    // Ask the new user to confirm their email. A failure here must never block sign-up.
    await sendEmailVerification(result.user).catch((err) => {
      console.error('Could not send the verification email:', err.code)
    })

    return result.user
  } catch (error) {
    console.error('Registration error:', error.code, error.message)
    throw error
  }
}

export async function loginUser(email, password) {
  try {
    const result = await signInWithEmailAndPassword(auth, email, password)
    return result.user
  } catch (error) {
    console.error('Login error:', error.code, error.message)
    throw error
  }
}

export async function googleLogin() {
  const result = await signInWithPopup(auth, googleProvider)
  return result.user
}

export async function resetPassword(email) {
  return sendPasswordResetEmail(auth, email)
}

export async function logoutUser() {
  return signOut(auth)
}

export async function resendVerification() {
  const user = auth.currentUser
  if (!user) throw new Error('Log in first.')
  await sendEmailVerification(user)
}

// Checks again whether the email has been verified and refreshes the login token.
export async function refreshVerification() {
  const user = auth.currentUser
  if (!user) return false
  await user.reload()
  await user.getIdToken(true)
  return user.emailVerified
}
