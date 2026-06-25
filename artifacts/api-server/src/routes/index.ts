import { Router, type IRouter } from "express";
import healthRouter from "./health";
import businessProfileRouter from "./business-profile";
import servicesRouter from "./services";

const router: IRouter = Router();

router.use(healthRouter);
router.use(businessProfileRouter);
router.use(servicesRouter);

export default router;
