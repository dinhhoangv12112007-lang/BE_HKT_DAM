import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configure } from './configure.js';

const app = await NestFactory.create(AppModule);
configure(app);
await app.listen(3000, 'localhost');
