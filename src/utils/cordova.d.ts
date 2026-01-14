export interface SMSFilter {
  box: 'inbox' | 'sent' | 'draft' | 'outbox' | 'failed' | 'queued' | 'all';
  maxCount?: number;
  read?: 0 | 1;
  _id?: number;
  address?: string;
  body?: string;
  indexFrom?: number;
}

export interface SMSMessage {
  _id: number;
  address: string;
  body: string;
  date: number;
  date_sent: number;
  read: number;
  seen: number;
  status: number;
  type: number;
  service_center: string;
}

export interface SMSPlugin {
  listSMS: (
    filter: SMSFilter, 
    successCallback: (data: SMSMessage[]) => void, 
    errorCallback: (err: any) => void
  ) => void;
  startWatch: (
    successCallback: () => void, 
    errorCallback: () => void
  ) => void;
  stopWatch: (
    successCallback: () => void, 
    errorCallback: () => void
  ) => void;
}

export interface PermissionsPlugin {
    READ_SMS: string;
    RECEIVE_SMS: string;
    requestPermissions: (
        permissions: string[], 
        successCallback: (status: { hasPermission: boolean }) => void, 
        errorCallback: (err: any) => void
    ) => void;
    checkPermission: (
        permission: string,
        successCallback: (status: { hasPermission: boolean }) => void, 
        errorCallback: (err: any) => void
    ) => void;
}

declare global {
  interface Window {
    SMS: SMSPlugin;
    cordova: {
        plugins: {
            permissions: PermissionsPlugin;
        };
    };
  }
}
