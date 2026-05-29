import mongoose, { Schema } from "mongoose";
import { IEnroll } from "./enroll.interface";

const enrollSchema = new mongoose.Schema<any>({
    userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    courseId: {
        type: Schema.Types.ObjectId,
        ref: "Course",
        required: true
    },
    courseName : {
        type : String,
        required : true
    },
    amount: {
        type: Number,
        default: 0
    },
    paymentStatus: {
        type: String,
        enum: ["FREE", "PAID", "CANCEL", "UNPAID", "PENDING"],
        default: "UNPAID"
    },
    stripeSessionId: {
        type: String,
        index: true
    }
}, {
    timestamps: true
});

enrollSchema.index({ userId: 1, courseId: 1 }, { unique: true });

export const Enroll = mongoose.model<IEnroll>("enroll", enrollSchema);
