import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { AccessTokenPayload, AuthenticatedRequest } from "../types/auth-user.types.js";


@Injectable()
export class JwtAuthGuard implements CanActivate {
    constructor(private readonly jwt: JwtService) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest<AuthenticatedRequest>()

        const token = request.headers.authorization;

        if (!token || !token.startsWith('Bearer ')) {
            throw new UnauthorizedException('Требуется токен авторизации');
        }

        const onlyToken = token.slice(7).trim();

        if (onlyToken === "") {
            throw new UnauthorizedException("Требуется токен авторизации");
        }

        const secret = process.env.JWT_ACCESS_SECRET;
        if (!secret) {
            throw new Error('JWT_ACCESS_SECRET не задан');
        }

        let payload: AccessTokenPayload;

        try {
            payload = await this.jwt.verifyAsync<AccessTokenPayload>(onlyToken, { secret });
        } catch {
            throw new UnauthorizedException('Недействительный или просроченный токен');
        }

        if (payload.type !== 'access' || !payload.sub || !payload.email) {
            throw new UnauthorizedException('Недействительный или просроченный токен')
        }

        request.user = {
            id: payload.sub,
            email: payload.email,
        }

        return true;
    }
}