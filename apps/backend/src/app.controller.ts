import { Controller, Get } from '@nestjs/common';
import { SHARED_TYPES_VERSION } from '@testflow/shared-types';

@Controller()
export class AppController {
  /** Faz 0 sağlık kontrolü — Faz 1'de gerçek modüller eklenecek. */
  @Get('health')
  health() {
    return {
      status: 'ok',
      service: 'testflow-backend',
      sharedTypesVersion: SHARED_TYPES_VERSION,
    };
  }
}
