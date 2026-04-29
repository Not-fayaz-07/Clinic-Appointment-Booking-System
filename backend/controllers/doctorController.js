const Doctor = require('../models/Doctor');
const User = require('../models/User');
const Appointment = require('../models/Appointment');

// Get all doctors
const getDoctors = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      specialization,
      isAvailable,
      sortBy = 'name',
      sortOrder = 'asc'
    } = req.query;

    const query = { isVerified: true };

    // Apply filters
    if (specialization) {
      query.specialization = { $regex: specialization, $options: 'i' };
    }

    if (isAvailable !== undefined) {
      query.isAvailable = isAvailable === 'true';
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Build sort object
    const sort = {};
    if (sortBy === 'name') {
      sort['userId.name'] = sortOrder === 'desc' ? -1 : 1;
    } else if (sortBy === 'rating') {
      sort['rating.average'] = sortOrder === 'desc' ? -1 : 1;
    } else if (sortBy === 'experience') {
      sort.experience = sortOrder === 'desc' ? -1 : 1;
    } else {
      sort[sortBy] = sortOrder === 'desc' ? -1 : 1;
    }

    // Get doctors with user details
    const doctors = await Doctor.find(query)
      .populate({
        path: 'userId',
        select: 'name email phone profile',
        match: { isActive: true }
      })
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit));

    // Filter out doctors whose user accounts are inactive
    const activeDoctors = doctors.filter(doctor => doctor.userId);

    // Get total count for pagination
    const totalDoctors = await Doctor.countDocuments(query);

    res.status(200).json({
      success: true,
      data: activeDoctors.map(doctor => ({
        _id: doctor._id,
        name: doctor.userId.name,
        email: doctor.userId.email,
        phone: doctor.userId.phone,
        specialization: doctor.specialization,
        experience: doctor.experience,
        consultationFee: doctor.consultationFee,
        rating: doctor.rating,
        availability: doctor.availability,
        isAvailable: doctor.isAvailable,
        qualifications: doctor.qualifications
      })),
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalDoctors / parseInt(limit)),
        totalItems: totalDoctors,
        itemsPerPage: parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Get doctors error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve doctors',
      error: error.message
    });
  }
};

// Get doctor by ID
const getDoctorById = async (req, res) => {
  try {
    const { id } = req.params;

    const doctor = await Doctor.findById(id)
      .populate('userId', 'name email phone profile');

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found'
      });
    }

    if (!doctor.userId || !doctor.userId.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Doctor account is not active'
      });
    }

    // Get appointment statistics
    const appointmentStats = await Appointment.aggregate([
      { $match: { doctorId: doctor._id } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const stats = {
      totalAppointments: 0,
      completedAppointments: 0,
      cancelledAppointments: 0
    };

    appointmentStats.forEach(stat => {
      stats.totalAppointments += stat.count;
      if (stat._id === 'completed') stats.completedAppointments = stat.count;
      if (stat._id === 'cancelled') stats.cancelledAppointments = stat.count;
    });

    res.status(200).json({
      success: true,
      data: {
        _id: doctor._id,
        name: doctor.userId.name,
        email: doctor.userId.email,
        phone: doctor.userId.phone,
        specialization: doctor.specialization,
        experience: doctor.experience,
        consultationFee: doctor.consultationFee,
        rating: doctor.rating,
        availability: doctor.availability,
        isAvailable: doctor.isAvailable,
        qualifications: doctor.qualifications,
        licenseNumber: doctor.licenseNumber,
        profile: doctor.userId.profile,
        stats
      }
    });

  } catch (error) {
    console.error('Get doctor by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve doctor',
      error: error.message
    });
  }
};

// Update doctor profile
const updateDoctor = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const doctor = await Doctor.findById(id);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found'
      });
    }

    // Check if the requesting user is the doctor or an admin
    if (doctor.userId.toString() !== userId.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this doctor profile'
      });
    }

    const updateData = req.body;
    
    // Remove fields that shouldn't be updated directly
    delete updateData.userId;
    delete updateData.rating;
    delete updateData.isVerified;

    const updatedDoctor = await Doctor.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    ).populate('userId', 'name email phone');

    res.status(200).json({
      success: true,
      message: 'Doctor profile updated successfully',
      data: updatedDoctor
    });

  } catch (error) {
    console.error('Update doctor error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update doctor profile',
      error: error.message
    });
  }
};

// Get doctor's appointments
const getDoctorAppointments = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const {
      page = 1,
      limit = 10,
      status,
      startDate,
      endDate
    } = req.query;

    // Check if requesting user is the doctor or admin
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found'
      });
    }

    if (doctor.userId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view these appointments'
      });
    }

    const query = { doctorId };

    // Apply filters
    if (status) {
      query.status = status;
    }

    if (startDate && endDate) {
      query.appointmentDate = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const appointments = await Appointment.find(query)
      .populate('patientId', 'name email phone')
      .sort({ appointmentDate: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const totalAppointments = await Appointment.countDocuments(query);

    res.status(200).json({
      success: true,
      data: appointments.map(appointment => ({
        _id: appointment._id,
        patientName: appointment.patientId.name,
        patientEmail: appointment.patientId.email,
        patientPhone: appointment.patientId.phone,
        appointmentDate: appointment.appointmentDate,
        appointmentType: appointment.appointmentType,
        status: appointment.status,
        notes: appointment.notes,
        diagnosis: appointment.diagnosis,
        prescription: appointment.prescription,
        followUpRequired: appointment.followUpRequired,
        followUpDate: appointment.followUpDate,
        createdAt: appointment.createdAt
      })),
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalAppointments / parseInt(limit)),
        totalItems: totalAppointments,
        itemsPerPage: parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Get doctor appointments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve appointments',
      error: error.message
    });
  }
};

module.exports = {
  getDoctors,
  getDoctorById,
  updateDoctor,
  getDoctorAppointments
};