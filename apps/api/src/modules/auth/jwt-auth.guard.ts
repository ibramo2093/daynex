import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { RequestWithContext } from '../../common/middleware/correlation-id.middleware';

export const SESSION_COOKIE_NAME = 'daynex_session';
export const CSRF_COOKIE_NAME = 'daynex_csrf';

interface JwtPayload {
  sub: string;
  email: string;
  name: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(JwtService) private readonly jwtService: JwtService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RequestWithContext>();

    const authHeader = req.headers.authorization;
    const bearerToken =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : undefined;

    const cookies = (req.cookies ?? {}) as Record<string, string | undefined>;
    const cookieToken = cookies[SESSION_COOKIE_NAME];
    const token = bearerToken ?? cookieToken;

    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    // If authenticated via browser cookie on a state-changing request, enforce CSRF header
    const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase());
    if (!bearerToken && cookieToken && isMutating) {
      const csrfCookie = cookies[CSRF_COOKIE_NAME];
      const csrfHeader = req.headers['x-csrf-token'];
      if (
        !csrfCookie ||
        typeof csrfHeader !== 'string' ||
        csrfCookie !== csrfHeader
      ) {
        throw new ForbiddenException({
          code: 'CSRF_INVALID',
          message: 'Invalid or missing CSRF token',
        });
      }
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.config.get<string>('JWT_SECRET', 'dev-jwt-secret-change-me'),
      });
      req.user = {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
      };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired session token');
    }
  }
}
