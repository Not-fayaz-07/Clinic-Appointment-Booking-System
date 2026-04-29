const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const User = require('../models/User');

// Get all appointments (with filters)
const getAppointments = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      patientId,
      doctorId,
      startDate,
      endDate
    } = req.query;

    let query = {};

    // Role-based filtering
    if (req.user.role === 'patient') {
      query.patientId = req.user._id;
    } else if (req.user.role === 'doctor') {
      const doctor = await Doctor.findOne({ userId: req.user._id });
      if (doctor) {
        query.doctorId = doctor._id;
      }
    }

    // Apply additional filters for admin or specific requests
    if (req.user.role === 'admin') {
      if (patientId) query.patientId = patientId;
      if (doctorId) query.doctorId = doctorId;
    }

    if (status) query.status = status;

    if (startDate && endDate) {
      query.appointmentDate = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const appointments = await Appointment.find(query)
      .populate('patientId', 'name email phone')
      .populate({
        path: 'doctorId',
        populate: {
          path: 'userId',
          select: 'name email phone'
        }
      })
      .sort({ appointmentDate: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const totalAppointments = await Appointment.countDocuments(query);

    const formattedAppointments = appointments.map(appointment => ({
      _id: appointment._id,
      patientName: appointment.patientId.name,
      patientEmail: appointment.patientId.email,
      patientPhone: appointment.patientId.phone,
      doctorName: appointment.doctorId.userId.name,
      doctorSpecialization: appointment.doctorId.specialization,
      appointmentDate: appointment.appointmentDate,
      appointmentType: appointment.appointmentType,
      status: appointment.status,
      notes: appointment.notes,
      consultationFee: appointment.consultationFee,
      paymentStatus: appointment.paymentStatus,
      createdAt: appointment.createdAt,
      updatedAt: appointment.updatedAt
    }));

    res.status(200).json({
      success: true,
      data: formattedAppointments,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalAppointments / parseInt(limit)),
        totalItems: totalAppointments,
        itemsPerPage: parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Get appointments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve appointments',
      error: error.message
    });
  }
};

// Get appointment by ID
const getAppointmentById = async (req, res) => {
  try {
    const { id } = req.params;

    const appointment = await Appointment.findById(id)
      .populate('patientId', 'name email phone profile')
      .populate({
        path: 'doctorId',
        populate: {
          path: 'userId',
          select: 'name email phone'
        }
      });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    // Check authorization
    const isPatient = req.user._id.toString() === appointment.patientId._id.toString();
    const isDoctor = appointment.doctorId.userId._id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isPatient && !isDoctor && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this appointment'
      });
    }

    res.status(200).json({
      success: true,
      data: appointment
    });

  } catch (error) {
    console.error('Get appointment by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve appointment',
      error: error.message
    });
  }
};

// Create new appointment
const createAppointment = async (req, res) => {
  try {
    const { doctorId, appointmentDate, appointmentType, notes } = req.body;
    const patientId = req.user._id;

    // Verify doctor exists
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found'
      });
    }

    if (!doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: 'Doctor is currently not available'
      });
    }

    // Check if appointment time conflicts with existing appointments
    const appointmentDateTime = new Date(appointmentDate);
    const conflictingAppointment = await Appointment.findOne({
      doctorId,
      appointmentDate: {
        $gte: new Date(appointmentDateTime.getTime() - 30 * 60000), // 30 minutes before
        $lt: new Date(appointmentDateTime.getTime() + 30 * 60000)   // 30 minutes after
      },
      status: { $in: ['pending', 'confirmed'] }
    });

    if (conflictingAppointment) {
      return res.status(400).json({
        success: false,
        message: 'This time slot is already booked. Please choose a different time.'
      });
    }

    // Check doctor availability for the day
    const dayOfWeek = appointmentDateTime
    .toLocaleDateString('en-US', { weekday: 'long' }) // returns e.g. "Monday"
    .toLowerCase();
    const availability = doctor.availability[dayOfWeek];

    if (!availability || !availability.available) {
      return res.status(400).json({
        success: false,
        message: `Doctor is not available on ${dayOfWeek}s`
      });
    }

    // Create appointment
    const appointment = new Appointment({
      patientId,
      doctorId,
      appointmentDate: appointmentDateTime,
      appointmentType: appointmentType || 'consultation',
      notes: notes || '',
      consultationFee: doctor.consultationFee
    });

    await appointment.save();

    // Populate the created appointment for response
    const populatedAppointment = await Appointment.findById(appointment._id)
      .populate('patientId', 'name email phone')
      .populate({
        path: 'doctorId',
        populate: {
          path: 'userId',
          select: 'name specialization'
        }
      });

    res.status(201).json({
      success: true,
      message: 'Appointment created successfully',
      data: populatedAppointment
    });

  } catch (error) {
    console.error('Create appointment error:', error);
    
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'This appointment time is already booked'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Failed to create appointment',
      error: error.message,
      stack: error.stack 

    });
  }
};

// Update appointment
const updateAppointment = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    // Authorization check
    const doctor = await Doctor.findById(appointment.doctorId);
    const isPatient = req.user._id.toString() === appointment.patientId.toString();
    const isDoctor = doctor.userId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isPatient && !isDoctor && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this appointment'
      });
    }

    // Restrict certain updates based on role
    if (req.user.role === 'patient') {
      // Patients can only update notes and cancel appointments
      const allowedFields = ['notes'];
      const filteredUpdate = {};
      
      allowedFields.forEach(field => {
        if (updateData[field] !== undefined) {
          filteredUpdate[field] = updateData[field];
        }
      });
      
      if (updateData.status === 'cancelled') {
        filteredUpdate.status = 'cancelled';
        filteredUpdate.cancelledBy = req.user._id;
        filteredUpdate.cancellationReason = updateData.cancellationReason || 'Cancelled by patient';
      }
      
      updateData = filteredUpdate;
    }

    // If updating appointment date, check for conflicts
    if (updateData.appointmentDate) {
      const newDateTime = new Date(updateData.appointmentDate);
      const conflictingAppointment = await Appointment.findOne({
        _id: { $ne: id },
        doctorId: appointment.doctorId,
        appointmentDate: {
          $gte: new Date(newDateTime.getTime() - 30 * 60000),
          $lt: new Date(newDateTime.getTime() + 30 * 60000)
        },
        status: { $in: ['pending', 'confirmed'] }
      });

      if (conflictingAppointment) {
        return res.status(400).json({
          success: false,
          message: 'This time slot is already booked'
        });
      }
    }

    const updatedAppointment = await Appointment.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    )
    .populate('patientId', 'name email phone')
    .populate({
      path: 'doctorId',
      populate: {
        path: 'userId',
        select: 'name specialization'
      }
    });

    res.status(200).json({
      success: true,
      message: 'Appointment updated successfully',
      data: updatedAppointment
    });

  } catch (error) {
    console.error('Update appointment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update appointment',
      error: error.message
    });
  }
};

// Cancel appointment
const cancelAppointment = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    if (appointment.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Appointment is already cancelled'
      });
    }

    if (appointment.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel a completed appointment'
      });
    }

    // Authorization check
    const doctor = await Doctor.findById(appointment.doctorId);
    const isPatient = req.user._id.toString() === appointment.patientId.toString();
    const isDoctor = doctor.userId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isPatient && !isDoctor && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to cancel this appointment'
      });
    }

    // Update appointment status
    appointment.status = 'cancelled';
    appointment.cancelledBy = req.user._id;
    appointment.cancellationReason = reason || `Cancelled by ${req.user.role}`;

    await appointment.save();

    res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully',
      data: appointment
    });

  } catch (error) {
    console.error('Cancel appointment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel appointment',
      error: error.message
    });
  }
};

// Get patient's appointments
const getPatientAppointments = async (req, res) => {
  try {
    const { patientId } = req.params;
    const { status, page = 1, limit = 10 } = req.query;

    // Authorization check
    if (req.user._id.toString() !== patientId && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view these appointments'
      });
    }

    const query = { patientId };
    if (status) query.status = status;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const appointments = await Appointment.find(query)
      .populate({
        path: 'doctorId',
        populate: {
          path: 'userId',
          select: 'name'
        }
      })
      .sort({ appointmentDate: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const totalAppointments = await Appointment.countDocuments(query);

    res.status(200).json({
      success: true,
      data: appointments,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalAppointments / parseInt(limit)),
        totalItems: totalAppointments,
        itemsPerPage: parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Get patient appointments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve appointments',
      error: error.message
    });
  }
};

module.exports = {
  getAppointments,
  getAppointmentById,
  createAppointment,
  updateAppointment,
  cancelAppointment,
  getPatientAppointments
};