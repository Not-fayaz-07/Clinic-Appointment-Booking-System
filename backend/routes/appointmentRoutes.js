const express = require('express');
const {
  getAppointments,
  getAppointmentById,
  createAppointment,
  updateAppointment,
  cancelAppointment,
  getPatientAppointments
} = require('../controllers/appointmentController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const {
  validateAppointmentCreation,
  validateAppointmentUpdate,
  validateMongoId,
  validatePaginationParams,
  validateDateRange
} = require('../middleware/validation');

const router = express.Router();

// All routes are protected
router.use(authenticateToken);

// General appointment routes
router.get('/', validatePaginationParams, validateDateRange, getAppointments);

// Patient-specific appointments (place before '/:id' to avoid conflicts)
router.get('/patient/:patientId', 
  validateMongoId('patientId'),
  validatePaginationParams,
  getPatientAppointments
);

router.get('/:id', validateMongoId(), getAppointmentById);
router.post('/', validateAppointmentCreation, createAppointment);
router.put('/:id', validateAppointmentUpdate, updateAppointment);
router.delete('/:id', validateMongoId(), cancelAppointment);

module.exports = router;