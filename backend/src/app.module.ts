import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

import { SensorDataModule } from './sensor-data/sensor-data.module.js';
import { RedisModule } from './redis/redis.module.js';
import { AnalyticsModule } from './analytics/analytics.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const uri = configService.getOrThrow<string>('MONGODB_URI').trim();
        if (!uri) throw new Error('MONGODB_URI debe tener un valor.');
        return { uri, dbName: 'taller5iot' };
      },
    }),

    SensorDataModule,
    RedisModule,
    AnalyticsModule,
    RealtimeModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
