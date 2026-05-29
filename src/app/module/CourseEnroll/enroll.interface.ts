import { Types } from "mongoose";

export enum IPaymentStauts {
    FREE = "FREE",
    PAID = "PAID",
    CANCEL = "CANCEL",
    UNPAID = "UNPAID",
    PENDING = "PENDING"
};


export interface IEnroll {
    userId: Types.ObjectId;
    courseId: Types.ObjectId;
    courseName: string;
    amount: number;
    paymentStatus: IPaymentStauts;
    stripeSessionId?: string;
} 
