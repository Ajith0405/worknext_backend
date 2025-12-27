export interface IAPIResponse<T> {
    status?: boolean;
    status_code?: number;
    message?: string;
    data?: T;
}
