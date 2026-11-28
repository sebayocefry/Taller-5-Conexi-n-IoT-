import {z} from 'zod';

export const getLatestSensorDataSchema = z.strictObject({
    deviceId: z.string().trim().min(1)
})

export type GetLatestSensorDataDto = z.infer<typeof getLatestSensorDataSchema>;
