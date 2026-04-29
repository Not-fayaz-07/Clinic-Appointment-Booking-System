const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');

// Get patient dashboard data
const getDashboardData = async (req, res) => {
  try {
    const patientId = req.user._id;

    // Get appointment statistics
    const appointmentStats = await Appointment.aggregate([
      { $match: { patientId: patientId } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Process statistics
    const stats = {
      totalAppointments: 0,
      upcomingAppointments: 0,
      completedAppointments: 0,
      cancelledAppointments: 0,
      pendingAppointments: 0
    };

    appointmentStats.forEach(stat => {
      stats.totalAppointments += stat.count;
      
      switch (stat._id) {
        case 'confirmed':
        case 'pending':
          stats.upcomingAppointments += stat.count;
          if (stat._id === 'pending') stats.pendingAppointments = stat.count;
          break;
        case 'completed':
          stats.completedAppointments = stat.count;
          break;
        case 'cancelled':
          stats.cancelledAppointments = stat.count;
          break;
      }
    });

    // Get last visit date
    const lastVisit = await Appointment.findOne({
      patientId,
      status: 'completed'
    })
    .sort({ appointmentDate: -1 })
    .select('appointmentDate');

    // Get next appointment
    const nextAppointment = await Appointment.findOne({
      patientId,
      status: { $in: ['confirmed', 'pending'] },
      appointmentDate: { $gte: new Date() }
    })
    .populate({
      path: 'doctorId',
      populate: {
        path: 'userId',
        select: 'name'
      }
    })
    .sort({ appointmentDate: 1 });

    // Get recent activity (last 5 appointments)
    const recentAppointments = await Appointment.find({ patientId })
      .populate({
        path: 'doctorId',
        populate: {
          path: 'userId',
          select: 'name'
        }
      })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('appointmentDate appointmentType status createdAt');

    res.status(200).json({
      success: true,
      data: {
        ...stats,
        lastVisit: lastVisit ? lastVisit.appointmentDate.toLocaleDateString() : 'Never',
        nextAppointment: nextAppointment ? {
          id: nextAppointment._id,
          date: nextAppointment.appointmentDate,
          doctorName: nextAppointment.doctorId.userId.name,
          type: nextAppointment.appointmentType,
          status: nextAppointment.status
        } : null,
        recentActivity: recentAppointments.map(apt => ({
          id: apt._id,
          date: apt.appointmentDate,
          doctorName: apt.doctorId.userId.name,
          type: apt.appointmentType,
          status: apt.status,
          createdAt: apt.createdAt
        }))
      }
    });

  } catch (error) {
    console.error('Get patient dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load dashboard data',
      error: error.message
    });
  }
};

// Get upcoming appointments
const getUpcomingAppointments = async (req, res) => {
  try {
    const patientId = req.user._id;
    const { limit = 10 } = req.query;

    const upcomingAppointments = await Appointment.find({
      patientId,
      status: { $in: ['confirmed', 'pending'] },
      appointmentDate: { $gte: new Date() }
    })
    .populate({
      path: 'doctorId',
      populate: {
        path: 'userId',
        select: 'name'
      }
    })
    .sort({ appointmentDate: 1 })
    .limit(parseInt(limit));

    const formattedAppointments = upcomingAppointments.map(appointment => ({
      _id: appointment._id,
      doctorName: appointment.doctorId.userId.name,
      doctorSpecialization: appointment.doctorId.specialization,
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
    console.error('Get upcoming appointments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load upcoming appointments',
      error: error.message
    });
  }
};

// Get appointment history
const getAppointmentHistory = async (req, res) => {
  try {
    const patientId = req.user._id;
    const { page = 1, limit = 10, status } = req.query;

    const query = {
      patientId,
      appointmentDate: { $lt: new Date() }
    };

    if (status) {
      query.status = status;
    }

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

    const formattedAppointments = appointments.map(appointment => ({
      _id: appointment._id,
      doctorName: appointment.doctorId.userId.name,
      doctorSpecialization: appointment.doctorId.specialization,
      appointmentDate: appointment.appointmentDate,
      appointmentType: appointment.appointmentType,
      status: appointment.status,
      notes: appointment.notes,
      diagnosis: appointment.diagnosis,
      prescription: appointment.prescription,
      consultationFee: appointment.consultationFee,
      paymentStatus: appointment.paymentStatus,
      followUpRequired: appointment.followUpRequired,
      followUpDate: appointment.followUpDate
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
    console.error('Get appointment history error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load appointment history',
      error: error.message
    });
  }
};

// Get favorite doctors (most visited)
const getFavoriteDoctors = async (req, res) => {
  try {
    const patientId = req.user._id;

    const favoriteDoctors = await Appointment.aggregate([
      {
        $match: {
          patientId: patientId,
          status: 'completed'
        }
      },
      {
        $group: {
          _id: '$doctorId',
          appointmentCount: { $sum: 1 },
          lastVisit: { $max: '$appointmentDate' }
        }
      },
      {
        $sort: { appointmentCount: -1 }
      },
      {
        $limit: 5
      },
      {
        $lookup: {
          from: 'doctors',
          localField: '_id',
          foreignField: '_id',
          as: 'doctor'
        }
      },
      {
        $unwind: '$doctor'
      },
      {
        $lookup: {
          from: 'users',
          localField: 'doctor.userId',
          foreignField: '_id',
          as: 'user'
        }
      },
      {
        $unwind: '$user'
      },
      {
        $project: {
          doctorId: '$_id',
          doctorName: '$user.name',
          specialization: '$doctor.specialization',
          appointmentCount: 1,
          lastVisit: 1
        }
      }
    ]);

    res.status(200).json({
      success: true,
      data: favoriteDoctors
    });

  } catch (error) {
    console.error('Get favorite doctors error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load favorite doctors',
      error: error.message
    });
  }
};

// Get health summary (basic metrics)
const getHealthSummary = async (req, res) => {
  try {
    const patientId = req.user._id;

    // Get appointment frequency by month for the last 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const appointmentTrends = await Appointment.aggregate([
      {
        $match: {
          patientId: patientId,
          appointmentDate: { $gte: sixMonthsAgo },
          status: 'completed'
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$appointmentDate' },
            month: { $month: '$appointmentDate' }
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1 }
      }
    ]);

    // Get most common appointment types
    const appointmentTypes = await Appointment.aggregate([
      {
        $match: {
          patientId: patientId,
          status: 'completed'
        }
      },
      {
        $group: {
          _id: '$appointmentType',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);

    res.status(200).json({
      success: true,
      data: {
        appointmentTrends,
        appointmentTypes
      }
    });

  } catch (error) {
    console.error('Get health summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load health summary',
      error: error.message
    });
  }
};

module.exports = {
  getDashboardData,
  getUpcomingAppointments,
  getAppointmentHistory,
  getFavoriteDoctors,
  getHealthSummary
};