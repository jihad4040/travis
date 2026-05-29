import { Types } from "mongoose";
import { IPaymentStauts } from "./enroll.interface";
export declare const enrollServices: {
    enrollCourse: (data: {
        userId: Types.ObjectId;
        courseId: Types.ObjectId;
    }) => Promise<{
        enrollment: import("mongoose").Document<unknown, {}, import("./enroll.interface").IEnroll, {}, {}> & import("./enroll.interface").IEnroll & {
            _id: Types.ObjectId;
        } & {
            __v: number;
        };
        isEnrolled: boolean;
        paymentRequired: boolean;
    } | {
        isEnrolled: boolean;
        paymentRequired: boolean;
        checkoutUrl: any;
        sessionId: any;
        paymentStatus: IPaymentStauts;
        enrollment?: never;
    }>;
    confirmStripeCheckout: (sessionId: string) => Promise<import("mongoose").Document<unknown, {}, import("./enroll.interface").IEnroll, {}, {}> & import("./enroll.interface").IEnroll & {
        _id: Types.ObjectId;
    } & {
        __v: number;
    }>;
    handleStripeWebhook: (payload: Buffer, signature: string) => Promise<{
        received: boolean;
    }>;
};
//# sourceMappingURL=enroll.services.d.ts.map