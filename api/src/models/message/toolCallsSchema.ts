import mongoose from 'mongoose';

/** What the LLM did beside its text, on a message and on the cached answer made from it. */
export const toolCallsSchema = [{ _id: false, name: { type: String }, input: { type: mongoose.Schema.Types.Mixed } }];
