import type { HydratedDocument, Model, Types } from 'mongoose';

import { startOfDay, startOfMonth, subDays } from 'date-fns';
import mongoose from 'mongoose';

import type { ModelSize } from '../constants.ts';
import type { SchemaFields } from './schemaFields.ts';

import { MODEL_SIZE } from '../constants.ts';

const { Schema } = mongoose;

/** The LLM answers that a visitor had this month, and how many they may have. */
export type LlmLimiter = {
  createdAt: Date;
  ipAddress: string;
  largeModelCount: number;
  largeModelLimit: number;
  slimModelCount: number;
  slimModelLimit: number;
  updatedAt: Date;
  user: Types.ObjectId;
};

type LlmLimiterMethods = {
  incrementModelCount: (modelSize: ModelSize) => void;
  isTooOld: (now?: Date) => boolean;
};

export type LlmLimiterDocument = HydratedDocument<LlmLimiter, LlmLimiterMethods>;

const llmLimiterSchema = new Schema<LlmLimiter, Model<LlmLimiter, object, LlmLimiterMethods>, LlmLimiterMethods>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    ipAddress: { type: String, required: true },
    largeModelLimit: { type: Number, required: true },
    slimModelLimit: { type: Number, required: true },
    largeModelCount: { type: Number, default: 0 },
    slimModelCount: { type: Number, default: 0 },
  } satisfies SchemaFields<LlmLimiter>,
  { timestamps: true },
);

// one index each: a visitor is found by their user or by their IP, and MongoDB searches each side of an $or apart
llmLimiterSchema.index({ user: 1 });
llmLimiterSchema.index({ ipAddress: 1 });
llmLimiterSchema.index({ updatedAt: 1 });

llmLimiterSchema.methods.incrementModelCount = function incrementModelCount(this: LlmLimiterDocument, modelSize) {
  switch (modelSize) {
    case MODEL_SIZE.LARGE:
      this.largeModelCount += 1;
      break;
    case MODEL_SIZE.SLIM:
      this.slimModelCount += 1;
      break;
    default:
      throw new Error(`Invalid model size: ${String(modelSize)}`);
  }
};

// Without the 15 days, an answer of the 31st would give a new quota on the 1st.
llmLimiterSchema.methods.isTooOld = function isTooOld(this: LlmLimiterDocument, now = new Date()) {
  return this.updatedAt < startOfMonth(now) && this.updatedAt < startOfDay(subDays(now, 15));
};

export const LlmLimiterModel = mongoose.model('LlmLimiter', llmLimiterSchema);
