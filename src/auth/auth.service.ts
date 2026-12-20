import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs'
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { Prisma } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
import { RedisService } from '../redis/redis.service.js';
import { randomUUID } from 'node:crypto';
import { LoginDto } from './dto/login.dto.js';

export interface RefreshTokenPayload {
    sub: string,
    email: string,
    jti: string,
    type: 'refresh',
}

@Injectable()
export class AuthService {
    private readonly accessTtlSecond = 900;
    private readonly refreshTtlSecond = 7 * 24 * 60 * 60;
    constructor(
        private readonly prisma: PrismaService,
        private readonly jwt: JwtService,
        private readonly redis: RedisService
    ) { }

    private jwtError() {
        if (!process.env.JWT_ACCESS_SECRET || !process.env.JWT_REFRESH_SECRET) {
            throw new Error('Не задан jwt_access или jwt_refresh');
        }
    }

    private async issueTokens(userId: string, email: string) {
        this.jwtError();
        const jti = randomUUID();

        const [accessToken, refreshToken] = await Promise.all([
            this.jwt.signAsync(
                {
                    sub: userId,
                    email,
                    type: 'access',
                },
                {
                    secret: process.env.JWT_ACCESS_SECRET,
                    expiresIn: this.accessTtlSecond,
                },
            ),

            this.jwt.signAsync(
                {
                    sub: userId,
                    email,
                    jti,
                    type: 'refresh',
                },
                {
                    secret: process.env.JWT_REFRESH_SECRET,
                    expiresIn: this.refreshTtlSecond,
                },
            ),
        ]);

        await this.redis.set(`refresh:${userId}:${jti}`, '1', this.refreshTtlSecond)

        return { accessToken, refreshToken }
    }

    private async verifyRefreshToken(token: string) {
        this.jwtError();

        let payload: RefreshTokenPayload;
        try {
            payload = await this.jwt.verifyAsync<RefreshTokenPayload>(token, { secret: process.env.JWT_REFRESH_SECRET });
        } catch {
            throw new UnauthorizedException('Недействительный refresh-токен');
        }

        if (payload.type !== 'refresh' || !payload.sub || !payload.jti) {
            throw new UnauthorizedException('Недействительный refresh-токен');
        }
        return payload;
    }

    async refresh(refreshToken: string) {
        const payload = await this.verifyRefreshToken(refreshToken);

        const deleted = await this.redis.del(`refresh:${payload.sub}:${payload.jti}`);

        if (deleted === 0) {
            throw new UnauthorizedException('Недействительный refresh-токен');
        }

        const user = await this.prisma.user.findUnique({
            where: { id: payload.sub },
            select: { id: true, email: true }
        });

        if (!user) {
            throw new UnauthorizedException('Недействительный refresh-токен');
        }

        return await this.issueTokens(user.id, user.email);
    }

    async register(dto: RegisterDto) {
        const email = dto.email.trim().toLowerCase();
        const passwordHash = await bcrypt.hash(dto.password, 12);

        try {
            return await this.prisma.user.create({
                data: {
                    email: email,
                    passwordHash: passwordHash
                },
                select: {
                    id: true,
                    email: true,
                    createdAt: true
                }
            })
        } catch (err) {
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
                throw new ConflictException('Пользователь с таким email уже существует');
            }

            throw err;
        };
    }

    async login(dto: LoginDto) {
        const email = dto.email.trim().toLowerCase();
        const user = await this.prisma.user.findUnique({ where: { email } });
        if (!user) {
            throw new UnauthorizedException('Неверный email или пароль');
        }

        const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
        if (!isPasswordValid) {
            throw new UnauthorizedException('Неверный email или пароль');
        }

        return await this.issueTokens(user.id, user.email);
    }

    async logout(refreshToken: string) {
        const payload = await this.verifyRefreshToken(refreshToken);
        await this.redis.del(`refresh:${payload.sub}:${payload.jti}`)

        return { message: 'Выход выполнен' }
    }
}
