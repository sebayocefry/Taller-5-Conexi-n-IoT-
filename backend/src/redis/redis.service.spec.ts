import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RedisService } from './redis.service.js';

const client = {
  status: 'ready',
  on: vi.fn(),
  disconnect: vi.fn(),
  get: vi.fn(),
  eval: vi.fn(),
  set: vi.fn(),
  exists: vi.fn(),
};

vi.mock('ioredis', () => ({
  Redis: vi.fn(function () {
    return client;
  }),
}));

describe('RedisService', () => {
  let service: RedisService;
  const reading = {
    deviceId: 'esp32_1',
    temperatura: 24,
    humedad: 60,
    nivelAgua: 2,
    receivedAt: new Date('2026-11-27T12:00:00Z'),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    client.status = 'ready';
    client.get.mockResolvedValue(null);
    client.eval.mockResolvedValue(null);
    client.set.mockResolvedValue('OK');
    client.exists.mockResolvedValue(0);
    service = new RedisService(new ConfigService());
    service.onModuleInit();
  });

  afterEach(() => {
    service.onModuleDestroy();
  });

  it('acota las operaciones y permite reconectar sin acumular comandos', () => {
    expect(Redis).toHaveBeenCalledWith(expect.objectContaining({
      connectTimeout: 1000,
      commandTimeout: 500,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 0,
      autoResendUnfulfilledCommands: false,
      retryStrategy: expect.any(Function),
    }));
  });

  it('escribe el JSON con expiración y lo lee sin modificar el TTL', async () => {
    const key = 'analytics:summary:esp32_1';
    const value = { totalLecturas: 3 };
    client.get.mockResolvedValue(JSON.stringify(value));

    await service.setJson(key, value, 30);
    await expect(service.getJson<typeof value>(key)).resolves.toEqual(value);
    expect(client.set).toHaveBeenCalledExactlyOnceWith(key, '{"totalLecturas":3}', 'EX', 30);
    expect(client.get).toHaveBeenCalledExactlyOnceWith(key);
  });

  it('devuelve miss ante JSON inválido y omite datos no serializables', async () => {
    const circular = { self: {} };
    circular.self = circular;
    client.get.mockResolvedValue('{');

    await expect(service.getJson('analytics:key')).resolves.toBeNull();
    await service.setJson('analytics:circular', circular, 10);
    await service.setJson('analytics:undefined', undefined, 10);
    expect(client.set).not.toHaveBeenCalled();
  });

  it('resuelve sin enviar comandos cuando el cliente está reconectando', async () => {
    client.status = 'reconnecting';

    await expect(service.getJson('analytics:key')).resolves.toBeNull();
    await expect(service.setJson('analytics:key', {}, 10)).resolves.toBeUndefined();
    await expect(service.getLatestReading('esp32_1')).resolves.toBeNull();
    await expect(service.setLatestReading('esp32_1', reading)).resolves.toBeUndefined();
    await expect(service.setHeartbeat('esp32_1')).resolves.toBeUndefined();
    await expect(service.isDeviceOnline('esp32_1')).resolves.toBeNull();
    expect(client.get).not.toHaveBeenCalled();
    expect(client.set).not.toHaveBeenCalled();
    expect(client.eval).not.toHaveBeenCalled();
    expect(client.exists).not.toHaveBeenCalled();
  });

  it('absorbe fallos de los comandos cuando se pierde una conexión lista', async () => {
    const error = new Error('Conexión interrumpida');
    client.get.mockRejectedValue(error);
    client.set.mockRejectedValue(error);
    client.exists.mockRejectedValue(error);
    client.eval.mockRejectedValue(error);

    await expect(service.getJson('analytics:key')).resolves.toBeNull();
    await expect(service.setJson('analytics:key', {}, 10)).resolves.toBeUndefined();
    await expect(service.setHeartbeat('esp32_1')).resolves.toBeUndefined();
    await expect(service.isDeviceOnline('esp32_1')).resolves.toBeNull();
    await expect(service.getLatestReading('esp32_1')).resolves.toBeNull();
    await expect(service.setLatestReading('esp32_1', reading)).resolves.toBeUndefined();
  });

  it('usa TTL de 60 s al escribir última lectura y no ejecuta una escritura al leerla', async () => {
    const raw = JSON.stringify(reading);
    client.eval.mockResolvedValueOnce(1).mockResolvedValueOnce(raw);

    await service.setLatestReading('esp32_1', reading);
    await expect(service.getLatestReading('esp32_1')).resolves.toEqual({
      ...reading,
      receivedAt: reading.receivedAt.toISOString(),
    });
    expect(client.eval).toHaveBeenCalledTimes(2);
    expect(client.eval).toHaveBeenNthCalledWith(
      1, expect.any(String), 1, 'device:last:esp32_1', 'esp32_1', reading.receivedAt.toISOString(), raw, 60,
    );
    expect(client.eval).toHaveBeenNthCalledWith(2, expect.any(String), 1, 'device:last:esp32_1');
    expect(client.set).not.toHaveBeenCalled();
  });

  it('ignora una última lectura corrupta o asociada a otro dispositivo', async () => {
    client.eval.mockResolvedValueOnce('{')
      .mockResolvedValueOnce(JSON.stringify({ ...reading, deviceId: 'otro' }))
      .mockResolvedValueOnce(JSON.stringify({ deviceId: reading.deviceId }));

    await expect(service.getLatestReading('esp32_1')).resolves.toBeNull();
    await expect(service.getLatestReading('esp32_1')).resolves.toBeNull();
    await expect(service.getLatestReading('esp32_1')).resolves.toBeNull();
  });

  it('mantiene la clave y la expiración del heartbeat independientes', async () => {
    client.exists.mockResolvedValueOnce(1);

    await service.setHeartbeat('esp32_1');
    await expect(service.isDeviceOnline('esp32_1')).resolves.toBe(true);
    await expect(service.isDeviceOnline('esp32_1')).resolves.toBe(false);

    expect(client.set).toHaveBeenCalledExactlyOnceWith('device:heartbeat:esp32_1', 'online', 'EX', 30);
    expect(client.exists).toHaveBeenCalledWith('device:heartbeat:esp32_1');
  });

  it('mantiene Redis opcional ante un puerto mal configurado', async () => {
    vi.mocked(Redis).mockClear();
    const config = new ConfigService();
    vi.spyOn(config, 'get').mockReturnValueOnce('localhost').mockReturnValueOnce('no-numérico');
    const disabled = new RedisService(config);
    disabled.onModuleInit();

    expect(Redis).not.toHaveBeenCalled();
    await expect(disabled.isDeviceOnline('esp32_1')).resolves.toBeNull();
  });
});
