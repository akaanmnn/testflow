import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { JwtPayload } from '@testflow/shared-types';

/** JwtAuthGuard'ın request'e koyduğu doğrulanmış kullanıcı bilgisi. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtPayload => {
    const req = ctx.switchToHttp().getRequest();
    return req.user as JwtPayload;
  },
);
