import { Role } from "@prisma/client";
import { IsEmail, IsIn } from "class-validator";

export class AddMemberDto {
    @IsEmail()
    email: string

    @IsIn([Role.ADMIN, Role.MEMBER])
    role: Role
}