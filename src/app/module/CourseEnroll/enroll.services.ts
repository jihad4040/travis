import crypto from "crypto";
import { Types } from "mongoose";
import { envVers } from "../../config/env";
import AppError from "../../utils/AppError";
import { Course } from "../course/course.model";
import { UserCourseProgressServices } from "../userCourseProgress/UserCourseProgress.services";
import { IRole } from "../user/user.interface";
import { User } from "../user/user.model";
import { IPaymentStauts } from "./enroll.interface";
import { Enroll } from "./enroll.model";

const paidEnrollmentStatuses = [IPaymentStauts.FREE, IPaymentStauts.PAID];

const ensureUserCourseAccess = async (
  userId: Types.ObjectId,
  courseId: Types.ObjectId,
) => {
  await User.updateOne(
    { _id: userId, "enrollCourse.courseId": { $ne: courseId } },
    { $push: { enrollCourse: { courseId, date: new Date() } } },
  );
  await UserCourseProgressServices.createProgressForUser(
    String(userId),
    String(courseId),
  );
};

const createCompletedEnrollment = async (data: {
  userId: Types.ObjectId;
  courseId: Types.ObjectId;
  courseName: string;
  amount?: number;
  paymentStatus: IPaymentStauts.FREE | IPaymentStauts.PAID;
  stripeSessionId?: string;
}) => {
  const existing = await Enroll.findOne({
    userId: data.userId,
    courseId: data.courseId,
  });

  if (existing && paidEnrollmentStatuses.includes(existing.paymentStatus)) {
    await ensureUserCourseAccess(data.userId, data.courseId);
    return existing;
  }

  const enroll = existing
    ? await Enroll.findByIdAndUpdate(
        existing._id,
        {
          $set: {
            courseName: data.courseName,
            amount: data.amount || 0,
            paymentStatus: data.paymentStatus,
            stripeSessionId: data.stripeSessionId,
          },
        },
        { new: true, runValidators: true },
      )
    : await Enroll.create({
        userId: data.userId,
        courseId: data.courseId,
        courseName: data.courseName,
        amount: data.amount || 0,
        paymentStatus: data.paymentStatus,
        stripeSessionId: data.stripeSessionId,
      });

  if (!enroll) throw new AppError(400, "Enroll failed");

  await ensureUserCourseAccess(data.userId, data.courseId);
  return enroll;
};

const createStripeCheckoutSession = async (data: {
  userId: Types.ObjectId;
  courseId: Types.ObjectId;
  courseName: string;
  amount: number;
}) => {
  if (!envVers.STRIPE.SECRET_KEY) {
    throw new AppError(500, "Stripe is not configured");
  }

  const params = new URLSearchParams();
  params.append("mode", "payment");
  params.append("success_url", envVers.STRIPE.SUCCESS_URL);
  params.append("cancel_url", envVers.STRIPE.CANCEL_URL);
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
      Authorization: `Bearer ${envVers.STRIPE.SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params,
  });

  const session = await response.json();

  if (!response.ok) {
    throw new AppError(400, session?.error?.message || "Stripe checkout failed");
  }

  return {
    checkoutUrl: session.url,
    sessionId: session.id,
    paymentStatus: IPaymentStauts.PENDING,
  };
};

const enrollCourse = async (data: {
  userId: Types.ObjectId;
  courseId: Types.ObjectId;
}) => {
  const findUser = await User.findById(data.userId);
  if (!findUser) throw new AppError(400, "User not found");

  const course = await Course.findById(data.courseId);
  if (!course) throw new AppError(404, "Course not found");

  const existing = await Enroll.findOne({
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
  const shouldSkipPayment = findUser.role !== IRole.USER || amount <= 0;

  if (shouldSkipPayment) {
    const enrollment = await createCompletedEnrollment({
      userId: data.userId,
      courseId: data.courseId,
      courseName,
      amount: 0,
      paymentStatus: IPaymentStauts.FREE,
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

const retrieveStripeSession = async (sessionId: string) => {
  if (!envVers.STRIPE.SECRET_KEY) {
    throw new AppError(500, "Stripe is not configured");
  }

  const response = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${sessionId}`,
    {
      headers: {
        Authorization: `Bearer ${envVers.STRIPE.SECRET_KEY}`,
      },
    },
  );

  const session = await response.json();

  if (!response.ok) {
    throw new AppError(400, session?.error?.message || "Stripe session lookup failed");
  }

  return session;
};

const completeEnrollmentFromStripeSession = async (session: any) => {
  if (session.payment_status !== "paid") {
    throw new AppError(400, "Payment is not completed");
  }

  const userId = session.metadata?.userId;
  const courseId = session.metadata?.courseId;
  const courseName = session.metadata?.courseName;

  if (!userId || !courseId || !courseName) {
    throw new AppError(400, "Stripe session metadata is missing");
  }

  return createCompletedEnrollment({
    userId: new Types.ObjectId(userId),
    courseId: new Types.ObjectId(courseId),
    courseName,
    amount: Number(session.amount_total || 0) / 100,
    paymentStatus: IPaymentStauts.PAID,
    stripeSessionId: session.id,
  });
};

const confirmStripeCheckout = async (sessionId: string) => {
  const session = await retrieveStripeSession(sessionId);
  return completeEnrollmentFromStripeSession(session);
};

const verifyStripeWebhook = (payload: Buffer, signature: string) => {
  if (!envVers.STRIPE.WEBHOOK_SECRET) {
    throw new AppError(500, "Stripe webhook secret is not configured");
  }

  const entries = signature.split(",").reduce<Record<string, string[]>>(
    (acc, item) => {
      const [key, value] = item.split("=");
      if (!key || !value) return acc;
      acc[key] = [...(acc[key] || []), value];
      return acc;
    },
    {},
  );

  const timestamp = entries.t?.[0];
  const signatures = entries.v1 || [];

  if (!timestamp || signatures.length === 0) {
    throw new AppError(400, "Invalid Stripe signature");
  }

  const signedPayload = `${timestamp}.${payload.toString("utf8")}`;
  const expectedSignature = crypto
    .createHmac("sha256", envVers.STRIPE.WEBHOOK_SECRET)
    .update(signedPayload)
    .digest("hex");

  const expectedBuffer = Buffer.from(expectedSignature, "hex");
  const isValid = signatures.some((item) => {
    const signatureBuffer = Buffer.from(item, "hex");
    return (
      signatureBuffer.length === expectedBuffer.length &&
      crypto.timingSafeEqual(signatureBuffer, expectedBuffer)
    );
  });

  if (!isValid) {
    throw new AppError(400, "Invalid Stripe webhook signature");
  }
};

const handleStripeWebhook = async (payload: Buffer, signature: string) => {
  verifyStripeWebhook(payload, signature);
  const event = JSON.parse(payload.toString("utf8"));

  if (event.type === "checkout.session.completed") {
    await completeEnrollmentFromStripeSession(event.data.object);
  }

  return { received: true };
};

export const enrollServices = {
  enrollCourse,
  confirmStripeCheckout,
  handleStripeWebhook,
};
