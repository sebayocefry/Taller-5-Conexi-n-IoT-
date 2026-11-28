
import {Controller,Get,Query,BadRequestException,} from '@nestjs/common';

import { AnalyticsService } from './analytics.service.js';


@Controller('analytics')
export class AnalyticsController {
    constructor(
        private readonly analyticsService: AnalyticsService,
    ) {}

    @Get('summary')
    async getSummary(@Query('deviceId') deviceId?: string) {
        return this.analyticsService.getSummary(this.requireDeviceId(deviceId));
    }


    @Get('promedios-hora')
    getHourly(
        @Query('deviceId') deviceId?: string,
        @Query('from') from?: string,
        @Query('to') to?: string,
    ) {

        const id = this.requireDeviceId(deviceId);
        const fromDate = this.parseDate(from, 'Fecha invalida');
        const toDate = this.parseDate(to, 'Fecha invalida');

        // Validar intervalo
        if (fromDate && toDate && fromDate > toDate) {
            throw new BadRequestException(
                'La fecha inicial no puede ser posterior a la final'
            );
        }

        return this.analyticsService.getHourly(
            id,
            fromDate,
            toDate
        );
    }

    @Get('tendencias')
    getTrends(@Query('deviceId') deviceId?:string, @Query('minutos') minutos = '10', @Query('hasta') hasta?: string){
        const id = this.requireDeviceId(deviceId);
        const ventana = typeof minutos === 'string' ? Number(minutos) : NaN;
        if(!Number.isInteger(ventana) || ventana < 1 || ventana > 1440){
            throw new BadRequestException(
                'Los minutos deben estar entre 1 y 1440'
            );
        }

        return this.analyticsService.getTrends(
            id,
            ventana,
            this.parseDate(hasta, 'Fecha inválida'),
        );
    }

    private requireDeviceId(deviceId: unknown): string {
        if (typeof deviceId !== 'string' || !deviceId.trim()) {
            throw new BadRequestException('El deviceId es obligatorio');
        }
        return deviceId.trim();
    }

    private parseDate(value: unknown, message: string): Date | undefined {
        if (value === undefined || value === '') return undefined;
        if (typeof value !== 'string') throw new BadRequestException(message);

        const date = new Date(value);
        if (Number.isNaN(date.getTime())) throw new BadRequestException(message);
        return date;
    }
}
