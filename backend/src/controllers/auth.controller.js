const bcrypt = require('bcryptjs');
const { getStore } = require('../repositories/store');

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const store = getStore();
    const user = await store.findUserByEmail(String(email).trim());
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const isValid = await bcrypt.compare(String(password), user.password);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const sessionUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    req.session.user = sessionUser;
    return res.json({ user: sessionUser });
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

async function updateProfile(req, res, next) {
  try {
    const { name, password } = req.body || {};
    const store = getStore();
    const updatePayload = {};
    if (name && String(name).trim()) {
      updatePayload.name = String(name).trim();
    }
    if (password && String(password).length >= 6) {
      updatePayload.passwordHash = await bcrypt.hash(String(password), 10);
    }

    const updated = await store.updateUser(req.session.user.id, updatePayload);
    if (!updated) {
      return res.status(404).json({ error: 'User not found' });
    }

    req.session.user = {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
    };

    return res.json({ user: req.session.user });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  login,
  logout,
  me,
  updateProfile,
};
