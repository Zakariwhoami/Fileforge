import fs from 'node:fs/promises'
import path from 'node:path'
import { getAuth } from 'firebase-admin/auth'
import pool from '../config/database.js'
import { OUT_DIR } from '../config/storage.js'

// Deletes the user's files, history, payment records and login.
export async function deleteAccount(req, res) {
  try {
    const userId = req.account?.userId
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Log in to continue.' })
    }
    if (req.account.role === 'admin') {
      return res.status(400).json({
        success: false,
        message: 'Admin accounts cannot be deleted here. Remove the admin role first.',
      })
    }

    const { rows: files } = await pool.query(
      'SELECT stored_name FROM jobs WHERE user_id = $1 AND stored_name IS NOT NULL',
      [userId]
    )
    await Promise.all(
      files.map((f) => fs.unlink(path.join(OUT_DIR, path.basename(f.stored_name))).catch(() => {}))
    )

    await pool.query('DELETE FROM jobs WHERE user_id = $1', [userId])
    await pool.query('DELETE FROM users WHERE id = $1', [userId]) // payment records go with it

    try {
      await getAuth().deleteUser(req.user.uid)
    } catch (err) {
      console.error('Could not delete the Firebase login:', err.message)
    }

    return res.json({ success: true })
  } catch (err) {
    console.error('deleteAccount error:', err)
    return res.status(500).json({ success: false, message: 'Could not delete the account. Try again.' })
  }
}
