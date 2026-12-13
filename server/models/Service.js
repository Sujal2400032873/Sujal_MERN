import mongoose from 'mongoose';

const VALID_STATUSES = ['operational', 'degraded', 'outage'];
const VALID_CATEGORIES = ['Compute', 'Database', 'API Gateway', 'Storage', 'Auth'];
const VALID_REGIONS = ['ap-south-1', 'us-east-1', 'eu-west-1', 'ap-southeast-1'];
const URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      minlength: [2, 'Service name must be at least 2 characters'],
      maxlength: [80, 'Service name cannot exceed 80 characters'],
    },
    category: {
      type: String,
      enum: {
        values: VALID_CATEGORIES,
        message: 'Category must be one of: Compute, Database, API Gateway, Storage, Auth',
      },
      default: 'API Gateway',
    },
    endpointUrl: {
      type: String,
      required: [true, 'Endpoint URL is required'],
      trim: true,
      validate: {
        validator: (value) => URL_REGEX.test(value),
        message: 'Endpoint URL must start with http:// or https:// and be a valid URL',
      },
    },
    region: {
      type: String,
      enum: {
        values: VALID_REGIONS,
        message: 'Region must be one of: ap-south-1, us-east-1, eu-west-1, ap-southeast-1',
      },
      default: 'ap-south-1',
    },
    status: {
      type: String,
      enum: {
        values: VALID_STATUSES,
        message: 'Status must be operational, degraded, or outage',
      },
      default: 'operational',
    },
    latencyMs: {
      type: Number,
      default: 0,
      min: [0, 'Latency cannot be negative'],
    },
    lastStatusCode: {
      type: Number,
      default: null,
    },
    lastProbeMessage: {
      type: String,
      default: '',
      trim: true,
    },
    uptimeHistory: {
      type: [String],
      enum: VALID_STATUSES,
      default: () => ['operational'],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 30,
        message: 'Uptime history cannot exceed 30 entries',
      },
    },
    lastChecked: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

serviceSchema.index({ region: 1, status: 1 });
serviceSchema.index({ createdAt: -1 });

const Service = mongoose.model('Service', serviceSchema);

export default Service;
export { VALID_STATUSES, VALID_CATEGORIES, VALID_REGIONS };
