import Service from '../models/Service.js';
import Incident from '../models/Incident.js';
import { runSeed } from '../seed/seedData.js';

/**
 * Computes realistic latency jitter for seeded .friggacloud.dev demo endpoints.
 */
const computeSimulatedProbe = (status, currentLatency = 42) => {
  if (status === 'outage') {
    return {
      status: 'outage',
      latencyMs: Math.round(1450 + Math.random() * 1750),
      lastStatusCode: 503,
      lastProbeMessage: 'HTTP 503 Service Unavailable',
    };
  }
  if (status === 'degraded') {
    return {
      status: 'degraded',
      latencyMs: Math.round(280 + Math.random() * 420),
      lastStatusCode: 200,
      lastProbeMessage: 'HTTP 200 (Elevated Latency)',
    };
  }
  const base = currentLatency > 120 || currentLatency < 12 ? 42 : currentLatency;
  const delta = Math.round((Math.random() - 0.5) * 24);
  return {
    status: 'operational',
    latencyMs: Math.max(12, Math.min(125, base + delta)),
    lastStatusCode: 200,
    lastProbeMessage: 'HTTP 200 OK',
  };
};

/**
 * Executes a real HTTP probe against live endpoints, falling back to simulated
 * telemetry only for reserved .friggacloud.dev demo hostnames.
 */
const executeHttpProbe = async (endpointUrl, currentStatus = 'operational', currentLatency = 42) => {
  try {
    const parsed = new URL(endpointUrl);
    if (parsed.hostname.endsWith('.friggacloud.dev')) {
      return computeSimulatedProbe(currentStatus, currentLatency);
    }
  } catch {
    return {
      status: 'outage',
      latencyMs: 0,
      lastStatusCode: null,
      lastProbeMessage: 'Invalid URL',
    };
  }

  const start = performance.now();
  try {
    const response = await fetch(endpointUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(4500),
      headers: {
        'User-Agent': 'CloudPulse-Monitor/1.0',
        Accept: '*/*',
      },
    });
    const latencyMs = Math.max(1, Math.round(performance.now() - start));

    if (response.status >= 500) {
      return {
        status: 'outage',
        latencyMs,
        lastStatusCode: response.status,
        lastProbeMessage: `HTTP ${response.status} ${response.statusText || 'Server Error'}`.trim(),
      };
    }

    if (response.status === 429 || response.status >= 400 || latencyMs > 1500) {
      return {
        status: 'degraded',
        latencyMs,
        lastStatusCode: response.status,
        lastProbeMessage:
          latencyMs > 1500
            ? `HTTP ${response.status} (Slow: ${latencyMs}ms)`
            : `HTTP ${response.status} ${response.statusText || 'Warning'}`.trim(),
      };
    }

    return {
      status: 'operational',
      latencyMs,
      lastStatusCode: response.status,
      lastProbeMessage: `HTTP ${response.status} ${response.statusText || 'OK'}`.trim(),
    };
  } catch (err) {
    const latencyMs = Math.max(1, Math.round(performance.now() - start));
    const reason =
      err.name === 'TimeoutError'
        ? 'Request Timeout (>4500ms)'
        : err.cause?.code || err.message || 'Endpoint Unreachable';
    return {
      status: 'outage',
      latencyMs,
      lastStatusCode: null,
      lastProbeMessage: reason,
    };
  }
};

/**
 * Checks if any unresolved incidents force a minimum degraded/outage status.
 */
const resolveEffectiveStatus = async (serviceId, probedStatus) => {
  const activeIncidents = await Incident.find({
    serviceId,
    status: { $ne: 'resolved' },
  }).select('severity');

  if (activeIncidents.some((inc) => inc.severity === 'critical')) {
    return 'outage';
  }
  if (activeIncidents.length > 0 && probedStatus === 'operational') {
    return 'degraded';
  }
  return probedStatus;
};

/**
 * Performs an atomic health probe update on a single service document,
 * maintaining a strict 30-entry sliding window in uptimeHistory.
 */
const probeServiceById = async (serviceDoc) => {
  const probe = await executeHttpProbe(
    serviceDoc.endpointUrl,
    serviceDoc.status,
    serviceDoc.latencyMs
  );
  const effectiveStatus = await resolveEffectiveStatus(serviceDoc._id, probe.status);

  const updated = await Service.findByIdAndUpdate(
    serviceDoc._id,
    {
      $set: {
        status: effectiveStatus,
        latencyMs: probe.latencyMs,
        lastStatusCode: probe.lastStatusCode,
        lastProbeMessage: probe.lastProbeMessage,
        lastChecked: new Date(),
      },
      $push: {
        uptimeHistory: {
          $each: [effectiveStatus],
          $slice: -30,
        },
      },
    },
    { new: true, runValidators: true }
  );
  return updated;
};

/**
 * GET /api/services
 * Lists services filtered by optional region, status, and search query.
 */
const getServices = async (req, res, next) => {
  try {
    const { region, status, search } = req.query;
    const filter = {};

    if (region && region !== 'all') {
      filter.region = region;
    }
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ name: regex }, { endpointUrl: regex }, { category: regex }];
    }

    const services = await Service.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: services.length,
      data: services,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/services
 * Registers a new monitored cloud service and executes an immediate initial HTTP probe.
 */
const createService = async (req, res, next) => {
  try {
    const { name, category, endpointUrl, region } = req.body;
    const trimmedUrl = typeof endpointUrl === 'string' ? endpointUrl.trim() : '';

    // Run real initial probe before creating document (if URL format is valid)
    let initialProbe = {
      status: 'operational',
      latencyMs: 0,
      lastStatusCode: null,
      lastProbeMessage: 'Registered',
    };
    if (/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmedUrl)) {
      initialProbe = await executeHttpProbe(trimmedUrl, 'operational', 42);
    }

    const service = await Service.create({
      name,
      category,
      endpointUrl: trimmedUrl,
      region,
      status: initialProbe.status,
      latencyMs: initialProbe.latencyMs,
      lastStatusCode: initialProbe.lastStatusCode,
      lastProbeMessage: initialProbe.lastProbeMessage,
      uptimeHistory: [initialProbe.status],
      lastChecked: new Date(),
    });

    return res.status(201).json({
      success: true,
      message: `Service '${service.name}' added (${initialProbe.lastProbeMessage}, ${initialProbe.latencyMs}ms)`,
      data: service,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/services/:id/ping
 * Executes a live health probe against a single service.
 */
const pingService = async (req, res, next) => {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Service not found',
        errors: [`No service found with id '${req.params.id}'`],
      });
    }

    const updated = await probeServiceById(service);
    return res.status(200).json({
      success: true,
      message: `Probed ${updated.name}: ${updated.lastProbeMessage} (${updated.latencyMs}ms)`,
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/services/ping-all
 * Runs parallel health probes across all registered services.
 */
const pingAllServices = async (req, res, next) => {
  try {
    const services = await Service.find().sort({ createdAt: -1 });
    const updatedServices = await Promise.all(services.map((svc) => probeServiceById(svc)));

    return res.status(200).json({
      success: true,
      message: `Probed ${updatedServices.length} endpoint${updatedServices.length === 1 ? '' : 's'}`,
      count: updatedServices.length,
      data: updatedServices,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * DELETE /api/services/:id
 * Removes a service and cascades deletion to all linked incidents.
 */
const deleteService = async (req, res, next) => {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Service not found',
        errors: [`No service found with id '${req.params.id}'`],
      });
    }

    const [deletedIncidents] = await Promise.all([
      Incident.deleteMany({ serviceId: service._id }),
      Service.deleteOne({ _id: service._id }),
    ]);

    return res.status(200).json({
      success: true,
      message: `Deleted '${service.name}' and ${deletedIncidents.deletedCount} linked incident(s)`,
      data: {
        deletedServiceId: service._id,
        deletedIncidentsCount: deletedIncidents.deletedCount,
      },
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * DELETE /api/services/clear-all
 * Clears all services and incidents so users can start with an empty database.
 */
const clearAllData = async (req, res, next) => {
  try {
    const [svcResult, incResult] = await Promise.all([
      Service.deleteMany({}),
      Incident.deleteMany({}),
    ]);

    return res.status(200).json({
      success: true,
      message: `Cleared ${svcResult.deletedCount} service(s) and ${incResult.deletedCount} incident(s)`,
      data: {
        deletedServices: svcResult.deletedCount,
        deletedIncidents: incResult.deletedCount,
      },
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/services/seed-sample
 * Seeds sample Frigga Cloud services & incidents on explicit user request.
 */
const seedSampleData = async (req, res, next) => {
  try {
    await runSeed();
    const [services, incidents] = await Promise.all([
      Service.find().sort({ createdAt: -1 }),
      Incident.find().sort({ createdAt: -1 }),
    ]);

    return res.status(201).json({
      success: true,
      message: `Loaded ${services.length} sample services and ${incidents.length} incidents`,
      data: { servicesCount: services.length, incidentsCount: incidents.length },
    });
  } catch (err) {
    return next(err);
  }
};

export {
  getServices,
  createService,
  pingService,
  pingAllServices,
  deleteService,
  clearAllData,
  seedSampleData,
};
