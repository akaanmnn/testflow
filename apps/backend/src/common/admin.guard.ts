import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { JwtPayload } from '@testflow/shared-types';

/** JwtAuthGuard'dan SONRA kullanılır — sadece admin rolüne izin verir. */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const user = ctx.switchToHttp().getRequest().user as JwtPayload | undefined;
    if (user?.role !== 'admin') {
      throw new ForbiddenException('Bu işlem için yönetici yetkisi gerekir.');
    }
    return true;
  }
}
