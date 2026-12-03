// Safety check. The Firebase Auth emulator accepts ANY login token without checking it, so if
// FIREBASE_AUTH_EMULATOR_HOST is ever set on a live server, anyone could log in as anyone.
// This stops the server from starting in that situation.
const host = process.env.FIREBASE_AUTH_EMULATOR_HOST

if (host) {
  const onThisComputer = /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host)

  if (process.env.NODE_ENV === 'production' || !onThisComputer) {
    throw new Error(
      'FIREBASE_AUTH_EMULATOR_HOST is set. This turns off login security and must only be used on your own computer. Remove it.'
    )
  }
  console.warn('OFFLINE MODE: logins are checked by the local Firebase Auth emulator, not by Firebase.')
}
