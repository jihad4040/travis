import { Request, Response, Router } from "express";
import { UserController } from "./user.controller";
import { checkAuths } from "../../middleware/protect";
import { multerUpload } from "../../config/multer.config";
import { IRole } from "./user.interface";
import passport from "passport";
import jwt from "jsonwebtoken";
import { envVers } from "../../config/env";
import { generateJwt } from "../../utils/generateJwt";

const UserRouter = Router();


UserRouter.get("/microsoft", (req, res, next) => {
  const { frontendUrl } = req.query;
  const state = frontendUrl
    ? Buffer.from(frontendUrl as string).toString("base64")
    : undefined;
  passport.authenticate("microsoft", { state })(req, res, next);
});

interface AuthenticatedUser {
  _id: string;
  role: string;
  email: string;
}

UserRouter.get(
  "/microsoft/callback",
  (req, res, next) => {
    console.log(`\n=== [OAuth Diagnostic] Microsoft Callback Hit ===`);
    console.log(`Time: ${new Date().toISOString()}`);
    console.log(`IP: ${req.ip || req.socket.remoteAddress}`);
    console.log(`Code Parameter Present: ${!!req.query.code}`);
    console.log(`================================================\n`);
    next();
  },
  passport.authenticate("microsoft", { session: false }),
  async (req: Request, res: Response) => {
    const user = req.user as AuthenticatedUser | undefined;

    if (!user) {
      return res.status(401).send({
        success: false,
        message: "User not authenticated",
      });
    }

    const tokens = await generateJwt(user as any);

    // Decode the frontendUrl from state query parameter if present
    const state = req.query.state as string | undefined;
    let frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    if (state) {
      try {
        frontendUrl = Buffer.from(state, "base64").toString("utf-8");
      } catch (err) {
        console.error("Failed to decode state:", err);
      }
    } else {
      const host = req.headers.host || "";
      if ((host.includes("localhost") || host.includes("127.0.0.1")) && frontendUrl.includes("learning.awcompaniesinc.com")) {
        frontendUrl = "https://learning.awcompaniesinc.com";
      }
    }

    res.redirect(`${frontendUrl}/oauth-success?token=${tokens.accessToken}&refreshToken=${tokens.refreshToken}`);
  }
);


UserRouter.post("/signIn", UserController.SingIn);
UserRouter.post("/signUp", UserController.SignUp);
UserRouter.post("/createEmployee", checkAuths(IRole.ADMIN), UserController.createEmployee);
UserRouter.patch("/employee/:employeeId/status", checkAuths(IRole.ADMIN), UserController.updateEmployeeStatus);
UserRouter.post("/refreshToken", UserController.getAccessTokenUseRefreshToken)
UserRouter.get("/get/allUser", UserController.getAllUser);
UserRouter.get("/getAllEmployee", checkAuths(IRole.ADMIN), UserController.getAllEmployee);
UserRouter.get("/getMe", checkAuths(), UserController.getMe);
UserRouter.patch("/changePassword", checkAuths(), UserController.changePassword);
UserRouter.delete("/delete/:userId", checkAuths(), UserController.deleteUser);
UserRouter.patch("/update/user/Profile/:id", checkAuths(), multerUpload.single("avatarUrl"), UserController.updateUserProfile);


export default UserRouter;
