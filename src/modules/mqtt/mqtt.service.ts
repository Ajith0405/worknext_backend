import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as mqtt from 'mqtt';
import { IMqttPayload } from '../../common/interfaces/mqtt-payload.interface';

@Injectable()
export class MqttService implements OnModuleInit, OnModuleDestroy {
    private client: mqtt.MqttClient;
    private readonly logger = new Logger(MqttService.name);

    constructor(private configService: ConfigService) { }

    onModuleInit() {
        const brokerUrl = this.configService.get<string>('MQTT_BROKER_URL');
        if (!brokerUrl) {
            this.logger.warn('MQTT_BROKER_URL not set. MQTT disabled.');
            return;
        }

        this.client = mqtt.connect(brokerUrl);

        this.client.on('connect', () => {
            this.logger.log(`Connected to MQTT broker at ${brokerUrl}`);
        });

        this.client.on('error', (err) => {
            this.logger.error(`MQTT connection error: ${err.message}`);
        });
    }

    onModuleDestroy() {
        if (this.client) {
            this.client.end();
        }
    }

    /**
     * Publishes a message to a strict WorkNezt topic.
     * Topics: worknezt/user/{userId}, worknezt/board/{boardId}, worknezt/task/{taskId}
     */
    publish(entity: 'user' | 'board' | 'task', entityId: number, payload: IMqttPayload) {
        if (!this.client || !this.client.connected) {
            this.logger.warn('MQTT client not connected. Skipping publish.');
            return;
        }

        const topic = `worknezt/${entity}/${entityId}`;
        const message = JSON.stringify(payload);

        this.client.publish(topic, message, { qos: 1, retain: false }, (err) => {
            if (err) {
                this.logger.error(`Failed to publish to ${topic}: ${err.message}`);
            } else {
                // this.logger.debug(`Published to ${topic}`);
            }
        });
    }
}
