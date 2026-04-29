const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const User = require('../models/User');

// Get doctor dashboard data
const getDashboardData = async (req, res) => {
  try {
    const userId = req.user._id;

    // Find doctor profile
    const doctor = await Doctor.findOne({ userId });
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found'
      });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Get today's appointments count
    const todayAppointments = await Appointment.countDocuments({
      doctorId: doctor._id,
      appointmentDate: {
        $gte: today,
        $lt: tomorrow
      }
    });

    // Get total patients count (unique patients)
    const totalPatientsResult = await Appointment.aggregate([
      {
        $match: { doctorId: doctor._id }
      },
      {
        $group: {
          _id: '$patientId'
        }
      },
      {
        $count: 'totalPatients'
      }
    ]);

    const totalPatients = totalPatientsResult.length > 0 ? totalPatientsResult[0].totalPatients : 0;

    // Get pending appointments count
    const pendingAppointments = await Appointment.countDocuments({
      doctorId: doctor._id,
      status: 'pending'
    });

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
      confirmedAppointments: 0,
      completedAppointments: 0,
      cancelledAppointments: 0
    };

    appointmentStats.forEach(stat => {
      stats.totalAppointments += stat.count;
      switch (stat._id) {
        case 'confirmed':
          stats.confirmedAppointments = stat.count;
          break;
        case 'completed':
          stats.completedAppointments = stat.count;
          break;
        case 'cancelled':
          stats.cancelledAppointments = stat.count;
          break;
      }
    });

    // Get recent appointments (last 5)
    const recentAppointments = await Appointment.find({
      doctorId: doctor._id
    })
    .populate('patientId', 'name phone email')
    .sort({ createdAt: -1 })
    .limit(5)
    .select('appointmentDate appointmentType status notes createdAt');

    // Get upcoming appointments for the week
    const weekFromNow = new Date();
    weekFromNow.setDate(weekFromNow.getDate() + 7);

    const upcomingAppointments = await Appointment.countDocuments({
      doctorId: doctor._id,
      status: { $in: ['confirmed', 'pending'] },
      appointmentDate: {
        $gte: new Date(),
        $lte: weekFromNow
      }
    });

    res.status(200).json({
      success: true,
      data: {
        todayAppointments,
        totalPatients,
        pendingAppointments,
        upcomingAppointments,
        ...stats,
        recentActivity: recentAppointments.map(apt => ({
          id: apt._id,
          patientName: apt.patientId.name,
          patientPhone: apt.patientId.phone,
          appointmentDate: apt.appointmentDate,
          appointmentType: apt.appointmentType,
          status: apt.status,
          notes: apt.notes,
          createdAt: apt.createdAt
        }))
      }
    });

  } catch (error) {
    console.error('Get doctor dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load dashboard data',
      error: error.message
    });
  }
};

// Get today's appointments
const getTodayAppointments = async (req, res) => {
  try {
    const userId = req.user._id;

    const doctor = await Doctor.findOne({ userId });
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found'
      });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todayAppointments = await Appointment.find({
      doctorId: doctor._id,
      appointmentDate: {
        $gte: today,
        $lt: tomorrow
      }
    })
    .populate('patientId', 'name phone email')
    .sort({ appointmentDate: 1 });

    const formattedAppointments = todayAppointments.map(appointment => ({
      _id: appointment._id,
      patientName: appointment.patientId.name,
      patientPhone: appointment.patientId.phone,
      patientEmail: appointment.patientId.email,
      appointmentDate: appointment.appointmentDate,
      appointmentType: appointment.appointmentType,
      status: appointment.status,
      notes: appointment.notes,
      consultationFee: appointment.consultationFee,
      paymentStatus: appointment.paymentStatus
    }));

    res.status(200).json({
      success: true,
      data: formattedAppointments
    });

  } catch (error) {
    console.error('Get today appointments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load today\'s appointments',
      error: error.message
    });
  }
};

// Update appointment status
const updateAppointmentStatus = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const { status, diagnosis, prescription, followUpRequired, followUpDate } = req.body;
    const userId = req.user._id;

    // Find doctor profile
    const doctor = await Doctor.findOne({ userId });
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found'
      });
    }

    // Find appointment and verify it belongs to this doctor
    const appointment = await Appointment.findOne({
      _id: appointmentId,
      doctorId: doctor._id
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found or not authorized'
      });
    }

    // Prepare update data
    const updateData = { status };

    if (diagnosis) updateData.diagnosis = diagnosis;
    if (prescription && Array.isArray(prescription)) updateData.prescription = prescription;
    if (followUpRequired !== undefined) updateData.followUpRequired = followUpRequired;
    if (followUpDate) updateData.followUpDate = new Date(followUpDate);

    // Update appointment
    const updatedAppointment = await Appointment.findByIdAndUpdate(
      appointmentId,
      updateData,
      { new: true, runValidators: true }
    ).populate('patientId', 'name phone email');

    res.status(200).json({
      success: true,
      message: 'Appointment status updated successfully',
      data: updatedAppointment
    });

  } catch (error) {
    console.error('Update appointment status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update appointment status',
      error: error.message
    });
  }
};

// Get appointment statistics by date range
const getAppointmentStatistics = async (req, res) => {
  try {
    const userId = req.user._id;
    const { startDate, endDate } = req.query;

    const doctor = await Doctor.findOne({ userId });
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found'
      });
    }

    const dateFilter = {
      doctorId: doctor._id
    };

    if (startDate && endDate) {
      dateFilter.appointmentDate = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    // Get appointments by status
    const statusStats = await Appointment.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get appointments by type
    const typeStats = await Appointment.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: '$appointmentType',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get appointments by day (for the last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const dailyStats = await Appointment.aggregate([
      {
        $match: {
          doctorId: doctor._id,
          appointmentDate: { $gte: sevenDaysAgo }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$appointmentDate' },
            month: { $month: '$appointmentDate' },
            day: { $dayOfMonth: '$appointmentDate' }
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 }
      }
    ]);

    res.status(200).json({
      success: true,
      data: {
        statusStats,
        typeStats,
        dailyStats
      }
    });

  } catch (error) {
    console.error('Get appointment statistics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load appointment statistics',
      error: error.message
    });
  }
};

// Get patient list (unique patients who had appointments)
const getPatientList = async (req, res) => {
  try {
    const userId = req.user._id;
    const { page = 1, limit = 10 } = req.query;

    const doctor = await Doctor.findOne({ userId });
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found'
      });
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get unique patients with their latest appointment
    const patients = await Appointment.aggregate([
      {
        $match: { doctorId: doctor._id }
      },
      {
        $sort: { appointmentDate: -1 }
      },
      {
        $group: {
          _id: '$patientId',
          latestAppointment: { $first: '$$ROOT' },
          totalAppointments: { $sum: 1 },
          lastVisit: { $first: '$appointmentDate' }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'patient'
        }
      },
      {
        $unwind: '$patient'
      },
      {
        $sort: { lastVisit: -1 }
      },
      {
        $skip: skip
      },
      {
        $limit: parseInt(limit)
      },
      {
        $project: {
          patientId: '$_id',
          patientName: '$patient.name',
          patientEmail: '$patient.email',
          patientPhone: '$patient.phone',
          totalAppointments: 1,
          lastVisit: 1,
          lastAppointmentType: '$latestAppointment.appointmentType',
          lastAppointmentStatus: '$latestAppointment.status'
        }
      }
    ]);

    // Get total count for pagination
    const totalPatientsResult = await Appointment.aggregate([
      { $match: { doctorId: doctor._id } },
      { $group: { _id: '$patientId' } },
      { $count: 'total' }
    ]);

    const totalPatients = totalPatientsResult.length > 0 ? totalPatientsResult[0].total : 0;

    res.status(200).json({
      success: true,
      data: patients,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalPatients / parseInt(limit)),
        totalItems: totalPatients,
        itemsPerPage: parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Get patient list error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load patient list',
      error: error.message
    });
  }
};

module.exports = {
  getDashboardData,
  getTodayAppointments,
  updateAppointmentStatus,
  getAppointmentStatistics,
  getPatientList
};