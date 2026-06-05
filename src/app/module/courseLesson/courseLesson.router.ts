import { Router } from "express";
import { LessionController } from "./courseLesson.controller";
import { multerUpload } from "../../config/multer.config";
import { checkAdminOrMentor, checkAuths } from "../../middleware/protect";

const LessionRouter = Router();


LessionRouter.post("/create", checkAdminOrMentor, multerUpload.fields([
    { name: 'scorm', maxCount: 1 },  // SCORM .zip ফাইলের জন্য
    { name: 'video', maxCount: 1 },  // ভিডিও ফাইলের জন্য
    { name: 'audio', maxCount: 1 },  // অডিও ফাইলের জন্য
    { name: 'pdf', maxCount: 1 },    // PDF ফাইলের জন্য
    { name: 'image', maxCount: 1 },  // চিত্র ফাইলের জন্য
]), LessionController.createLesson);




LessionRouter.patch("/update/lession/info", checkAdminOrMentor, LessionController.updateLessonContent);
LessionRouter.patch("/delete/lession", checkAdminOrMentor, LessionController.deleteLesson);

LessionRouter.patch("/:courseId/:moduleId/:lessonId/content", checkAdminOrMentor, multerUpload.fields([
    { name: 'scorm', maxCount: 1 },  // SCORM .zip ফাইলের জন্য
    { name: 'video', maxCount: 1 },  // ভিডিও ফাইলের জন্য
    { name: 'audio', maxCount: 1 },  // অডিও ফাইলের জন্য
    { name: 'pdf', maxCount: 1 },    // PDF ফাইলের জন্য
    { name: 'image', maxCount: 1 },  // চিত্র ফাইলের জন্য
]), LessionController.updateLessonContentVideo);

// SCORM Progress Tracking Routes
LessionRouter.post("/:courseId/:moduleId/:lessonId/scorm-progress", checkAuths(), LessionController.saveScormProgress);
LessionRouter.get("/:lessonId/scorm-progress", checkAuths(), LessionController.getScormProgress);

export default LessionRouter;
