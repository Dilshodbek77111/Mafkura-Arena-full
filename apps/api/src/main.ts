import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';
import { loadConfig } from './config';

async function bootstrap() {
  const cfg = loadConfig();
  if (!cfg.smtp) console.warn('SMTP is not configured; email outbox worker is disabled in this environment.');
  const app = await NestFactory.create(AppModule.forRoot(cfg));
  configureApp(app, cfg);
  app.enableShutdownHooks();
  await app.listen(cfg.port);
  console.log(`API listening on :${cfg.port}`);
}
bootstrap().catch((e) => { console.error(e); process.exit(1); });
