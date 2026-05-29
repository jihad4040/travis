import nodemailer from "nodemailer";
import path from "path";
import ejs from "ejs";
import AppError from "../utils/AppError";
import { envVers } from "./env";

const smtpPort = Number(envVers.EMAIL_SENDER.SMTP_PORT);

const transport = nodemailer.createTransport({
    host: envVers.EMAIL_SENDER.SMTP_HOST,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
        user: envVers.EMAIL_SENDER.SMTP_USER,
        pass: envVers.EMAIL_SENDER.SMTP_PASS,
    },
});

interface sendEmailsOptions {
    to: string;
    subject: string;
    templateName?: string;
    templateData?: Record<string, any>;
    attachments?: {
        filename: string;
        content: Buffer | string;
        contentType: string;
    }[];
}

export const sendEmail = async ({
    to,
    subject,
    templateName,
    templateData,
    attachments,
}: sendEmailsOptions) => {
    try {
        const templatePath = path.resolve(__dirname, "templates", `${templateName}.ejs`);
        const html = await ejs.renderFile(templatePath, templateData);

        const info = await transport.sendMail({
            from: envVers.EMAIL_SENDER.SMTP_FROM,
            to,
            subject,
            html,
            attachments: attachments?.map((item) => ({
                filename: item.filename,
                content: item.content,
                contentType: item.contentType,
            })),
        });

        console.log(`/21131/ Email sent to ${to} : ${info.messageId}`);
    } catch (error: any) {
        if (error?.code === "EAUTH" || error?.responseCode === 535) {
            console.error(
                `Email auth failed for ${envVers.EMAIL_SENDER.SMTP_USER}. Check SMTP_USER and SMTP_PASS/app password.`,
            );
            throw new AppError(400, "Email authentication failed.");
        }

        console.error("Email Error:", error);
        throw new AppError(400, "Email send failed.");
    }
};
