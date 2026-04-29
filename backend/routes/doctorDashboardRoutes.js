const express = require('express');
const {
  getDashboardData,
  getTodayAppointments,
  updateAppointmentStatus,
  getAppointmentStatistics,
  getPatientList
} = require('../controllers/doctorDashboardController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const {
  validateMongoId,
  validatePaginationParams,
  validateDateRange
} = require('../middleware/validation');

const router = express.Router();

// All routes require doctor authentication
router.use(authenticateToken);
router.use(authorizeRoles('doctor'));

// Dashboard routes
router.get('/', getDashboardData);
router.get('/today', getTodayAppointments);
router.get('/statistics', validateDateRange, getAppointmentStatistics);
router.get('/patients', validatePaginationParams, getPatientList);

// Appointment management
router.patch('/appointments/:appointmentId/status',
  validateMongoId('appointmentId'),
  updateAppointmentStatus
);

module.exports = router;