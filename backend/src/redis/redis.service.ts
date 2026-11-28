import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import { z } from 'zod';
import { createSensorDataSchema } from '../sensor-data/dto/create--sensor-data.dto.js';
import type { SensorReading } from '../sensor-data/schemas/sensor-reading-schema.js';

const latestReadingTtl = 60;
const cachedReadingSchema = createSensorDataSchema.loose().extend({
  receivedAt: z.iso.datetime(),
});

const getExpiringReading = `
  if redis.call('PTTL', KEYS[1]) < 0 then return false end
  return redis.call('GET', KEYS[1])
`;

// La comparación y la escritura deben ejecutarse juntas. Las fechas JSON están en UTC.
const setLatestReading = `
  if redis.call('PTTL', KEYS[1]) >= 0 then
    local raw = redis.pcall('GET', KEYS[1])
    if type(raw) == 'string' then
      local ok, current = pcall(cjson.decode, raw)
      if ok and type(current) == 'table' and current.deviceId == ARGV[1]
        and type(current.receivedAt) == 'string' and current.receivedAt > ARGV[2]
        and type(current.temperatura) == 'number' and type(current.humedad) == 'number'
        and type(current.nivelAgua) == 'number' then
        return 0
      end
    end
  end
  redis.call('SET', KEYS[1], ARGV[3], 'EX', ARGV[4])
  return 1
`;

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client?: Redis;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = Number(this.configService.get<string>('REDIS_PORT', '6379'));
    const password = this.configService.get<string>('REDIS_PASSWORD') || undefined;
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      this.logger.warn('REDIS_PORT inválido. Redis no se habilitó.');
      return;
    }
    this.client = new Redis({
      host,
      port,
      password,
      connectTimeout: 1000,
      commandTimeout: 500,
      socketTimeout: 1000,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 0,
      autoResendUnfulfilledCommands: false,
      retryStrategy: (times) => Math.min(times * 100, 3000),
    });
    this.client.on('ready', () => {
      this.logger.log('Conexión con Redis lista.');
    });
    this.client.on('error', () => {
      this.logger.debug('Error en la conexión con Redis.');
    });
  }

  onModuleDestroy() {
    this.client?.disconnect();
  }

  private get readyClient(): Redis | undefined {
    return this.client?.status === 'ready' ? this.client : undefined;
  }

  async getJson<T>(key: string): Promise<T | null> {
    const client = this.readyClient;
    if (!client) return null;

    try {
      const raw = await client.get(key);
      return raw === null ? null : (JSON.parse(raw) as T);
    } catch {
      this.logger.debug('No se pudo leer o interpretar el JSON de Redis.');
      return null;
    }
  }

  async setJson(key: string, data: unknown, ttlSeconds: number): Promise<void> {
    const client = this.readyClient;
    if (!client) return;

    try {
      const raw = JSON.stringify(data);
      if (raw === undefined) {
        this.logger.debug('El valor no tiene una representación JSON.');
        return;
      }

      await client.set(key, raw, 'EX', ttlSeconds);
    } catch {
      this.logger.debug('No se pudo serializar o guardar el JSON en Redis.');
    }
  }

  // --- MÉTODOS DE NEGOCIO IOT ---
  /**
   * Almacena la última medición del ESP32 en formato JSON.
   * Clave: device:last:<deviceId>
   */
  async setLatestReading(deviceId: string, data: SensorReading): Promise<void> {
    const client = this.readyClient;
    if (!client) return;

    try {
      await client.eval(
        setLatestReading, 1, `device:last:${deviceId}`, deviceId,
        data.receivedAt.toISOString(), JSON.stringify(data), latestReadingTtl,
      );
    } catch {
      this.logger.debug('No se pudo guardar la última lectura en Redis.');
    }
  }
  /**
   * Las claves antiguas sin expiración se recuperan desde MongoDB al consultarlas.
   */
  async getLatestReading(deviceId: string) {
    const client = this.readyClient;
    if (!client) return null;

    try {
      const raw = await client.eval(getExpiringReading, 1, `device:last:${deviceId}`);
      if (typeof raw !== 'string') return null;

      const cached = cachedReadingSchema.safeParse(JSON.parse(raw));
      return cached.success && cached.data.deviceId === deviceId ? cached.data : null;
    } catch {
      this.logger.debug('No se pudo leer o interpretar la última lectura en Redis.');
      return null;
    }
  }
  /**
   * Registra el Heartbeat (latido) con un TTL de expiración automática.
   * Clave: device:heartbeat:<deviceId>
   * TTL sugerido: 30 segundos (3 intervalos de 10s del ESP32).
   */
  async setHeartbeat(deviceId: string, ttlSeconds = 30): Promise<void> {
    const client = this.readyClient;
    if (!client) return;

    try {
      const key = `device:heartbeat:${deviceId}`;
      await client.set(key, 'online', 'EX', ttlSeconds);
    } catch {
      this.logger.debug('No se pudo registrar el heartbeat en Redis.');
    }
  }
  /**
   * Detecta si el dispositivo está vivo o inactivo.
   * Distingue un heartbeat ausente de un estado que no se pudo consultar.
   */
  async isDeviceOnline(deviceId: string): Promise<boolean | null> {
    const client = this.readyClient;
    if (!client) return null;

    try {
      const key = `device:heartbeat:${deviceId}`;
      const exists = await client.exists(key);
      return exists === 1;
    } catch {
      this.logger.debug('No se pudo consultar el estado del dispositivo en Redis.');
      return null;
    }
  }
}
