import { NextFunction, Request, Response } from "express";
export declare function stripeWebhook(req: Request, res: Response): Promise<void>;
export declare const enrollController: {
    enrollCourse: (req: Request, res: Response, next: NextFunction) => void;
    stripeSuccess: (req: Request, res: Response, next: NextFunction) => void;
    stripeCancel: (req: Request, res: Response, next: NextFunction) => void;
    stripeWebhook: typeof stripeWebhook;
};
//# sourceMappingURL=enroll.controller.d.ts.map