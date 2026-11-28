import {createContext, useCallback, useContext, useEffect, useState} from 'react';
import type {ReactNode} from 'react';

import {fetchActiveWork, getSession, login, logout, submitWorkItem} from '@/lib/api';
import {getActiveWorkPeriod, getPendingWorkItems, getWorkItems, markAsSynced} from '@/lib/local-store';
import type {ActiveWorkPeriod, AuthSession, LocalWorkItem} from '@/lib/types';

type AppStateValue = {
    session: AuthSession | null;
    items: LocalWorkItem[];
    activePeriod: ActiveWorkPeriod | null;
    initialized: boolean;
    syncing: boolean;
    syncMessage: string;
    syncError: string;
    signIn: (username: string, password: string) => Promise<void>;
    signOut: () => Promise<void>;
    syncNow: () => Promise<void>;
    reloadItems: () => Promise<void>;
};

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({children}: {children: ReactNode}) {
    const [session, setSession] = useState<AuthSession | null>(null);
    const [items, setItems] = useState<LocalWorkItem[]>([]);
    const [activePeriod, setActivePeriod] = useState<ActiveWorkPeriod | null>(null);
    const [initialized, setInitialized] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [syncMessage, setSyncMessage] = useState('');
    const [syncError, setSyncError] = useState('');

    const loadLocalData = useCallback(async (username: string) => {
        const [savedItems, savedPeriod] = await Promise.all([
            getWorkItems(username),
            getActiveWorkPeriod(username),
        ]);
        setItems(savedItems);
        setActivePeriod(savedPeriod);
    }, []);

    const reloadItems = useCallback(async () => {
        if (session) setItems(await getWorkItems(session.username));
    }, [session]);

    useEffect(() => {
        let mounted = true;
        getSession().then(async (savedSession) => {
            if (!mounted) return;
            setSession(savedSession);
            if (savedSession) await loadLocalData(savedSession.username);
        }).catch((reason: unknown) => {
            if (mounted) setSyncError(errorText(reason));
        }).finally(() => {
            if (mounted) setInitialized(true);
        });
        return () => {
            mounted = false;
        };
    }, [loadLocalData]);

    async function signIn(username: string, password: string) {
        const savedSession = await login(username.trim(), password);
        setSession(savedSession);
        await loadLocalData(savedSession.username);
        setSyncMessage("Signed in. Sync when you have a reliable connection to load this month's work.");
        setSyncError('');
    }

    async function signOut() {
        if (!session) return;
        await logout(session);
        setSession(null);
        setItems([]);
        setActivePeriod(null);
        setSyncMessage('');
        setSyncError('');
    }

    async function syncNow() {
        if (!session || syncing) return;
        setSyncing(true);
        setSyncError('');
        setSyncMessage('Checking active-month work…');
        let uploaded = 0;
        let failed = 0;
        let lastUploadError = '';
        try {
            const {workItems: serverItems, activePeriod: serverPeriod} = await fetchActiveWork(session.username);
            setActivePeriod(serverPeriod);
            const activeIds = new Set(serverItems.map((item) => item.id));
            const pending = await getPendingWorkItems(session.username);
            for (const draft of pending) {
                if (!activeIds.has(draft.workItem.id)) continue;
                try {
                    const result = await submitWorkItem(
                        draft.workItem.id,
                        draft.readingText,
                        draft.remarkText,
                        draft.photoUris
                    );
                    await markAsSynced(session.username, {...draft, workItem: result});
                    uploaded += 1;
                } catch (reason) {
                    failed += 1;
                    lastUploadError = errorText(reason);
                }
            }
            const remaining = (await getPendingWorkItems(session.username)).length;
            setSyncMessage(
                `Sync complete: ${uploaded} uploaded. ${remaining} item${remaining === 1 ? '' : 's'} still queued.`
            );
            if (failed > 0) {
                setSyncError(`${failed} upload${failed === 1 ? '' : 's'} failed (${lastUploadError}). Your saved work is still on this device.`);
            }
            await loadLocalData(session.username);
        } catch (reason) {
            setSyncError(`Could not sync: ${errorText(reason)} Your saved work remains on this device.`);
            setSyncMessage('');
        } finally {
            setSyncing(false);
        }
    }

    const value: AppStateValue = {
        session,
        items,
        activePeriod,
        initialized,
        syncing,
        syncMessage,
        syncError,
        signIn,
        signOut,
        syncNow,
        reloadItems,
    };

    return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
    const value = useContext(AppStateContext);
    if (!value) throw new Error('useAppState must be used within AppStateProvider.');
    return value;
}

function errorText(reason: unknown) {
    return reason instanceof Error ? reason.message : 'Something went wrong.';
}
