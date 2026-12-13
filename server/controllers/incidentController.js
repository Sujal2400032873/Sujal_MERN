import Incident from '../models/Incident.js';
import Service from '../models/Service.js';

const SEVERITY_TO_STATUS = {
  critical: 'outage',
  major: 'degraded',
  minor: 'degraded',
};

/**
 * Computes the effective service health status from all remaining unresolved incidents.
 */
const syncParentServiceStatus = async (serviceId) => {
  const activeIncidents = await Incident.find({
    serviceId,
    status: { $ne: 'resolved' },
  }).select('severity');

  let targetStatus = 'operational';
  if (activeIncidents.some((inc) => inc.severity === 'critical')) {
    targetStatus = 'outage';
  } else if (activeIncidents.length > 0) {
    targetStatus = 'degraded';
  }

  const latencyAdjust =
    targetStatus === 'outage'
      ? Math.round(1500 + Math.random() * 1400)
      : targetStatus === 'degraded'
        ? Math.round(290 + Math.random() * 350)
        : Math.round(24 + Math.random() * 48);

  return Service.findByIdAndUpdate(
    serviceId,
    {
      $set: {
        status: targetStatus,
        latencyMs: latencyAdjust,
        lastChecked: new Date(),
      },
    },
    { new: true }
  );
};

/**
 * GET /api/incidents
 * Returns all incidents with populated service metadata, ordered active-first then newest.
 */
const getIncidents = async (req, res, next) => {
  try {
    const incidents = await Incident.find()
      .populate('serviceId', 'name region endpointUrl category status')
      .sort({ createdAt: -1 });

    // Stable sort placing active incidents ahead of resolved incidents
    const ordered = [...incidents].sort((a, b) => {
      const aResolved = a.status === 'resolved' ? 1 : 0;
      const bResolved = b.status === 'resolved' ? 1 : 0;
      return aResolved - bResolved;
    });

    return res.status(200).json({
      success: true,
      count: ordered.length,
      data: ordered,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/incidents
 * Creates an incident with an initial timeline entry and synchronizes parent Service status.
 */
const createIncident = async (req, res, next) => {
  try {
    const { serviceId, title, severity, message } = req.body;

    if (!serviceId) {
      return res.status(400).json({
        success: false,
        message: 'Linked serviceId is required',
        errors: ['Please select an affected service'],
      });
    }

    const parentService = await Service.findById(serviceId);
    if (!parentService) {
      return res.status(404).json({
        success: false,
        message: 'Target service not found',
        errors: [`No service found with id '${serviceId}'`],
      });
    }

    const mappedStatus = SEVERITY_TO_STATUS[severity];
    if (!mappedStatus) {
      return res.status(400).json({
        success: false,
        message: 'Invalid severity level',
        errors: ['Severity must be minor, major, or critical'],
      });
    }

    const initialMessage =
      message && message.trim()
        ? message.trim()
        : `Investigating ${severity} disruption impacting ${parentService.name}.`;

    const incident = await Incident.create({
      serviceId,
      title,
      severity,
      status: 'investigating',
      updates: [
        {
          message: initialMessage,
          status: 'investigating',
          timestamp: new Date(),
        },
      ],
    });

    const updatedService = await syncParentServiceStatus(serviceId);
    const populatedIncident = await Incident.findById(incident._id).populate(
      'serviceId',
      'name region endpointUrl category status'
    );

    return res.status(201).json({
      success: true,
      message: `Incident reported for ${parentService.name}`,
      data: populatedIncident,
      service: updatedService,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/incidents/:id/update
 * Appends a status update to the incident timeline and resolves/restores parent service health.
 */
const updateIncident = async (req, res, next) => {
  try {
    const { message, status } = req.body;

    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({
        success: false,
        message: 'Incident not found',
        errors: [`No incident found with id '${req.params.id}'`],
      });
    }

    if (!message || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Update message is required',
        errors: ['Please provide a timeline update message'],
      });
    }

    const nextStatus = status || incident.status;
    incident.updates.push({
      message: message.trim(),
      status: nextStatus,
      timestamp: new Date(),
    });
    incident.status = nextStatus;

    if (nextStatus === 'resolved') {
      incident.resolvedAt = new Date();
    } else {
      incident.resolvedAt = null;
    }

    await incident.save();

    const updatedService = await syncParentServiceStatus(incident.serviceId);
    const populatedIncident = await Incident.findById(incident._id).populate(
      'serviceId',
      'name region endpointUrl category status'
    );

    return res.status(200).json({
      success: true,
      message:
        nextStatus === 'resolved'
          ? 'Incident marked as resolved and service health recalculated'
          : `Incident updated to '${nextStatus}'`,
      data: populatedIncident,
      service: updatedService,
    });
  } catch (err) {
    return next(err);
  }
};

export { getIncidents, createIncident, updateIncident };
