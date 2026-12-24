import type { Request } from "express";

export interface AccessTokenPayload {
    sub: string,
    email: string,
    type: 'access',
};

export interface AuthUser {
    id: string,
    email: string,
};

export interface AuthenticatedRequest extends Request {
    user?: AuthUser,
};