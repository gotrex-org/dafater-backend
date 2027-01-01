"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const common_1 = require("@nestjs/common");
const app_module_1 = require("./app.module");
const uid_serializer_interceptor_1 = require("./common/uid-serializer.interceptor");
const http_exception_filter_1 = require("./common/filters/http-exception.filter");
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule, { rawBody: true });
    app.useBodyParser('json', { limit: '3mb' });
    app.setGlobalPrefix('api', {
        exclude: ['.well-known/oauth-protected-resource', '.well-known/oauth-protected-resource/api/mcp', '.well-known/oauth-authorization-server'],
    });
    app.enableCors({
        origin: (process.env.CORS_ORIGIN || 'http://localhost:3000').split(','),
        credentials: true,
    });
    app.useGlobalPipes(new common_1.ValidationPipe({
        whitelist: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
    }));
    app.useGlobalFilters(new http_exception_filter_1.HttpExceptionFilter());
    app.useGlobalInterceptors(new uid_serializer_interceptor_1.UidSerializerInterceptor());
    const port = Number(process.env.PORT) || 4000;
    await app.listen(port, '0.0.0.0');
    console.log(`Dafater API running on http://localhost:${port}/api`);
}
bootstrap();
//# sourceMappingURL=main.js.map