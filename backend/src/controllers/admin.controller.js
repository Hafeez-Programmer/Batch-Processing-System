// Admin controller (User management, all batches, worker status)

async function listUsers(_req, res, next) {
  try {
    // TODO (Phase 03): Query users table without password hashes
    return res.json({ users: [] });
  } catch (err) {
    return next(err);
  }
}

async function getWorkersStatus(_req, res, next) {
  try {
    // TODO (Phase 06): Inspect active workers via Redis / BullMQ
    return res.json({ workers: [] });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listUsers,
  getWorkersStatus,
};
