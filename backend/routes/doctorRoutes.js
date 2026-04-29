const express = require('express');
const {
  getDoctors,
  getDoctorById,
  updateDoctor,
  getDoctorAppointments
} = require('../controllers/doctorController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const {
  validateMongoId,
  validatePaginationParams
} = require('../middleware/validation');

const router = express.Router();

// Public routes
router.get('/', validatePaginationParams, getDoctors);
router.get('/:id', validateMongoId(), getDoctorById);

// Protected routes
router.put('/:id', 
  authenticateToken, 
  validateMongoId(),
  updateDoctor
);

router.get('/:doctorId/appointments',
  authenticateToken,
  authorizeRoles('doctor', 'admin'),
  validateMongoId('doctorId'),
  validatePaginationParams,
  getDoctorAppointments
);

module.exports = router;