import { Types } from "mongoose";

export interface IScormProgress {
  userId: Types.ObjectId;
  courseId: Types.ObjectId;
  moduleId: Types.ObjectId;
  lessonId: Types.ObjectId;
  score: number;
  status: "passed" | "failed" | "completed" | "incomplete" | "browsed" | "not attempted";
  lessonLocation: string;
  suspendData: string;
  sessionTime: string;
  totalTime: string;
}
