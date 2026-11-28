import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { SensorDataService } from './sensor-data.service.js';
import { SensorReading } from './schemas/sensor-reading-schema.js';
import { RedisService } from '../redis/redis.service.js';

describe('SensorDataService', () => {
  let service: SensorDataService;

  const data = { deviceId: 'esp32_1', temperatura: 23, humedad: 65, nivelAgua: 2 };
  const reading = { ...data, receivedAt: new Date('2026-11-27T12:00:00Z') };
  const save = vi.fn();
  const mockSensorReadingModel = Object.assign(vi.fn(function () {
    return { save };
  }), {
    findOne: vi.fn(),
    find: vi.fn(),
  });

  const mockRedisService = {
    setLatestReading: vi.fn(),
    getLatestReading: vi.fn(),
    setHeartbeat: vi.fn(),
    isDeviceOnline: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    save.mockResolvedValue(reading);
    mockRedisService.getLatestReading.mockResolvedValue(null);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SensorDataService,
        {
          provide: getModelToken(SensorReading.name),
          useValue: mockSensorReadingModel,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
      ],
    }).compile();

    service = module.get<SensorDataService>(SensorDataService);
  });

  it('guarda en MongoDB antes de actualizar la última lectura y el heartbeat', async () => {
    await expect(service.create(data)).resolves.toEqual(reading);

    expect(mockSensorReadingModel).toHaveBeenCalledWith(data);
    expect(save).toHaveBeenCalledBefore(mockRedisService.setLatestReading);
    expect(save).toHaveBeenCalledBefore(mockRedisService.setHeartbeat);
    expect(mockRedisService.setLatestReading).toHaveBeenCalledWith(data.deviceId, reading);
    expect(mockRedisService.setHeartbeat).toHaveBeenCalledWith(data.deviceId, 30);
  });

  it('conserva la medición confirmada por MongoDB ante un fallo de Redis', async () => {
    mockRedisService.setLatestReading.mockRejectedValueOnce(new Error('Redis no disponible'));
    await expect(service.create(data)).resolves.toEqual(reading);
  });

  it('omite las actualizaciones de Redis si falla la persistencia en MongoDB', async () => {
    const failure = new Error('MongoDB no disponible');
    save.mockRejectedValueOnce(failure);

    await expect(service.create(data)).rejects.toBe(failure);
    expect(mockRedisService.setLatestReading).not.toHaveBeenCalled();
    expect(mockRedisService.setHeartbeat).not.toHaveBeenCalled();
  });

  it('devuelve la última lectura en caché sin renovar el heartbeat', async () => {
    mockRedisService.getLatestReading.mockResolvedValueOnce(reading);

    await expect(service.findLatest(data.deviceId)).resolves.toEqual(reading);
    expect(mockSensorReadingModel.findOne).not.toHaveBeenCalled();
    expect(mockRedisService.setHeartbeat).not.toHaveBeenCalled();
  });

  it('recupera la última lectura desde MongoDB y repuebla Redis sin renovar el heartbeat', async () => {
    const sort = vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(reading) });
    mockSensorReadingModel.findOne.mockReturnValue({ sort });

    await expect(service.findLatest(data.deviceId)).resolves.toEqual(reading);
    expect(mockSensorReadingModel.findOne).toHaveBeenCalledWith({ deviceId: data.deviceId });
    expect(sort).toHaveBeenCalledWith({ receivedAt: -1 });
    expect(mockRedisService.setLatestReading).toHaveBeenCalledWith(data.deviceId, reading);
    expect(mockRedisService.setHeartbeat).not.toHaveBeenCalled();
  });

  it('filtra el histórico por dispositivo y fechas, ordena y aplica el límite', async () => {
    const from = '2026-11-27T11:00:00Z';
    const to = '2026-11-27T13:00:00Z';
    const query = {
      sort: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      exec: vi.fn().mockResolvedValue([reading]),
    };
    mockSensorReadingModel.find.mockReturnValue(query);

    await expect(service.findHistory({ deviceId: data.deviceId, from, to, limit: 5 }))
      .resolves.toEqual([reading]);
    expect(mockSensorReadingModel.find).toHaveBeenCalledWith({
      deviceId: data.deviceId,
      receivedAt: { $gte: new Date(from), $lte: new Date(to) },
    });
    expect(query.sort).toHaveBeenCalledWith({ receivedAt: -1 });
    expect(query.limit).toHaveBeenCalledWith(5);
    expect(mockRedisService.setHeartbeat).not.toHaveBeenCalled();
  });
});
