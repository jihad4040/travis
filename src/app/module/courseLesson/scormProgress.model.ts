import mongoose, { Schema } from "mongoose";
import { IScormProgress } from "./scormProgress.interface";

const ScormProgressSchema: Schema<IScormProgress> = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    moduleId: { type: Schema.Types.ObjectId, required: true },
    lessonId: { type: Schema.Types.ObjectId, required: true },
    score: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["passed", "failed", "completed", "incomplete", "browsed", "not attempted"],
      default: "not attempted",
    },
    lessonLocation: { type: String, default: "" },
    suspendData: { type: String, default: "" },
    sessionTime: { type: String, default: "" },
    totalTime: { type: String, default: "" },
  },
  { timestamps: true }
);

// Compound index to ensure one progress record per user per lesson
ScormProgressSchema.index({ userId: 1, lessonId: 1 }, { unique: true });

export const ScormProgress = mongoose.model<IScormProgress>("ScormProgress", ScormProgressSchema);
