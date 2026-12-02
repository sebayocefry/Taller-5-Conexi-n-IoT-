import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { RedisService } from '../redis/redis.service.js';
import { SensorReading } from '../sensor-data/schemas/sensor-reading-schema.js';
import {linearRegression,linearRegressionLine,rSquared} from 'simple-statistics';
import { z } from 'zod';

const averages = {
    totalLecturas: z.number().int().nonnegative(),
    temperaturaPromedio: z.number().nullable(),
    humedadPromedio: z.number().nullable(),
};

const summaryStats = z.object({
    ...averages,
    temperaturaMaxima: z.number().nullable(),
    temperaturaMinima: z.number().nullable(),
    humedadMaxima: z.number().nullable(),
    humedadMinima: z.number().nullable(),
});

const hourlyAverage = z.object({ ...averages, hora: z.iso.datetime().nullable() });
const regressionStats = z.object({
    pendiente: z.number().nullable(),
    intercepto: z.number().nullable(),
    r2: z.number().nullable(),
    tendencia: z.enum(['ESTABLE', 'SUBIENDO', 'BAJANDO']),
});

const trendStats = z.object({
    deviceId: z.string(),
    ventanaMinutos: z.number().int(),
    totalLecturas: averages.totalLecturas,
});

const projectionHorizons = [10, 20, 30] as const;
const minuteMs = 60_000;
const estimatedValues = z.object({
    temperatura: z.number().nullable(),
    humedad: z.number().min(0).max(100).nullable(),
});
const projectionPoint = estimatedValues.extend({
    minutos: z.literal(projectionHorizons),
    fecha: z.iso.datetime(),
});

const analyticsCache = {
    summary: { ttl: 30, schema: summaryStats.extend({ deviceId: z.string() }) },
    'promedios-hora': { ttl: 60, schema: z.array(hourlyAverage) },
    tendencias: {
        ttl: 10,
        schema: z.discriminatedUnion('estado', [
            trendStats.extend({
                estado: z.literal('OK'),
                temperatura: regressionStats,
                humedad: regressionStats,
                referenciaAt: z.iso.datetime(),
                origenAt: z.iso.datetime(),
                estimacionEnReferencia: estimatedValues,
                proyecciones: z.array(projectionPoint).length(projectionHorizons.length),
            }),
            trendStats.extend({
                estado: z.literal('DATOS_INSUFICIENTES'),
                temperatura: z.null(),
                humedad: z.null(),
                referenciaAt: z.iso.datetime().nullable(),
                origenAt: z.null(),
                estimacionEnReferencia: z.null(),
                proyecciones: z.tuple([]),
            }),
        ]),
    },
};

type SummaryStats = z.infer<typeof summaryStats>;
type HourlyAverage = Omit<z.infer<typeof hourlyAverage>, 'hora'> & { hora: Date | string | null };

function roundFinite(value: number, digits: number): number | null {
    return Number.isFinite(value) ? Number(value.toFixed(digits)) : null;
}

@Injectable()
export class AnalyticsService{
    private readonly logger = new Logger(AnalyticsService.name);

    constructor(
        @InjectModel(SensorReading.name) private readonly sensorModel: Model<SensorReading>,
        private readonly redisService: RedisService,
    ) {}

    private async withCache<T>(
        type: keyof typeof analyticsCache,
        queryKey: string,
        calculate: () => Promise<T>,
    ): Promise<T> {
        const key = `analytics:${type}:${queryKey}`;
        const { schema, ttl } = analyticsCache[type];
        const cached = await this.redisService.getJson<T>(key);
        if (cached !== null && schema.safeParse(cached).success) {
            this.logger.debug(`Cache hit: ${type}`);
            return cached;
        }

        this.logger.debug(`Cache miss: ${type}`);
        const result = await calculate();
        await this.redisService.setJson(key, result, ttl);
        return result;
    }

    getSummary(deviceId: string) {
        return this.withCache('summary', encodeURIComponent(deviceId), () =>
            this.calculateSummary(deviceId),
        );
    }

    private async calculateSummary(deviceId: string) {
        const result = await this.sensorModel.aggregate<SummaryStats>([
            {
                 $match : {deviceId}
            },
            {
                $group:{
                    _id: null,
                    totalLecturas: { $sum: 1 },
                    temperaturaPromedio: { $avg: '$temperatura' },
                    temperaturaMaxima: { $max: '$temperatura' },
                    temperaturaMinima: { $min: '$temperatura' },
                    humedadPromedio: { $avg: '$humedad' },
                    humedadMaxima: { $max: '$humedad' },
                    humedadMinima: { $min: '$humedad' }
                }
            },
            {
                $project: {
                    _id: 0,
                    totalLecturas: 1,
                    temperaturaPromedio: {$round:['$temperaturaPromedio',2]},
                    temperaturaMaxima: 1,
                    temperaturaMinima: 1,
                    humedadPromedio: {$round:['$humedadPromedio',2]},
                    humedadMaxima: 1,
                    humedadMinima: 1
                }
            }
        ]).exec();

        if (result.length === 0){
            throw new NotFoundException(`No hay lecturas para el dispositivo ${deviceId}`);
        }

        return {
            deviceId,
            ...result[0]
        };
    }


    async getHourly(deviceId: string, from?: Date, to?: Date) {
        const key = `${encodeURIComponent(deviceId)}:from:${from?.toISOString() ?? 'any'}:to:${to?.toISOString() ?? 'any'}`;
        const hourly = await this.withCache('promedios-hora', key, () =>
            this.calculateHourly(deviceId, from, to),
        );

        // Redis guarda las horas como texto. El servicio conserva las fechas de la agregación.
        return hourly.map((row) => ({
            ...row,
            hora: typeof row.hora === 'string' ? new Date(row.hora) : row.hora,
        }));
    }

    private calculateHourly(deviceId: string, from?: Date, to?: Date) {
        const dateFilter: { $gte?: Date; $lte?: Date } = {};

        if (from) dateFilter.$gte = from;
        if (to) dateFilter.$lte = to;

        const filter = {
            deviceId,
            ...(from || to ? { receivedAt: dateFilter } : {}),
        };

        return this.sensorModel.aggregate<HourlyAverage>([
            {
                $match: filter
            },
            {
                $group: {
                    _id: {
                        $dateTrunc: {
                            date: '$receivedAt',
                            unit: 'hour',
                            timezone: 'UTC'
                        }
                    },
                    totalLecturas: { $sum: 1 },
                    temperaturaPromedio: { $avg: '$temperatura' },
                    humedadPromedio: { $avg: '$humedad' }
                }
            },
            {
                $sort: { _id: 1 }
            },
            {
                $project: {
                    _id: 0,
                    hora: '$_id',
                    totalLecturas: 1,
                    temperaturaPromedio: {
                        $round: ['$temperaturaPromedio', 2]
                    },
                    humedadPromedio: {
                        $round: ['$humedadPromedio', 2]
                    }
                }
            }
        ]).exec();
    }

    private calcularRegresion(
        puntos: number[][],
        tolerancia: number,
        esValido: (valor: number) => boolean,
    ) {
        if (puntos.some(([, valor]) => !esValido(valor!))) {
            return {
                datos: { pendiente: null, intercepto: null, r2: null, tendencia: 'ESTABLE' },
                estimar: () => null,
            };
        }
        const regresion = linearRegression(puntos)

        const {m,b} = regresion;
        //contruimos la recta
        const recta = linearRegressionLine(regresion)
        const valoresConstantes = puntos.every(punto => punto[1] === puntos[0]?.[1])

        const r2 = valoresConstantes? null : rSquared(puntos,recta);

        let tendencia = 'ESTABLE'

        if(m>tolerancia){
            tendencia = 'SUBIENDO'
        }else if(m< -tolerancia){
            tendencia ='BAJANDO'
        }

        return{
            datos: {
                pendiente: roundFinite(m, 4),
                intercepto: roundFinite(b, 2),
                r2: r2 === null ? null : roundFinite(r2, 4),
                tendencia,
            },
            estimar: (minutosDesdeOrigen: number) => {
                const valor = recta(minutosDesdeOrigen);
                return esValido(valor) ? roundFinite(valor, 2) : null;
            },
        };
    };


    getTrends(deviceId: string, minutos = 10, hasta?: Date) {
        const key = `${encodeURIComponent(deviceId)}:minutos:${minutos}:hasta:${hasta?.toISOString() ?? 'now'}`;
        return this.withCache('tendencias', key, () =>
            this.calculateTrends(deviceId, minutos, hasta ?? new Date()),
        );
    }

    private async calculateTrends(deviceId: string, minutos: number, hasta: Date) {
        const desde = new Date(
            hasta.getTime() - minutos * minuteMs
        );
        if (Number.isNaN(desde.getTime())) {
            throw new BadRequestException('Fecha inválida');
        }

        // Recuperar unicamente los datos necesarios
        const lecturas = await this.sensorModel
            .find({
                deviceId,
                receivedAt: {
                    $gte: desde,
                    $lte: hasta
                }
            })
            .select({
                _id: 0,
                temperatura: 1,
                humedad: 1,
                receivedAt: 1
            })
            .sort({ receivedAt: 1 })
            .lean()
            .exec();

        // Comprobar que existen distintas fechas
        const tiempos = new Set(
            lecturas.map(l => l.receivedAt.getTime())
        );

        const referencia = lecturas.at(-1)?.receivedAt;
        if (!referencia || lecturas.length < 3 || tiempos.size < 2) {
            return {
                deviceId,
                estado: 'DATOS_INSUFICIENTES',
                ventanaMinutos: minutos,
                totalLecturas: lecturas.length,
                temperatura: null,
                humedad: null,
                referenciaAt: referencia?.toISOString() ?? null,
                origenAt: null,
                estimacionEnReferencia: null,
                proyecciones: [],
            };
        }

        const origen = lecturas[0]!.receivedAt;
        const tiempoInicial = origen.getTime();
        const tiempoReferencia = referencia.getTime();
        const minutosEnReferencia = (tiempoReferencia - tiempoInicial) / minuteMs;

        // Preparar los puntos [x, y] para la regresión
        const temperaturas = lecturas.map(lectura => [
            (lectura.receivedAt.getTime() - tiempoInicial) / minuteMs,
            lectura.temperatura
        ]);

        const humedades = lecturas.map(lectura => [
            (lectura.receivedAt.getTime() - tiempoInicial) / minuteMs,
            lectura.humedad
        ]);

        const temperatura = this.calcularRegresion(temperaturas, 0.05, Number.isFinite);
        const humedad = this.calcularRegresion(humedades, 0.2, (valor) =>
            Number.isFinite(valor) && valor >= 0 && valor <= 100,
        );
        function estimar(minutosAdicionales: number) {
            const x = minutosEnReferencia + minutosAdicionales;
            return { temperatura: temperatura.estimar(x), humedad: humedad.estimar(x) };
        }

        const proyecciones = projectionHorizons.map((horizonte) => {
            const fecha = new Date(tiempoReferencia + horizonte * minuteMs);
            if (!Number.isFinite(fecha.getTime())) throw new BadRequestException('Fecha inválida');
            return { minutos: horizonte, fecha: fecha.toISOString(), ...estimar(horizonte) };
        });

        return {
            deviceId,
            estado: 'OK',
            ventanaMinutos: minutos,
            totalLecturas: lecturas.length,
            temperatura: temperatura.datos,
            humedad: humedad.datos,
            referenciaAt: referencia.toISOString(),
            origenAt: origen.toISOString(),
            estimacionEnReferencia: estimar(0),
            proyecciones,
        };
    }


}
