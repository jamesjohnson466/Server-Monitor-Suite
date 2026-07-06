import { Router, type IRouter } from "express";
import healthRouter from "./health";
import monitorsRouter from "./monitors";
import checksRouter from "./checks";
import incidentsRouter from "./incidents";
import alertContactsRouter from "./alert-contacts";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(monitorsRouter);
router.use(checksRouter);
router.use(incidentsRouter);
router.use(alertContactsRouter);
router.use(dashboardRouter);

export default router;
