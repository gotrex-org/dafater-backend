import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { UidSerializerInterceptor } from './common/uid-serializer.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  // rawBody: توقيع واتساب يُحسب على الطلب كما وصل. وطلباته تصل إلى 3MB
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  app.useBodyParser('json', { limit: '3mb' });

  app.setGlobalPrefix('api', {
    // مسارات يحددها معيار OAuth، ويقرؤها Claude من جذر الموقع
    exclude: ['.well-known/oauth-protected-resource', '.well-known/oauth-protected-resource/api/mcp', '.well-known/oauth-authorization-server'],
  });

  app.enableCors({
    origin: (process.env.CORS_ORIGIN || 'http://localhost:3000').split(','),
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  // expose `uid` as the public `id`; never leak the integer surrogate key
  app.useGlobalInterceptors(new UidSerializerInterceptor());

  const port = Number(process.env.PORT) || 4000;
  await app.listen(port, '0.0.0.0');
  // eslint-disable-next-line no-console
  console.log(`Dafater API running on http://localhost:${port}/api`);
}
bootstrap();
