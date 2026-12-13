import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import connectDB, { disconnectDB } from '../config/db.js';
import Service from '../models/Service.js';
import Incident from '../models/Incident.js';

dotenv.config();

const buildHistory = (overrides = {}) => {
  const arr = Array(30).fill('operational');
  Object.entries(overrides).forEach(([idx, val]) => {
    const index = Number(idx);
    if (index >= 0 && index < 30) {
      arr[index] = val;
    }
  });
  return arr;
};

const hoursAgo = (hours) => new Date(Date.now() - hours * 60 * 60 * 1000);
const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

/**
 * Clears existing telemetry and inserts 6 realistic cloud services and 4 incidents.
 */
const runSeed = async () => {
  await Promise.all([Incident.deleteMany({}), Service.deleteMany({})]);
  console.log('[CloudPulse Seed] Cleared existing services and incidents.');

  const services = await Service.insertMany([
    {
      name: 'Frigga Core API',
      category: 'API Gateway',
      endpointUrl: 'https://api.friggacloud.dev/v2/health',
      region: 'ap-south-1',
      status: 'operational',
      latencyMs: 34,
      uptimeHistory: buildHistory({ 14: 'degraded' }),
      lastChecked: new Date(),
    },
    {
      name: 'Mumbai Auth Cluster',
      category: 'Auth',
      endpointUrl: 'https://auth.ap-south-1.friggacloud.dev/oauth/jwks',
      region: 'ap-south-1',
      status: 'operational',
      latencyMs: 28,
      uptimeHistory: buildHistory({ 7: 'degraded', 8: 'degraded' }),
      lastChecked: new Date(),
    },
    {
      name: 'Primary PostgreSQL RDS',
      category: 'Database',
      endpointUrl: 'https://db-proxy.us-east-1.friggacloud.dev/ready',
      region: 'us-east-1',
      status: 'degraded',
      latencyMs: 384,
      uptimeHistory: buildHistory({ 28: 'degraded', 29: 'degraded' }),
      lastChecked: new Date(),
    },
    {
      name: 'Edge CDN Router',
      category: 'Compute',
      endpointUrl: 'https://edge.eu-west-1.friggacloud.dev/status',
      region: 'eu-west-1',
      status: 'operational',
      latencyMs: 19,
      uptimeHistory: buildHistory(),
      lastChecked: new Date(),
    },
    {
      name: 'Object Storage S3-Bridge',
      category: 'Storage',
      endpointUrl: 'https://s3-bridge.ap-southeast-1.friggacloud.dev/probe',
      region: 'ap-southeast-1',
      status: 'operational',
      latencyMs: 52,
      uptimeHistory: buildHistory({ 11: 'outage', 12: 'degraded' }),
      lastChecked: new Date(),
    },
    {
      name: 'Billing Webhook Worker',
      category: 'Compute',
      endpointUrl: 'https://webhooks.us-east-1.friggacloud.dev/heartbeat',
      region: 'us-east-1',
      status: 'operational',
      latencyMs: 46,
      uptimeHistory: buildHistory({ 19: 'degraded' }),
      lastChecked: new Date(),
    },
  ]);

  const serviceByName = Object.fromEntries(services.map((s) => [s.name, s]));

  await Incident.insertMany([
    {
      serviceId: serviceByName['Primary PostgreSQL RDS']._id,
      title: 'Elevated replication lag & connection pool saturation in us-east-1',
      severity: 'major',
      status: 'investigating',
      updates: [
        {
          message:
            'Automated telemetry detected p99 query latency exceeding 350ms on read replicas.',
          status: 'investigating',
          timestamp: hoursAgo(1.2),
        },
        {
          message:
            'Connection pool saturation traced to burst analytics queries; throttling non-critical read traffic.',
          status: 'investigating',
          timestamp: hoursAgo(0.4),
        },
      ],
      createdAt: hoursAgo(1.2),
    },
    {
      serviceId: serviceByName['Object Storage S3-Bridge']._id,
      title: 'Intermittent 502 Bad Gateway on multipart object uploads',
      severity: 'critical',
      status: 'resolved',
      resolvedAt: daysAgo(17.5),
      updates: [
        {
          message: 'Upstream ingress nodes returning 502 errors for payloads > 64MB.',
          status: 'investigating',
          timestamp: daysAgo(18),
        },
        {
          message:
            'Root cause isolated to stale TLS session tickets across ap-southeast-1 proxy pods.',
          status: 'identified',
          timestamp: daysAgo(17.85),
        },
        {
          message: 'Rotated ingress TLS session keys and drained unhealthy pods.',
          status: 'monitoring',
          timestamp: daysAgo(17.7),
        },
        {
          message: 'Multipart upload success rate stabilized at 99.99%. Incident resolved.',
          status: 'resolved',
          timestamp: daysAgo(17.5),
        },
      ],
      createdAt: daysAgo(18),
    },
    {
      serviceId: serviceByName['Mumbai Auth Cluster']._id,
      title: 'JWKS cache miss spike causing elevated OAuth token validation latency',
      severity: 'minor',
      status: 'resolved',
      resolvedAt: daysAgo(21.7),
      updates: [
        {
          message: 'Increased p95 latency (~240ms) observed on /oauth/jwks verification calls.',
          status: 'investigating',
          timestamp: daysAgo(22),
        },
        {
          message: 'Redis edge cache TTL misconfiguration identified after key rotation.',
          status: 'identified',
          timestamp: daysAgo(21.9),
        },
        {
          message: 'Restored 15m JWKS cache TTL and warmed edge replicas.',
          status: 'resolved',
          timestamp: daysAgo(21.7),
        },
      ],
      createdAt: daysAgo(22),
    },
    {
      serviceId: serviceByName['Billing Webhook Worker']._id,
      title: 'Delayed Stripe webhook dispatch queue in us-east-1',
      severity: 'minor',
      status: 'resolved',
      resolvedAt: daysAgo(9.8),
      updates: [
        {
          message: 'Webhook consumer backlog climbed above 1,200 queued events.',
          status: 'investigating',
          timestamp: daysAgo(10),
        },
        {
          message: 'Scaled worker concurrency from 8 to 24 pods; queue draining.',
          status: 'monitoring',
          timestamp: daysAgo(9.9),
        },
        {
          message: 'Queue backlog cleared to zero and consumer lag normalized.',
          status: 'resolved',
          timestamp: daysAgo(9.8),
        },
      ],
      createdAt: daysAgo(10),
    },
  ]);

  console.log(
    `[CloudPulse Seed] Inserted ${services.length} services and 4 realistic incidents.`
  );
};

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  connectDB()
    .then(runSeed)
    .then(disconnectDB)
    .then(() => process.exit(0))
    .catch(async (err) => {
      console.error('[CloudPulse Seed] Failed:', err);
      await disconnectDB();
      process.exit(1);
    });
}

export { runSeed };
