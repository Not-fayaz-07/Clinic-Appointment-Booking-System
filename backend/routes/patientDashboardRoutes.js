const express = require('express');
const {
  getDashboardData,
  getUpcomingAppointments,
  getAppointmentHistory,
  getFavoriteDoctors,
  getHealthSummary
} = require('../controllers/patientDashboardController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { validatePaginationParams } = require('../middleware/validation');

const router = express.Router();

// All routes require patient authentication
router.use(authenticateToken);
router.use(authorizeRoles('patient'));

// Dashboard routes
router.get('/', getDashboardData);
router.get('/upcoming', getUpcomingAppointments);
router.get('/history', validatePaginationParams, getAppointmentHistory);
router.get('/favorite-doctors', getFavoriteDoctors);
router.get('/health-summary', getHealthSummary);

module.exports = router;