export interface IMqttPayload<T = any> {
    event: string;
    entity: 'user' | 'board' | 'task';
    entityId: number;
    actionBy: number;
    timestamp: string; // ISO-8601
    data?: T;
}
