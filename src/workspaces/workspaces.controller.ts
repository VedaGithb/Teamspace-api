import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { WorkspacesService } from './workspaces.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/types/auth-user.types.js';
import { CreateWorkspaceDto } from './dto/create-workspace.dto.js';
import { WorkspaceRoleGuard } from './guards/workspace-role.guard.js';
import { AddMemberDto } from './dto/add-member.dto.js';
import { Roles } from './decorator/roles.decorator.js';
import { Role } from '@prisma/client';

@UseGuards(JwtAuthGuard)
@Controller('workspaces')
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) { }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateWorkspaceDto) {
    return this.workspacesService.create(user.id, dto);
  }

  @Get()
  findAllForUser(@CurrentUser() user: AuthUser) {
    return this.workspacesService.findAllForUser(user.id);
  }

  @UseGuards(WorkspaceRoleGuard)
  @Get(':workspaceId')
  findOne(@Param('workspaceId') workspaceId: string) {
    return this.workspacesService.findOne(workspaceId);
  }

  @Roles(Role.OWNER, Role.ADMIN)
  @UseGuards(WorkspaceRoleGuard)
  @Post(':workspaceId/members')
  addMember(@Param('workspaceId') workspaceId: string, @Body() dto: AddMemberDto) {
    return this.workspacesService.addMember(workspaceId, dto);
  }

  @Roles(Role.OWNER)
  @UseGuards(WorkspaceRoleGuard)
  @Delete(':workspaceId')
  remove(@Param('workspaceId') workspaceId: string) {
    return this.workspacesService.remove(workspaceId);
  }
}
