const express = require('express');
const adminController = require('../controllers/admin.controller');
const { requireRole } = require('../middleware/auth.middleware');

const router = express.Router();

router.get('/users', requireRole('admin'), adminController.listUsers);
router.post('/users', requireRole('admin'), adminController.createUser);
router.put('/users/:id', requireRole('admin'), adminController.updateUser);
router.delete('/users/:id', requireRole('admin'), adminController.deleteUser);
router.get('/workers', requireRole('admin', 'operator'), adminController.getWorkersStatus);

module.exports = router;
