import type { HydratedDocument, Model, Types } from 'mongoose';

import mongoose from 'mongoose';

import type { ModelSize } from '../../constants.ts';

import { MODEL_SIZE } from '../../constants.ts';

const { Schema } = mongoose;

/** The LLM answers a visitor has used this month, and how many they may use. */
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
  isLargeModelLimitReached: () => boolean;
  isLimitReached: () => boolean;
  isSlimModelLimitReached: () => boolean;
  isTooOld: (date?: Date) => boolean;
  /** The largest model the visitor may still use, null when both limits are reached. */
  whichModelToUse: () => ModelSize | null;
};

export type LlmLimiterDocument = HydratedDocument<LlmLimiter, LlmLimiterMethods>;

const LlmLimiter = new Schema<LlmLimiter, Model<LlmLimiter, object, LlmLimiterMethods>, LlmLimiterMethods>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    ipAddress: { type: String, required: true },
    largeModelLimit: { type: Number, required: true },
    slimModelLimit: { type: Number, required: true },
    largeModelCount: { type: Number, default: 0 },
    slimModelCount: { type: Number, default: 0 },
  },
  { timestamps: true, strict: false },
);

LlmLimiter.index({ user: 1, ipAddress: 1 }); // can be unique, but it's not necessary, and it will cost some performance
LlmLimiter.index({ updatedAt: 1 });

function isLargeModelLimitReached(this: LlmLimiterDocument): boolean {
  return this.largeModelCount >= this.largeModelLimit;
}
function isSlimModelLimitReached(this: LlmLimiterDocument): boolean {
  return this.slimModelCount >= this.slimModelLimit;
}
function isLimitReached(this: LlmLimiterDocument): boolean {
  return this.isLargeModelLimitReached() || this.isSlimModelLimitReached();
}
function whichModelToUse(this: LlmLimiterDocument): ModelSize | null {
  if (!this.isLargeModelLimitReached()) {
    return MODEL_SIZE.LARGE;
  }
  if (!this.isSlimModelLimitReached()) {
    return MODEL_SIZE.SLIM;
  }
  return null;
}
function incrementModelCount(this: LlmLimiterDocument, modelSize: ModelSize): void {
  if (modelSize === MODEL_SIZE.LARGE) {
    this.largeModelCount += 1;
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- a size read from the database is not checked
  } else if (modelSize === MODEL_SIZE.SLIM) {
    this.slimModelCount += 1;
  } else {
    throw new Error('Invalid model size: ');
  }
}

function isTooOld(this: LlmLimiterDocument, date = new Date()): boolean {
  const updatedAt = new Date(this.updatedAt);
  const firstAtMonth = new Date(date.getFullYear(), date.getMonth(), 1);

  // Check if it's from last month
  const isLastMonthOlder = updatedAt < firstAtMonth;

  // Check if it's more than 15 days ago
  const fifteenDaysAgo = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 15);
  const isOver15DaysAgo = updatedAt < fifteenDaysAgo;

  return isLastMonthOlder && isOver15DaysAgo;
}

LlmLimiter.methods.isLargeModelLimitReached = isLargeModelLimitReached;
LlmLimiter.methods.isSlimModelLimitReached = isSlimModelLimitReached;
LlmLimiter.methods.isLimitReached = isLimitReached;
LlmLimiter.methods.whichModelToUse = whichModelToUse;
LlmLimiter.methods.incrementModelCount = incrementModelCount;
LlmLimiter.methods.isTooOld = isTooOld;

const LlmLimiterModel = mongoose.model('LlmLimiter', LlmLimiter);

export default LlmLimiterModel;
