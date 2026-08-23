import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });

  app.useBodyParser('json', { limit: '30mb' });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  // CORS: geliştirmede Vite (5173); üretimde CORS_ORIGIN env'i ile yönetilir (Madde 4).
  // Electron'un kendisi (file://) CORS'a takılmaz; bu ayar tarayıcı tabanlı erişim içindir.
  const corsOrigin = process.env.CORS_ORIGIN;
  app.enableCors({
    origin: corsOrigin ? corsOrigin.split(',').map((o) => o.trim()) : true,
  });

  const port = process.env.PORT ? Number(process.env.PORT) : 3000;

  await app.listen(port);

  console.log(
    `[testflow-backend] http://localhost:${port} üzerinde çalışıyor (GET /health)`,
  );
}

void bootstrap();