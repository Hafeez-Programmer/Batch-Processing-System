// Auth controller (Phase 03: Login, Logout, Session user)

async function login(req, res, next) {
  try {
    // TODO (Phase 03): Verify email & bcrypt password against MySQL users table
    return res.status(501).json({ message: 'Login endpoint initialized — pending Phase 03 implementation' });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    req.session.destroy((err) => {
      if (err) return next(err);
      res.clearCookie('connect.sid');
      return res.json({ message: 'Logged out successfully' });
    });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res) {
  return res.json({ user: req.session.user || null });
}

module.exports = {
  login,
  logout,
  me,
};
