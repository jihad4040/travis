"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const user_controller_1 = require("./user.controller");
const protect_1 = require("../../middleware/protect");
const multer_config_1 = require("../../config/multer.config");
const user_interface_1 = require("./user.interface");
const passport_1 = __importDefault(require("passport"));
const generateJwt_1 = require("../../utils/generateJwt");
const UserRouter = (0, express_1.Router)();
UserRouter.get("/microsoft", (req, res, next) => {
    const { frontendUrl } = req.query;
    const state = frontendUrl
        ? Buffer.from(frontendUrl).toString("base64")
        : undefined;
    passport_1.default.authenticate("microsoft", { state })(req, res, next);
});
UserRouter.get("/microsoft/callback", (req, res, next) => {
    console.log(`\n=== [OAuth Diagnostic] Microsoft Callback Hit ===`);
    console.log(`Time: ${new Date().toISOString()}`);
    console.log(`IP: ${req.ip || req.socket.remoteAddress}`);
    console.log(`Code Parameter Present: ${!!req.query.code}`);
    console.log(`================================================\n`);
    next();
}, passport_1.default.authenticate("microsoft", { session: false }), async (req, res) => {
    const user = req.user;
    if (!user) {
        return res.status(401).send({
            success: false,
            message: "User not authenticated",
        });
    }
    const tokens = await (0, generateJwt_1.generateJwt)(user);
    // Decode the frontendUrl from state query parameter if present
    const state = req.query.state;
    let frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    if (state) {
        try {
            frontendUrl = Buffer.from(state, "base64").toString("utf-8");
        }
        catch (err) {
            console.error("Failed to decode state:", err);
        }
    }
    else {
        const host = req.headers.host || "";
        if ((host.includes("localhost") || host.includes("127.0.0.1")) && frontendUrl.includes("learning.awcompaniesinc.com")) {
            frontendUrl = "https://learning.awcompaniesinc.com";
        }
    }
    res.redirect(`${frontendUrl}/oauth-success?token=${tokens.accessToken}&refreshToken=${tokens.refreshToken}`);
});
UserRouter.post("/signIn", user_controller_1.UserController.SingIn);
UserRouter.post("/signUp", user_controller_1.UserController.SignUp);
UserRouter.post("/createEmployee", (0, protect_1.checkAuths)(user_interface_1.IRole.ADMIN), user_controller_1.UserController.createEmployee);
UserRouter.patch("/employee/:employeeId/status", (0, protect_1.checkAuths)(user_interface_1.IRole.ADMIN), user_controller_1.UserController.updateEmployeeStatus);
UserRouter.post("/refreshToken", user_controller_1.UserController.getAccessTokenUseRefreshToken);
UserRouter.get("/get/allUser", user_controller_1.UserController.getAllUser);
UserRouter.get("/getAllEmployee", (0, protect_1.checkAuths)(user_interface_1.IRole.ADMIN), user_controller_1.UserController.getAllEmployee);
UserRouter.get("/getMe", (0, protect_1.checkAuths)(), user_controller_1.UserController.getMe);
UserRouter.patch("/changePassword", (0, protect_1.checkAuths)(), user_controller_1.UserController.changePassword);
UserRouter.delete("/delete/:userId", (0, protect_1.checkAuths)(), user_controller_1.UserController.deleteUser);
UserRouter.patch("/update/user/Profile/:id", (0, protect_1.checkAuths)(), multer_config_1.multerUpload.single("avatarUrl"), user_controller_1.UserController.updateUserProfile);
exports.default = UserRouter;
//# sourceMappingURL=user.router.js.map