"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.enrollServices = void 0;
const crypto_1 = __importDefault(require("crypto"));
const mongoose_1 = require("mongoose");
const env_1 = require("../../config/env");
const AppError_1 = __importDefault(require("../../utils/AppError"));
const course_model_1 = require("../course/course.model");
const UserCourseProgress_services_1 = require("../userCourseProgress/UserCourseProgress.services");
const user_interface_1 = require("../user/user.interface");
const user_model_1 = require("../user/user.model");
const enroll_interface_1 = require("./enroll.interface");
const enroll_model_1 = require("./enroll.model");
const paidEnrollmentStatuses = [enroll_interface_1.IPaymentStauts.FREE, enroll_interface_1.IPaymentStauts.PAID];
const ensureUserCourseAccess = async (userId, courseId) => {
    await user_model_1.User.updateOne({ _id: userId, "enrollCourse.courseId": { $ne: courseId } }, { $push: { enrollCourse: { courseId, date: new Date() } } });
    await UserCourseProgress_services_1.UserCourseProgressServices.createProgressForUser(String(userId), String(courseId));
};
const createCompletedEnrollment = async (data) => {
    const existing = await enroll_model_1.Enroll.findOne({
        userId: data.userId,
        courseId: data.courseId,
    });
    if (existing && paidEnrollmentStatuses.includes(existing.paymentStatus)) {
        await ensureUserCourseAccess(data.userId, data.courseId);
        return existing;
    }
    const enroll = existing
        ? await enroll_model_1.Enroll.findByIdAndUpdate(existing._id, {
            $set: {
                courseName: data.courseName,
                amount: data.amount || 0,
                paymentStatus: data.paymentStatus,
                stripeSessionId: data.stripeSessionId,
            },
        }, { new: true, runValidators: true })
        : await enroll_model_1.Enroll.create({
            userId: data.userId,
            courseId: data.courseId,
            courseName: data.courseName,
            amount: data.amount || 0,
            paymentStatus: data.paymentStatus,
            stripeSessionId: data.stripeSessionId,
        });
    if (!enroll)
        throw new AppError_1.default(400, "Enroll failed");
    await ensureUserCourseAccess(data.userId, data.courseId);
    return enroll;
};
const createStripeCheckoutSession = async (data) => {
    if (!env_1.envVers.STRIPE.SECRET_KEY) {
        throw new AppError_1.default(500, "Stripe is not configured");
    }
    const params = new URLSearchParams();
    params.append("mode", "payment");
    params.append("success_url", env_1.envVers.STRIPE.SUCCESS_URL);
    params.append("cancel_url", env_1.envVers.STRIPE.CANCEL_URL);
    params.append("client_reference_id", String(data.userId));
    params.append("metadata[userId]", String(data.userId));
    params.append("metadata[courseId]", String(data.courseId));
    params.append("metadata[courseName]", data.courseName);
    params.append("line_items[0][quantity]", "1");
    params.append("line_items[0][price_data][currency]", "usd");
    params.append("line_items[0][price_data][unit_amount]", String(Math.round(data.amount * 100)));
    params.append("line_items[0][price_data][product_data][name]", data.courseName);
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${env_1.envVers.STRIPE.SECRET_KEY}`,
            "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params,
    });
    const session = await response.json();
    if (!response.ok) {
        throw new AppError_1.default(400, session?.error?.message || "Stripe checkout failed");
    }
    return {
        checkoutUrl: session.url,
        sessionId: session.id,
        paymentStatus: enroll_interface_1.IPaymentStauts.PENDING,
    };
};
const enrollCourse = async (data) => {
    const findUser = await user_model_1.User.findById(data.userId);
    if (!findUser)
        throw new AppError_1.default(400, "User not found");
    const course = await course_model_1.Course.findById(data.courseId);
    if (!course)
        throw new AppError_1.default(404, "Course not found");
    const existing = await enroll_model_1.Enroll.findOne({
        userId: data.userId,
        courseId: data.courseId,
    });
    if (existing && paidEnrollmentStatuses.includes(existing.paymentStatus)) {
        await ensureUserCourseAccess(data.userId, data.courseId);
        return {
            enrollment: existing,
            isEnrolled: true,
            paymentRequired: false,
        };
    }
    const courseName = course.title;
    const amount = Number(course.prices || 0);
    const shouldSkipPayment = findUser.role !== user_interface_1.IRole.USER || amount <= 0;
    if (shouldSkipPayment) {
        const enrollment = await createCompletedEnrollment({
            userId: data.userId,
            courseId: data.courseId,
            courseName,
            amount: 0,
            paymentStatus: enroll_interface_1.IPaymentStauts.FREE,
        });
        return {
            enrollment,
            isEnrolled: true,
            paymentRequired: false,
        };
    }
    const checkout = await createStripeCheckoutSession({
        userId: data.userId,
        courseId: data.courseId,
        courseName,
        amount,
    });
    return {
        ...checkout,
        isEnrolled: false,
        paymentRequired: true,
    };
};
const retrieveStripeSession = async (sessionId) => {
    if (!env_1.envVers.STRIPE.SECRET_KEY) {
        throw new AppError_1.default(500, "Stripe is not configured");
    }
    const response = await fetch(`https://api.stripe.com/v1/checkout/sessions/${sessionId}`, {
        headers: {
            Authorization: `Bearer ${env_1.envVers.STRIPE.SECRET_KEY}`,
        },
    });
    const session = await response.json();
    if (!response.ok) {
        throw new AppError_1.default(400, session?.error?.message || "Stripe session lookup failed");
    }
    return session;
};
const completeEnrollmentFromStripeSession = async (session) => {
    if (session.payment_status !== "paid") {
        throw new AppError_1.default(400, "Payment is not completed");
    }
    const userId = session.metadata?.userId;
    const courseId = session.metadata?.courseId;
    const courseName = session.metadata?.courseName;
    if (!userId || !courseId || !courseName) {
        throw new AppError_1.default(400, "Stripe session metadata is missing");
    }
    return createCompletedEnrollment({
        userId: new mongoose_1.Types.ObjectId(userId),
        courseId: new mongoose_1.Types.ObjectId(courseId),
        courseName,
        amount: Number(session.amount_total || 0) / 100,
        paymentStatus: enroll_interface_1.IPaymentStauts.PAID,
        stripeSessionId: session.id,
    });
};
const confirmStripeCheckout = async (sessionId) => {
    const session = await retrieveStripeSession(sessionId);
    return completeEnrollmentFromStripeSession(session);
};
const verifyStripeWebhook = (payload, signature) => {
    if (!env_1.envVers.STRIPE.WEBHOOK_SECRET) {
        throw new AppError_1.default(500, "Stripe webhook secret is not configured");
    }
    const entries = signature.split(",").reduce((acc, item) => {
        const [key, value] = item.split("=");
        if (!key || !value)
            return acc;
        acc[key] = [...(acc[key] || []), value];
        return acc;
    }, {});
    const timestamp = entries.t?.[0];
    const signatures = entries.v1 || [];
    if (!timestamp || signatures.length === 0) {
        throw new AppError_1.default(400, "Invalid Stripe signature");
    }
    const signedPayload = `${timestamp}.${payload.toString("utf8")}`;
    const expectedSignature = crypto_1.default
        .createHmac("sha256", env_1.envVers.STRIPE.WEBHOOK_SECRET)
        .update(signedPayload)
        .digest("hex");
    const expectedBuffer = Buffer.from(expectedSignature, "hex");
    const isValid = signatures.some((item) => {
        const signatureBuffer = Buffer.from(item, "hex");
        return (signatureBuffer.length === expectedBuffer.length &&
            crypto_1.default.timingSafeEqual(signatureBuffer, expectedBuffer));
    });
    if (!isValid) {
        throw new AppError_1.default(400, "Invalid Stripe webhook signature");
    }
};
const handleStripeWebhook = async (payload, signature) => {
    verifyStripeWebhook(payload, signature);
    const event = JSON.parse(payload.toString("utf8"));
    if (event.type === "checkout.session.completed") {
        await completeEnrollmentFromStripeSession(event.data.object);
    }
    return { received: true };
};
exports.enrollServices = {
    enrollCourse,
    confirmStripeCheckout,
    handleStripeWebhook,
};
//# sourceMappingURL=enroll.services.js.map