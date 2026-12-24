import type { HydratedDocument, InferSchemaType } from 'mongoose';

import mongoose from 'mongoose';

const banSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['IP', 'IP_REGEX', 'COUNTRY'], required: true },
    value: { type: String, required: true },
    reason: { type: String, required: true },
    expiresAt: { type: Date, default: null },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, strict: false },
);

export type BanDocument = HydratedDocument<InferSchemaType<typeof banSchema>>;

banSchema.index({ type: 1, value: 1, expiresAt: 1, active: 1 });
banSchema.index({ type: 1, value: 1 }, { unique: true });
banSchema.index({ active: 1 });

// an invalid pattern would throw for every visitor, whose IP is tested against each ban
banSchema.pre('validate', function refuseInvalidPattern() {
  if (this.type === 'IP_REGEX' && !isRegularExpression(this.value)) {
    this.invalidate('value', 'Invalid regular expression', this.value);
  }
});

function isRegularExpression(pattern: string): boolean {
  try {
    // eslint-disable-next-line security/detect-non-literal-regexp -- compiled to check it, never run
    new RegExp(pattern);
    return true;
  } catch {
    return false;
  }
}

export const BanModel = mongoose.model('Ban', banSchema);
