import { useState, useEffect, useCallback } from 'react';
import { SmsParser } from './smsParser';
import type { TransactionData } from './types';
import { db } from './db';
import { toast } from 'sonner';
import './cordova.d.ts'; 

export const useSmsReader = () => {
  const [transactions, setTransactions] = useState<TransactionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [permissionStatus, setPermissionStatus] = useState<'granted' | 'denied' | 'unknown'>('unknown');

  // Load initial data from DB
  useEffect(() => {
    const loadData = async () => {
      try {
        const stored = await db.getAllTransactions();
        setTransactions(stored);
      } catch (e) {
        console.error("Failed to load transactions from DB", e);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const syncMessages = useCallback(async () => {
    if (!window.SMS) {
        console.warn("SMS Plugin not found, skipping sync");
        return;
    }

    try {
        const latestTs = await db.getLatestTimestamp();
        const minDate = latestTs || 0; 
        
        console.log("Syncing from:", new Date(minDate).toLocaleString());

        const filter = { 
            box: 'inbox' as const, 
            maxCount: 1000, 
        };

        window.SMS.listSMS(filter, async (data: any[]) => {
            const count = data?.length || 0;
            console.log(`Plugin returned ${count} messages`);
            toast.info(`Found ${count} messages in inbox`);
            
            if (!data || data.length === 0) {
                setPermissionStatus('granted');
                return;
            }

            // Debug: Save raw logs for Settings view
            const minifiedLogs = data.slice(0, 100).map(msg => ({
                a: msg.address,
                b: msg.body,
                d: msg.date
            }));
            localStorage.setItem('debug_all_sms', JSON.stringify(minifiedLogs));

            const sorted = data.sort((a, b) => b.date - a.date);
            const newTransactions: TransactionData[] = [];
            
            let parseSuccess = 0;
            let parseFail = 0;

            for (const msg of sorted) {
                if (msg.date <= minDate) break;

                const result = SmsParser.parse(msg.body, msg.address, new Date(msg.date));
                if (result.success && result.data) {
                    newTransactions.push(result.data);
                    parseSuccess++;
                } else {
                    parseFail++;
                }
            }

            toast.success(`Processed: ${parseSuccess} saved, ${parseFail} skipped`);
            console.log(`Sync results: ${parseSuccess} success, ${parseFail} failed/skipped`);

            if (newTransactions.length > 0) {
                await db.addTransactions(newTransactions);
                setTransactions(prev => {
                     const combined = [...newTransactions, ...prev];
                     return combined.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
                });
            }
            setPermissionStatus('granted');

        }, (err: any) => {
            console.error("SMS List Error", err);
            if (err === 'permission_denied' || (typeof err === 'string' && err.includes('permission'))) {
                setPermissionStatus('denied');
            }
        });

    } catch (e) {
        console.error("Sync failed", e);
    }
  }, []);

  const requestPermission = useCallback(() => {
    if (!window.cordova?.plugins?.permissions) return;
    
    const permissions = window.cordova.plugins.permissions;
    const list = [permissions.READ_SMS, permissions.RECEIVE_SMS];

    permissions.requestPermissions(list, (status: any) => {
      if(status.hasPermission) {
        setPermissionStatus('granted');
        setTimeout(syncMessages, 500); // Small delay to ensure OS registers permission
      } else {
        setPermissionStatus('denied');
      }
    }, () => setPermissionStatus('denied'));
  }, [syncMessages]);

  // Real-time watcher
  useEffect(() => {
    const handleSmsArrived = async (e: any) => {
      const sms = e.data;
      const result = SmsParser.parse(sms.body, sms.address, new Date(sms.date || Date.now()));
      if (result.success && result.data) {
        await db.addTransactions([result.data]);
        setTransactions(prev => [result.data!, ...prev]);
      }
    };

    const onDeviceReady = () => {
         if(window.cordova?.plugins?.permissions) {
             const p = window.cordova.plugins.permissions;
             p.checkPermission(p.READ_SMS, (status: any) => {
                 if (status.hasPermission) {
                     console.log("Permission confirmed on boot");
                     setPermissionStatus('granted');
                     syncMessages(); 
                     if (window.SMS) {
                        window.SMS.startWatch(() => {}, () => {});
                        document.addEventListener('onSMSArrive', handleSmsArrived);
                     }
                 } else {
                     console.log("Permission not granted, requesting...");
                     // Auto-request on first boot if unknown? 
                     // No, let the UI handle it via the button to avoid annoying the user.
                 }
             }, (err: any) => console.error("Permission check failed", err));
         }
    };

    document.addEventListener('deviceready', onDeviceReady);
    return () => {
        document.removeEventListener('deviceready', onDeviceReady);
        document.removeEventListener('onSMSArrive', handleSmsArrived);
    };
  }, [syncMessages]);

  const addManualTransaction = useCallback(async (tx: TransactionData) => {
      await db.addTransactions([tx]);
      setTransactions(prev => [tx, ...prev].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()));
  }, []);

  const updateTransaction = useCallback(async (tx: TransactionData) => {
      await db.updateTransaction(tx);
      setTransactions(prev => prev.map(t => t.transactionId === tx.transactionId ? tx : t));
  }, []);

  // Hard Delete
  const deleteTransaction = useCallback(async (id: string) => {
      await db.deleteTransaction(id);
      setTransactions(prev => prev.filter(t => t.transactionId !== id));
  }, []);

  // Soft Delete / Restore
  const toggleSoftDelete = useCallback(async (id: string, isDeleted: boolean) => {
      await db.setTransactionDeleted(id, isDeleted);
      setTransactions(prev => prev.map(t => 
          t.transactionId === id ? { ...t, isDeleted } : t
      ));
  }, []);

  // Rename
  const renameTransaction = useCallback(async (id: string, newName: string) => {
      await db.renameTransaction(id, newName);
      setTransactions(prev => prev.map(t => 
          t.transactionId === id ? { ...t, userLabel: newName } : t
      ));
  }, []);

  return { 
      transactions, 
      loading, 
      permissionStatus, 
      requestPermission, 
      refresh: syncMessages, 
      addTransaction: addManualTransaction, 
      updateTransaction, 
      deleteTransaction,
      toggleSoftDelete,
      renameTransaction
  };
};
