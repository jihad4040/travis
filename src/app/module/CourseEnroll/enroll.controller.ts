import { NextFunction, Request, Response } from "express";
import { Types } from "mongoose";
import { sendResponse } from "../../utils/sendResponse";
import AppError from "../../utils/AppError";
import catchAsync from "../../utils/catchAsync";
import { RecentActivity } from "../RecentActivity/recent.activity.model";
import { Course } from "../course/course.model";
import { User } from "../user/user.model";
import { enrollServices } from "./enroll.services";

const enrollCourse = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const userId = req.authUser?.userId;
    const { courseId } = req.body;

    if (!userId || !courseId) {
        throw new AppError(400, "courseId is required");
    }

    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(courseId)) {
        throw new AppError(400, "Invalid userId or courseId");
    }

    const [findUser, course] = await Promise.all([
        User.findById(userId),
        Course.findById(courseId),
    ]);

    if (!findUser) throw new AppError(404, "User not found");
    if (!course) throw new AppError(404, "Course not found");

    const result = await enrollServices.enrollCourse({
        userId: new Types.ObjectId(userId),
        courseId: new Types.ObjectId(courseId),
    });

    if (result.isEnrolled) {
        await RecentActivity.create({
            title: "Course Enrolment",
            description: `${findUser.fullName} enrolled in ${course.title}`
        })
    }

    sendResponse(res, {
        success: true,
        statusCode: result.paymentRequired ? 200 : 201,
        message: result.paymentRequired
            ? "Stripe checkout session created"
            : `${course.title} enrollment successfully`,
        data: result
    });
});

const stripeSuccess = catchAsync(async (req: Request, res: Response) => {
    const sessionId = req.query.session_id as string | undefined;

    if (!sessionId) {
        throw new AppError(400, "session_id is required");
    }

    const result = await enrollServices.confirmStripeCheckout(sessionId);

    sendResponse(res, {
        success: true,
        statusCode: 200,
        message: "Payment completed and enrollment created",
        data: result
    });
});

const stripeCancel = catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, {
        success: true,
        statusCode: 200,
        message: "Payment cancelled",
        data: null
    });
});

export async function stripeWebhook(req: Request, res: Response) {
    try {
        const signature = req.headers["stripe-signature"];

        if (!Buffer.isBuffer(req.body)) {
            throw new AppError(400, "Stripe webhook requires raw body");
        }

        if (!signature || Array.isArray(signature)) {
            throw new AppError(400, "Stripe signature is missing");
        }

        const result = await enrollServices.handleStripeWebhook(req.body, signature);
        res.status(200).json(result);
    } catch (error: any) {
        res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Stripe webhook failed",
        });
    }
}

export const enrollController = {
    enrollCourse,
    stripeSuccess,
    stripeCancel,
    stripeWebhook,
}
