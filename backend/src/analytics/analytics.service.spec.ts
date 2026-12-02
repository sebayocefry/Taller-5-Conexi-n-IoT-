import { NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RedisService } from '../redis/redis.service.js';
import type { SensorReading } from '../sensor-data/schemas/sensor-reading-schema.js';
import { AnalyticsController } from './analytics.controller.js';
import { AnalyticsService } from './analytics.service.js';

const now = '2026-11-27T12:05:00.000Z';
const hourly = [{
    hora: new Date('2026-11-27T12:00:00.000Z'),
    totalLecturas: 3,
    temperaturaPromedio: 22,
    humedadPromedio: 60,
}];
const summary = {
    totalLecturas: 3,
    temperaturaPromedio: 22,
    temperaturaMaxima: 24,
    temperaturaMinima: 20,
    humedadPromedio: 60,
    humedadMaxima: 60,
    humedadMinima: 60,
};
const readings = [
    { receivedAt: new Date('2026-11-27T12:00:00Z'), temperatura: 20, humedad: 60 },
    { receivedAt: new Date('2026-11-27T12:01:00Z'), temperatura: 22, humedad: 60 },
    { receivedAt: new Date('2026-11-27T12:02:00Z'), temperatura: 24, humedad: 60 },
];

describe('AnalyticsService', () => {
    const aggregate = vi.fn();
    const find = vi.fn();
    const trendQuery = {
        select: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        lean: vi.fn().mockReturnThis(),
        exec: vi.fn(),
    };
    const entries = new Map<string, { json: string; expiresAt: number }>();
    const getJson = vi.fn(async (key: string): Promise<unknown> => {
        const entry = entries.get(key);
        return entry && entry.expiresAt > Date.now() ? JSON.parse(entry.json) : null;
    });
    const setJson = vi.fn(async (key: string, value: unknown, ttl: number) => {
        entries.set(key, { json: JSON.stringify(value), expiresAt: Date.now() + ttl * 1000 });
    });
    let service: AnalyticsService;

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(now));
        vi.clearAllMocks();
        entries.clear();
        aggregate.mockReturnValue({ exec: vi.fn().mockResolvedValue([summary]) });
        find.mockReturnValue(trendQuery);
        trendQuery.exec.mockResolvedValue(readings);
        service = new AnalyticsService(
            { aggregate, find } as unknown as Model<SensorReading>,
            { getJson, setJson } as unknown as RedisService,
        );
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it.each([
        { type: 'summary', ttl: 30, key: 'analytics:summary:esp32_1' },
        { type: 'promedios-hora', ttl: 60, key: 'analytics:promedios-hora:esp32_1:from:any:to:any' },
        { type: 'tendencias', ttl: 10, key: 'analytics:tendencias:esp32_1:minutos:10:hasta:now' },
    ] as const)('reutiliza $type por $ttl s sin renovar el TTL al consultar', async ({ type, ttl, key }) => {
        if (type === 'promedios-hora') {
            aggregate.mockReturnValue({ exec: vi.fn().mockResolvedValue(hourly) });
        }
        const queries = {
            summary: () => service.getSummary('esp32_1'),
            'promedios-hora': () => service.getHourly('esp32_1'),
            tendencias: () => service.getTrends('esp32_1'),
        };
        const query = queries[type];
        const mongo = type === 'tendencias' ? find : aggregate;

        const first = await query();
        expect(setJson).toHaveBeenCalledWith(key, first, ttl);

        vi.setSystemTime(Date.now() + ttl * 1000 - 1);
        expect(await query()).toEqual(first);
        expect(mongo).toHaveBeenCalledTimes(1);
        expect(setJson).toHaveBeenCalledTimes(1);

        vi.setSystemTime(Date.now() + 1);
        expect(await query()).toEqual(first);
        expect(mongo).toHaveBeenCalledTimes(2);
        expect(setJson).toHaveBeenCalledTimes(2);
    });

    it('distingue los dispositivos en el resumen y codifica el identificador', async () => {
        expect(await service.getSummary('esp:32')).toEqual({ deviceId: 'esp:32', ...summary });
        expect(await service.getSummary('esp%3A32')).toEqual({ deviceId: 'esp%3A32', ...summary });
        expect([...entries.keys()]).toEqual(['analytics:summary:esp%3A32', 'analytics:summary:esp%253A32']);
        expect(aggregate).toHaveBeenCalledTimes(2);
    });

    it('distingue los límites horarios y conserva el arreglo vacío en caché', async () => {
        const from = new Date('2026-11-27T12:00:00Z');
        const to = new Date(now);
        aggregate.mockReturnValue({ exec: vi.fn().mockResolvedValue([]) });

        expect(await service.getHourly('esp32_1', from, to)).toEqual([]);
        expect(await service.getHourly('esp32_1', new Date('2026-11-27T09:00:00-03:00'), to)).toEqual([]);
        await service.getHourly('esp32_1', from);
        await service.getHourly('esp32_1', undefined, to);
        await service.getHourly('esp32_2', from, to);

        expect([...entries.keys()]).toEqual([
            `analytics:promedios-hora:esp32_1:from:${from.toISOString()}:to:${now}`,
            `analytics:promedios-hora:esp32_1:from:${from.toISOString()}:to:any`,
            `analytics:promedios-hora:esp32_1:from:any:to:${now}`,
            `analytics:promedios-hora:esp32_2:from:${from.toISOString()}:to:${now}`,
        ]);
        expect(aggregate).toHaveBeenCalledTimes(4);
        expect(aggregate.mock.calls[0]?.[0][0]).toEqual({
            $match: { deviceId: 'esp32_1', receivedAt: { $gte: from, $lte: to } },
        });
    });

    it('distingue la ventana, la fecha explícita y el dispositivo en tendencias', async () => {
        const controller = new AnalyticsController(service);
        const result = await controller.getTrends('esp32_1');
        vi.setSystemTime(Date.now() + 1000);
        expect(await controller.getTrends('esp32_1')).toEqual(result);
        await controller.getTrends('esp32_1', '5');
        await controller.getTrends('esp32_1', '10', now);
        await controller.getTrends('esp32_1', '10', '2026-11-27T12:06:00Z');
        await controller.getTrends('esp32_2');

        expect(result).toEqual({
            deviceId: 'esp32_1',
            estado: 'OK',
            ventanaMinutos: 10,
            totalLecturas: 3,
            temperatura: { pendiente: 2, intercepto: 20, r2: 1, tendencia: 'SUBIENDO' },
            humedad: { pendiente: 0, intercepto: 60, r2: null, tendencia: 'ESTABLE' },
            referenciaAt: '2026-11-27T12:02:00.000Z',
            origenAt: '2026-11-27T12:00:00.000Z',
            estimacionEnReferencia: { temperatura: 24, humedad: 60 },
            proyecciones: [
                { minutos: 10, fecha: '2026-11-27T12:12:00.000Z', temperatura: 44, humedad: 60 },
                { minutos: 20, fecha: '2026-11-27T12:22:00.000Z', temperatura: 64, humedad: 60 },
                { minutos: 30, fecha: '2026-11-27T12:32:00.000Z', temperatura: 84, humedad: 60 },
            ],
        });
        expect([...entries.keys()]).toEqual([
            'analytics:tendencias:esp32_1:minutos:10:hasta:now',
            'analytics:tendencias:esp32_1:minutos:5:hasta:now',
            `analytics:tendencias:esp32_1:minutos:10:hasta:${now}`,
            'analytics:tendencias:esp32_1:minutos:10:hasta:2026-11-27T12:06:00.000Z',
            'analytics:tendencias:esp32_2:minutos:10:hasta:now',
        ]);
        expect(find).toHaveBeenCalledTimes(5);
        expect(find).toHaveBeenNthCalledWith(1, {
            deviceId: 'esp32_1',
            receivedAt: { $gte: new Date('2026-11-27T11:55:00Z'), $lte: new Date(now) },
        });
    });

    it('conserva la respuesta de tendencias cuando faltan mediciones', async () => {
        trendQuery.exec.mockResolvedValueOnce(readings.slice(0, 2));
        expect(await service.getTrends('esp32_1')).toEqual({
            deviceId: 'esp32_1', estado: 'DATOS_INSUFICIENTES', ventanaMinutos: 10,
            totalLecturas: 2, temperatura: null, humedad: null,
            referenciaAt: '2026-11-27T12:01:00.000Z',
            origenAt: null, estimacionEnReferencia: null, proyecciones: [],
        });
        expect(setJson).toHaveBeenCalledTimes(1);
    });

    it('devuelve datos insuficientes si todas las lecturas tienen la misma fecha', async () => {
        trendQuery.exec.mockResolvedValueOnce(readings.map((reading) => ({
            ...reading,
            receivedAt: new Date(now),
        })));
        await expect(service.getTrends('esp32_1')).resolves.toMatchObject({
            estado: 'DATOS_INSUFICIENTES', totalLecturas: 3, temperatura: null, humedad: null,
        });
    });

    it('devuelve R² nulo con valores constantes y mantiene la pendiente por minuto', async () => {
        const irregularReadings = [0, 30, 150].map((seconds) => ({
            receivedAt: new Date(Date.parse(now) - (180 - seconds) * 1000),
            temperatura: 20 + seconds / 60,
            humedad: 55,
        }));
        trendQuery.exec.mockResolvedValueOnce(irregularReadings);
        await expect(service.getTrends('esp32_1')).resolves.toMatchObject({
            estado: 'OK',
            temperatura: { pendiente: 1, intercepto: 20, r2: 1, tendencia: 'SUBIENDO' },
            humedad: { pendiente: 0, intercepto: 55, r2: null, tendencia: 'ESTABLE' },
            referenciaAt: '2026-11-27T12:04:30.000Z',
            origenAt: '2026-11-27T12:02:00.000Z',
            proyecciones: [
                { minutos: 10, fecha: '2026-11-27T12:14:30.000Z', temperatura: 32.5, humedad: 55 },
                { minutos: 20, fecha: '2026-11-27T12:24:30.000Z', temperatura: 42.5, humedad: 55 },
                { minutos: 30, fecha: '2026-11-27T12:34:30.000Z', temperatura: 52.5, humedad: 55 },
            ],
        });
    });

    it.each([
        { start: 30, step: -1, humidity: [18, 8, null] },
        { start: 70, step: 1, humidity: [82, 92, null] },
    ])('omite solo la humedad fuera de rango con pendiente $step', async ({ start, step, humidity }) => {
        trendQuery.exec.mockResolvedValueOnce(readings.map((reading, index) => ({
            ...reading, temperatura: 25 - index, humedad: start + step * index,
        })));
        const result = await service.getTrends('esp32_1');
        expect(result.temperatura).toMatchObject({ pendiente: -1, tendencia: 'BAJANDO' });
        expect(result.proyecciones.map((point) => point.temperatura)).toEqual([13, 3, -7]);
        expect(result.proyecciones.map((point) => point.humedad)).toEqual(humidity);
    });

    it('estima con los coeficientes originales y separa el ajuste de la última medición', async () => {
        trendQuery.exec.mockResolvedValueOnce(readings.map((reading, index) => ({
            ...reading,
            temperatura: [20, 20, 20.33333][index],
            receivedAt: new Date(Date.parse('2026-11-27T12:00:00Z') + index * 30_000),
        })));
        const result = await service.getTrends('esp32_1', 10, new Date(now));
        expect(result.estimacionEnReferencia).toEqual({ temperatura: 20.28, humedad: 60 });
        expect(result.proyecciones[0]).toMatchObject({ fecha: '2026-11-27T12:11:00.000Z', temperatura: 23.61 });
        expect(result.proyecciones[2]).toMatchObject({ fecha: '2026-11-27T12:31:00.000Z', temperatura: 30.28 });
    });

    it('rechaza una variable no finita sin afectar la proyección de la otra', async () => {
        trendQuery.exec.mockResolvedValueOnce(readings.map((reading, index) => ({
            ...reading, humedad: index === 0 ? NaN : reading.humedad,
        })));
        expect((await service.getTrends('esp32_1')).proyecciones).toEqual([
            { minutos: 10, fecha: '2026-11-27T12:12:00.000Z', temperatura: 44, humedad: null },
            { minutos: 20, fecha: '2026-11-27T12:22:00.000Z', temperatura: 64, humedad: null },
            { minutos: 30, fecha: '2026-11-27T12:32:00.000Z', temperatura: 84, humedad: null },
        ]);
    });

    it('conserva los mismos valores JSON si la regresión desborda la precisión numérica', async () => {
        trendQuery.exec.mockResolvedValueOnce(readings.map((reading) => ({
            ...reading,
            temperatura: Number.MAX_VALUE,
        })));

        const first = await service.getTrends('esp32_1');
        expect(first.temperatura).toEqual({ pendiente: null, intercepto: null, r2: null, tendencia: 'ESTABLE' });
        expect(first.proyecciones.map(({ temperatura, humedad }) => [temperatura, humedad]))
            .toEqual([[null, 60], [null, 60], [null, 60]]);
        expect(await service.getTrends('esp32_1')).toEqual(first);
        expect(find).toHaveBeenCalledTimes(1);
    });

    it('recalcula cuando el JSON de Redis tiene una estructura incompatible', async () => {
        getJson.mockResolvedValueOnce({ totalLecturas: 3 }).mockResolvedValueOnce({ hora: now });
        aggregate.mockReturnValueOnce({ exec: vi.fn().mockResolvedValue([summary]) });
        aggregate.mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(hourly) });

        await expect(service.getSummary('esp32_1')).resolves.toEqual({ deviceId: 'esp32_1', ...summary });
        await expect(service.getHourly('esp32_1')).resolves.toEqual(hourly);
        expect(setJson).toHaveBeenCalledTimes(2);
    });

    it('recalcula las entradas de tendencias guardadas antes de ampliar el contrato', async () => {
        getJson.mockResolvedValueOnce({
            deviceId: 'esp32_1', estado: 'OK', ventanaMinutos: 10, totalLecturas: 3,
            temperatura: { pendiente: 2, intercepto: 20, r2: 1, tendencia: 'SUBIENDO' },
            humedad: { pendiente: 0, intercepto: 60, r2: null, tendencia: 'ESTABLE' },
        });
        expect((await service.getTrends('esp32_1')).proyecciones).toHaveLength(3);
        expect(find).toHaveBeenCalledOnce();
    });

    it('rechaza una ventana que queda fuera del rango representable de fechas', async () => {
        await expect(service.getTrends('esp32_1', 10, new Date(-8640000000000000)))
            .rejects.toMatchObject({ status: 400 });
        expect(find).not.toHaveBeenCalled();
        expect(setJson).not.toHaveBeenCalled();
    });

    it('devuelve las tres analíticas cuando Redis opera sin caché', async () => {
        getJson.mockResolvedValueOnce(null).mockResolvedValueOnce(null).mockResolvedValueOnce(null);
        setJson.mockResolvedValueOnce(undefined).mockResolvedValueOnce(undefined).mockResolvedValueOnce(undefined);
        aggregate.mockReturnValueOnce({ exec: vi.fn().mockResolvedValue([summary]) });
        aggregate.mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(hourly) });

        await expect(service.getSummary('esp32_1')).resolves.toEqual({ deviceId: 'esp32_1', ...summary });
        await expect(service.getHourly('esp32_1')).resolves.toEqual(hourly);
        await expect(service.getTrends('esp32_1')).resolves.toMatchObject({ estado: 'OK', totalLecturas: 3 });
        expect(entries.size).toBe(0);
    });

    it('propaga los errores de MongoDB y del resumen vacío sin escribir caché', async () => {
        const error = new Error('MongoDB no disponible');
        aggregate.mockReturnValueOnce({ exec: vi.fn().mockResolvedValue([]) });
        aggregate.mockReturnValueOnce({ exec: vi.fn().mockRejectedValue(error) });
        trendQuery.exec.mockRejectedValueOnce(error);

        await expect(service.getSummary('esp32_1')).rejects.toBeInstanceOf(NotFoundException);
        await expect(service.getHourly('esp32_1')).rejects.toBe(error);
        await expect(service.getTrends('esp32_1')).rejects.toBe(error);
        expect(setJson).not.toHaveBeenCalled();
    });
});
