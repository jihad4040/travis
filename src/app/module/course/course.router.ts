import { Router } from "express";
import { courseController } from "./course.controller";
import { multerUpload } from "../../config/multer.config";
import { checkAdminOrMentor, checkAuths } from "../../middleware/protect";
import { IRole } from "../user/user.interface";

const CourseRouter = Router();


CourseRouter.post("/create", checkAdminOrMentor, multerUpload.fields([{ name: "thumbnail", maxCount: 1 }, { name: "instructorProfile", maxCount: 1 }]), courseController.createCourse);
CourseRouter.post("/import-zip", checkAdminOrMentor, multerUpload.single("zipFile"), courseController.importCourseFromZip);
CourseRouter.get("/allCourse", checkAuths(), courseController.getAllCourse);
CourseRouter.patch("/update/course", checkAdminOrMentor, multerUpload.fields([{ name: "thumbnail", maxCount: 1 }, { name: "instructorProfile", maxCount: 1 }]), courseController.updateCourseInformation);
CourseRouter.get("/getRecomandationCourse" , courseController.recomandationCourse);
CourseRouter.get("/course/:courseId", checkAuths(), courseController.getCourseWithProgress);
CourseRouter.delete("/delete/:courseId", checkAdminOrMentor, courseController.deleteCourse);
CourseRouter.get("/get/coursebasicInfo/:courseId", courseController.getSingleCourse);


export default CourseRouter;
