import { StandardSchemaValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { vi } from 'vitest';
import { AnalyticsController } from '../src/analytics/analytics.controller.js';
import { AnalyticsService } from '../src/analytics/analytics.service.js';
import { SensorDataController } from '../src/sensor-data/sensor-data.controller.js';
import { SensorDataService } from '../src/sensor-data/sensor-data.service.js';

describe('Validación HTTP', () => {
  let app: INestApplication;
  const sensors = {
    create: vi.fn(),
    findLatest: vi.fn(),
    findHistory: vi.fn().mockResolvedValue([]),
    getDeviceStatus: vi.fn(),
  };
  const analytics = {
    getSummary: vi.fn().mockResolvedValue({ deviceId: 'esp32', totalLecturas: 1 }),
    getHourly: vi.fn(),
    getTrends: vi.fn(),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [SensorDataController, AnalyticsController],
      providers: [
        { provide: SensorDataService, useValue: sensors },
        { provide: AnalyticsService, useValue: analytics },
      ],
    }).compile();

    app = module.createNestApplication();
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it.each([
    '/sensor-data/latest?deviceId=%20',
    '/sensor-data/status',
    '/sensor-data/status?deviceId=esp32&deviceId=otro',
    '/sensor-data/history?deviceId=esp32&limit=1&limit=2',
    '/sensor-data/history?deviceId=esp32&limit=101',
    '/sensor-data/history?deviceId=esp32&limit=0',
    '/sensor-data/history?deviceId=esp32&from=2026-11-27T12:01:00Z&to=2026-11-27T12:00:00Z',
    '/analytics/summary?deviceId=esp32&deviceId=otro',
    '/analytics/promedios-hora?deviceId=esp32&from=2026-11-27T12:00:00Z&from=2026-11-27T12:01:00Z',
    '/analytics/promedios-hora?deviceId=esp32&from=2026-11-27T12:01:00Z&to=2026-11-27T12:00:00Z',
    '/analytics/tendencias?deviceId=esp32&minutos=10&minutos=20',
    '/analytics/tendencias?deviceId=esp32&minutos=1441',
  ])('devuelve 400 con parámetros inválidos en %s', async (path) => {
    await request(app.getHttpServer()).get(path).expect(400);
  });

  it('normaliza el identificador de resumen igual que el resto de analíticas', async () => {
    await request(app.getHttpServer()).get('/analytics/summary?deviceId=%20esp32%20')
      .expect(200, { deviceId: 'esp32', totalLecturas: 1 });
    expect(analytics.getSummary).toHaveBeenCalledExactlyOnceWith('esp32');
  });

  it('aplica el límite predeterminado de 100 al histórico', async () => {
    await request(app.getHttpServer()).get('/sensor-data/history?deviceId=esp32').expect(200, []);
    expect(sensors.findHistory).toHaveBeenCalledExactlyOnceWith({ deviceId: 'esp32', limit: 100 });
  });

  it.each([
    { deviceId: '' },
    { temperatura: '22' },
    { humedad: 101 },
    { nivelAgua: 2.5 },
    { receivedAt: '2026-11-27T12:00:00Z' },
  ])('rechaza las mediciones inválidas sin invocar persistencia (%j)', async (invalidFields) => {
    await request(app.getHttpServer()).post('/sensor-data')
      .send({ deviceId: 'esp32', temperatura: 22, humedad: 60, nivelAgua: 2, ...invalidFields })
      .expect(400);
    expect(sensors.create).not.toHaveBeenCalled();
  });
});
