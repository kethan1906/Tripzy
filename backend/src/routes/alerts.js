const express = require('express');
const { getAlerts, refreshAlerts, createAlert, markRead, markAllRead, deleteAlert } = require('../controllers/alertController');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);
router.route('/').get(getAlerts).post(createAlert);
router.post('/refresh', refreshAlerts);
router.put('/read-all', markAllRead);
router.put('/:id/read', markRead);
router.delete('/:id', deleteAlert);

module.exports = router;
