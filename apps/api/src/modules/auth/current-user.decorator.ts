import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { RequestWithContext } from '../../common/middleware/correlation-id.middleware';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const req = ctx.switchToHttp().getRequest<RequestWithContext>();
    if (!req.user) {
      throw new Error('CurrentUser decorator used without JwtAuthGuard');
    }
    return req.user;
  },
);
