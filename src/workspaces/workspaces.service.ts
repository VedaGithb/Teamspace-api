import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateWorkspaceDto } from './dto/create-workspace.dto.js';
import { Prisma, Role } from '@prisma/client';
import { AddMemberDto } from './dto/add-member.dto.js';

@Injectable()
export class WorkspacesService {
    constructor(private readonly prisma: PrismaService) { }

    async create(userId: string, dto: CreateWorkspaceDto) {
        const name = dto.name.trim();
        const slug = dto.slug.trim().toLowerCase();

        try {
            return await this.prisma.$transaction(async (tx) => {
                const workspace = await tx.workspace.create({
                    data: {
                        name,
                        slug
                    },
                    select: {
                        id: true,
                        name: true,
                        slug: true,
                        createdAt: true
                    }
                })

                const membership = await tx.membership.create({
                    data: {
                        role: Role.OWNER,
                        userId,
                        workspaceId: workspace.id
                    }
                })

                return { workspace, role: membership.role }
            })
        } catch (err) {
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
                throw new ConflictException('Воркспейс с таким slug уже существует');
            }

            throw err;
        }
    }

    async findAllForUser(userId: string) {
        return await this.prisma.membership.findMany({
            where: { userId },
            select: {
                role: true,
                workspace: {
                    select: {
                        id: true,
                        name: true,
                        slug: true,
                        createdAt: true
                    }
                }
            }
        })
    }

    async findOne(workspaceId: string) {
        const workspace = await this.prisma.workspace.findUnique({
            where: { id: workspaceId },
            select: {
                id: true,
                name: true,
                slug: true,
                createdAt: true,
                memberships: {
                    select: {
                        user: {
                            select: {
                                id: true,
                                email: true
                            }
                        },
                        role: true,
                    }
                }
            }
        })

        if (!workspace) {
            throw new NotFoundException('Воркспейс не найден')
        }

        return workspace;
    }

    async addMember(workspaceId: string, dto: AddMemberDto) {
        const email = dto.email.trim().toLowerCase();
        const user = await this.prisma.user.findFirst({
            where: { email },
            select: { id: true }
        })

        if (!user) {
            throw new NotFoundException('Пользователь не найден');
        }

        try {
            return await this.prisma.membership.create({
                data: {
                    workspaceId,
                    userId: user.id,
                    role: dto.role
                },
                select: {
                    id: true,
                    workspaceId: true,
                    userId: true,
                    role: true,
                    createdAt: true,
                    user: {
                        select: {
                            id: true,
                            email: true
                        }
                    }
                }
            })
        } catch (err) {
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
                throw new ConflictException('Пользователь уже состоит в команде');
            }

            throw err;
        }
    }

    async remove(workspaceId: string) {
        try {
            await this.prisma.workspace.delete({
                where: {
                    id: workspaceId
                }
            })

            return { message: 'Воркспейс удалён' }
        } catch (err) {
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
                throw new NotFoundException('Запись не найдена');
            }

            throw err;
        }
    }
}
