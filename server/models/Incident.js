import mongoose from 'mongoose';

const VALID_SEVERITIES = ['minor', 'major', 'critical'];
const VALID_INCIDENT_STATUSES = ['investigating', 'identified', 'monitoring', 'resolved'];

const incidentUpdateSchema = new mongoose.Schema(
  {
    message: {
      type: String,
      required: [true, 'Update message is required'],
      trim: true,
      minlength: [3, 'Update message must be at least 3 characters'],
    },
    status: {
      type: String,
      enum: {
        values: VALID_INCIDENT_STATUSES,
        message: 'Status must be investigating, identified, monitoring, or resolved',
      },
      required: [true, 'Update status is required'],
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Linked serviceId is required'],
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [3, 'Incident title must be at least 3 characters'],
      maxlength: [140, 'Incident title cannot exceed 140 characters'],
    },
    severity: {
      type: String,
      enum: {
        values: VALID_SEVERITIES,
        message: 'Severity must be minor, major, or critical',
      },
      required: [true, 'Incident severity is required'],
    },
    status: {
      type: String,
      enum: {
        values: VALID_INCIDENT_STATUSES,
        message: 'Status must be investigating, identified, monitoring, or resolved',
      },
      default: 'investigating',
    },
    updates: {
      type: [incidentUpdateSchema],
      default: [],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

incidentSchema.index({ status: 1, createdAt: -1 });
incidentSchema.index({ serviceId: 1, status: 1 });

const Incident = mongoose.model('Incident', incidentSchema);

export default Incident;
export { VALID_SEVERITIES, VALID_INCIDENT_STATUSES };
