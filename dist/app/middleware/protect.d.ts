import { NextFunction, Request, Response } from "express";
export declare const checkAuths: (...auths: string[]) => (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const checkAdminOrMentor: (req: Request, res: Response, next: NextFunction) => Promise<void>;
//# sourceMappingURL=protect.d.ts.map