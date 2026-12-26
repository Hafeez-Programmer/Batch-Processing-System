const bcrypt = require('bcryptjs');
const { getStore } = require('../repositories/store');
const { listOnlineWorkers } = require('../services/workerRegistry.service');

async function listUsers(_req, res, next) {
  try {
    const store = getStore();
    const users = await store.listUsers();
    return res.json({ users });
  } catch (err) {
    return next(err);
  }
}

async function createUser(req, res, next) {
  try {
    const { name, email, password, role = 'operator' } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }
    if (!['operator', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Role must be operator or admin' });
    }

    const store = getStore();
    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await store.createUser({
      name: String(name).trim(),
      email: String(email).trim(),
      passwordHash,
      role,
    });
    return res.status(201).json({ user });
  } catch (err) {
    if (err.code === '23505' || err.code === 'ER_DUP_ENTRY') {
      err.statusCode = 409;
      err.message = 'Email already exists';
    }
    return next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { name, role, password } = req.body || {};
    if (role && !['operator', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Role must be operator or admin' });
    }

    const store = getStore();
    const payload = {};
    if (name !== undefined) payload.name = String(name).trim();
    if (role !== undefined) payload.role = role;
    if (password) payload.passwordHash = await bcrypt.hash(String(password), 10);

    const updated = await store.updateUser(id, payload);
    if (!updated) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({ user: updated });
  } catch (err) {
    return next(err);
  }
}

async function deleteUser(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (id === req.session.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own account' });
    }

    const store = getStore();
    const deleted = await store.deleteUser(id);
    if (!deleted) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({ message: 'User deleted' });
  } catch (err) {
    return next(err);
  }
}

async function getWorkersStatus(_req, res, next) {
  try {
    const workers = await listOnlineWorkers();
    return res.json({ workers });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listUsers,
  createUser,
  updateUser,
  deleteUser,
  getWorkersStatus,
};
