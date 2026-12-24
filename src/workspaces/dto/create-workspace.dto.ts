import { IsNotEmpty, IsString, Length, Matches } from "class-validator";

export class CreateWorkspaceDto {
    @IsString()
    @IsNotEmpty()
    @Length(2, 80)
    name: string

    @IsString()
    @Length(2, 60)
    @Matches(/^[a-z0-9-]+$/)
    slug: string
}