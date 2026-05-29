"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.enrollController = void 0;
exports.stripeWebhook = stripeWebhook;
const mongoose_1 = require("mongoose");
const sendResponse_1 = require("../../utils/sendResponse");
const AppError_1 = __importDefault(require("../../utils/AppError"));
const catchAsync_1 = __importDefault(require("../../utils/catchAsync"));
const recent_activity_model_1 = require("../RecentActivity/recent.activity.model");
const course_model_1 = require("../course/course.model");
const user_model_1 = require("../user/user.model");
const enroll_services_1 = require("./enroll.services");
const enrollCourse = (0, catchAsync_1.default)(async (req, res, next) => {
    const userId = req.authUser?.userId;
    const { courseId } = req.body;
    if (!userId || !courseId) {
        throw new AppError_1.default(400, "courseId is required");
    }
    if (!mongoose_1.Types.ObjectId.isValid(userId) || !mongoose_1.Types.ObjectId.isValid(courseId)) {
        throw new AppError_1.default(400, "Invalid userId or courseId");
    }
    const [findUser, course] = await Promise.all([
        user_model_1.User.findById(userId),
        course_model_1.Course.findById(courseId),
    ]);
    if (!findUser)
        throw new AppError_1.default(404, "User not found");
    if (!course)
        throw new AppError_1.default(404, "Course not found");
    const result = await enroll_services_1.enrollServices.enrollCourse({
        userId: new mongoose_1.Types.ObjectId(userId),
        courseId: new mongoose_1.Types.ObjectId(courseId),
    });
    if (result.isEnrolled) {
        await recent_activity_model_1.RecentActivity.create({
            title: "Course Enrolment",
            description: `${findUser.fullName} enrolled in ${course.title}`
        });
    }
    (0, sendResponse_1.sendResponse)(res, {
        success: true,
        statusCode: result.paymentRequired ? 200 : 201,
        message: result.paymentRequired
            ? "Stripe checkout session created"
            : `${course.title} enrollment successfully`,
        data: result
    });
});
const stripeSuccess = (0, catchAsync_1.default)(async (req, res) => {
    const sessionId = req.query.session_id;
    if (!sessionId) {
        throw new AppError_1.default(400, "session_id is required");
    }
    const result = await enroll_services_1.enrollServices.confirmStripeCheckout(sessionId);
    (0, sendResponse_1.sendResponse)(res, {
        success: true,
        statusCode: 200,
        message: "Payment completed and enrollment created",
        data: result
    });
});
const stripeCancel = (0, catchAsync_1.default)(async (req, res) => {
    (0, sendResponse_1.sendResponse)(res, {
        success: true,
        statusCode: 200,
        message: "Payment cancelled",
        data: null
    });
});
async function stripeWebhook(req, res) {
    try {
        const signature = req.headers["stripe-signature"];
        if (!Buffer.isBuffer(req.body)) {
            throw new AppError_1.default(400, "Stripe webhook requires raw body");
        }
        if (!signature || Array.isArray(signature)) {
            throw new AppError_1.default(400, "Stripe signature is missing");
        }
        const result = await enroll_services_1.enrollServices.handleStripeWebhook(req.body, signature);
        res.status(200).json(result);
    }
    catch (error) {
        res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Stripe webhook failed",
        });
    }
}
exports.enrollController = {
    enrollCourse,
    stripeSuccess,
    stripeCancel,
    stripeWebhook,
};
//# sourceMappingURL=enroll.controller.js.map