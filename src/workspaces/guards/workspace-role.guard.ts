import { BadRequestException, CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { isUUID } from "class-validator";
import { PrismaService } from "../../prisma/prisma.service.js";
import { Role } from "@prisma/client";
import { ROLES_KEY } from "../decorator/roles.decorator.js";
import type { AuthenticatedRequest } from "../../auth/types/auth-user.types.js";

@Injectable()
export class WorkspaceRoleGuard implements CanActivate {
    constructor(private readonly reflector: Reflector, private readonly prisma: PrismaService) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const requiredRoles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [context.getHandler(), context.getClass()])
        const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
        if (!request.user) {
            throw new UnauthorizedException('Сначала надо авторизоваться');
        }

        const workspaceId = request.params.workspaceId;
        if (typeof workspaceId !== 'string' || !isUUID(workspaceId)) {
            throw new BadRequestException('Неверный workspaceId');
        }

        const membership = await this.prisma.membership.findUnique({
            where: {
                userId_workspaceId: {
                    userId: request.user.id,
                    workspaceId: workspaceId
                }
            }
        })

        if (!membership) {
            throw new ForbiddenException('Нет доступа к этому воркспейсу');
        }

        if (requiredRoles && requiredRoles.length > 0 && !requiredRoles.includes(membership.role)) {
            throw new ForbiddenException('Недостаточно прав для этого действия')
        }

        return true;
    }
}