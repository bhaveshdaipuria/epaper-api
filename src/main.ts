import { NestFactory, Reflector } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { AtGuard } from './auth/common/guards';
import { config } from 'dotenv';
import * as express from 'express';
import { join } from 'path';

async function bootstrap() {
  config();
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    credentials: true,
    origin: [
      'http://localhost:5173',
      'https://localhost:5173',
      'https://localhost:3000',
      'http://localhost:3000',
      'https://epapertest.astconsulting.in/',
      'https://epaper.prabhatkhabar.com',
      'https://epaperdev.prabhatkhabar.com',
    ],
    methods: ['POST', 'PUT', 'DELETE', 'GET', 'PATCH'],
    // allowedHeaders: '*'
  });

  app.use(express.json());
  app.use(
    express.urlencoded({
      extended: true,
    }),
  );

  app.useGlobalPipes(new ValidationPipe());
  app.setGlobalPrefix('api/');
  app.use('/public', express.static(join(__dirname, '..', 'public')));
  await app.listen(process.env.PORT);
}
bootstrap();
