import type { HydratedDocument } from 'mongoose';

import mongoose from 'mongoose';

/** Written by hand: inferred from the schema, `expiresAt` would lose its null. */
type Ban = {
  active: boolean;
  createdAt: Date;
  /** Null for a ban that never expires. */
  expiresAt: Date | null;
  reason: string;
  type: 'COUNTRY' | 'IP_REGEX' | 'IP';
  updatedAt: Date;
  value: string;
};

export type BanDocument = HydratedDocument<Ban>;

const BanSchema = new mongoose.Schema<Ban>(
  {
    type: {
      type: String,
      enum: ['IP', 'IP_REGEX', 'COUNTRY'],
      required: true,
    },
    value: {
      type: String,
      required: true,
      // isIpBanned runs new RegExp(value) for every visitor: an invalid pattern would throw for each of them
      validate: {
        message: 'Invalid regular expression',
        validator(value: string) {
          // an update query is not validated: the admin writes a ban through save(), where `this` is the ban
          if (this instanceof mongoose.Query || this.type !== 'IP_REGEX') return true;
          try {
            // eslint-disable-next-line security/detect-non-literal-regexp -- only compiled to check it, never run
            new RegExp(value);
            return true;
          } catch {
            return false;
          }
        },
      },
    },
    reason: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true, strict: false },
);

BanSchema.index({
  type: 1,
  value: 1,
  expiresAt: 1,
  active: 1,
});

// Index for efficient querying
BanSchema.index({ type: 1, value: 1 }, { unique: true });

// Compound index for active bans
BanSchema.index({ active: 1 });

const BanModel = mongoose.model('Ban', BanSchema);

export default BanModel;
