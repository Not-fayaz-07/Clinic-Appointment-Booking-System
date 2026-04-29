const { body, validationResult, param, query } = require('express-validator');

// Handle validation errors
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(error => ({
        field: error.path,
        message: error.msg,
        value: error.value
      }))
    });
  }
  
  next();
};

// User registration validation
const validateUserRegistration = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),
  
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one lowercase letter, one uppercase letter, and one number'),
  
  body('phone')
    .trim()
    .isMobilePhone()
    .withMessage('Please provide a valid phone number'),
  
  body('role')
    .isIn(['patient', 'doctor'])
    .withMessage('Role must be either patient or doctor'),
  
  body('specialization')
    .if(body('role').equals('doctor'))
    .trim()
    .isLength({ min: 2 })
    .withMessage('Specialization is required for doctors'),
  
  handleValidationErrors
];

// User login validation
const validateUserLogin = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  
  handleValidationErrors
];

// Appointment creation validation
const validateAppointmentCreation = [
  body('doctorId')
    .isMongoId()
    .withMessage('Please provide a valid doctor ID'),
  
  body('appointmentDate')
    .isISO8601()
    .toDate()
    .custom((date) => {
      const now = new Date();
      if (date <= now) {
        throw new Error('Appointment date must be in the future');
      }
      
      // Check if appointment is not more than 3 months in advance
      const threeMonthsFromNow = new Date();
      threeMonthsFromNow.setMonth(threeMonthsFromNow.getMonth() + 3);
      
      if (date > threeMonthsFromNow) {
        throw new Error('Appointment date cannot be more than 3 months in advance');
      }
      
      return true;
    }),
  
  body('appointmentType')
    .isIn(['consultation', 'follow-up', 'check-up', 'emergency'])
    .withMessage('Invalid appointment type'),
  
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters'),
  
  handleValidationErrors
];

// Appointment update validation
const validateAppointmentUpdate = [
  param('id')
    .isMongoId()
    .withMessage('Please provide a valid appointment ID'),
  
  body('appointmentDate')
    .optional()
    .isISO8601()
    .toDate()
    .custom((date) => {
      if (date && date <= new Date()) {
        throw new Error('Appointment date must be in the future');
      }
      return true;
    }),
  
  body('status')
    .optional()
    .isIn(['pending', 'confirmed', 'cancelled', 'completed', 'no-show'])
    .withMessage('Invalid status'),
  
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters'),
  
  handleValidationErrors
];

// MongoDB ObjectId validation
const validateMongoId = (paramName = 'id') => [
  param(paramName)
    .isMongoId()
    .withMessage(`Please provide a valid ${paramName}`),
  
  handleValidationErrors
];

// Query parameters validation
const validatePaginationParams = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  
  handleValidationErrors
];

// Date range validation
const validateDateRange = [
  query('startDate')
    .optional()
    .isISO8601()
    .withMessage('Start date must be a valid date'),
  
  query('endDate')
    .optional()
    .isISO8601()
    .withMessage('End date must be a valid date')
    .custom((endDate, { req }) => {
      if (endDate && req.query.startDate) {
        if (new Date(endDate) <= new Date(req.query.startDate)) {
          throw new Error('End date must be after start date');
        }
      }
      return true;
    }),
  
  handleValidationErrors
];

module.exports = {
  validateUserRegistration,
  validateUserLogin,
  validateAppointmentCreation,
  validateAppointmentUpdate,
  validateMongoId,
  validatePaginationParams,
  validateDateRange,
  handleValidationErrors
};