import { Types } from "mongoose";
export declare enum IPaymentStauts {
    FREE = "FREE",
    PAID = "PAID",
    CANCEL = "CANCEL",
    UNPAID = "UNPAID",
    PENDING = "PENDING"
}
export interface IEnroll {
    userId: Types.ObjectId;
    courseId: Types.ObjectId;
    courseName: string;
    amount: number;
    paymentStatus: IPaymentStauts;
    stripeSessionId?: string;
}
//# sourceMappingURL=enroll.interface.d.ts.map