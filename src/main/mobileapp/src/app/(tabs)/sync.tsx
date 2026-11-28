import {useState} from 'react';
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import {useAppState} from '@/lib/app-state';

const COLORS = {
    background: '#F3F6F4',
    surface: '#FFFFFF',
    text: '#18231E',
    muted: '#64736B',
    accent: '#176B52',
    accentLight: '#E1F2EA',
    border: '#DCE5DF',
    danger: '#A52B2B',
    warning: '#9A5A10',
};

export default function SyncScreen() {
    const {
        session,
        items,
        activePeriod,
        syncing,
        syncMessage,
        syncError,
        syncNow,
        signOut,
    } = useAppState();
    const [signingOut, setSigningOut] = useState(false);
    const [signOutError, setSignOutError] = useState('');

    if (!session) return null;

    const pendingItems = items.filter((item) => item.syncStatus === 'pending');
    const activePending = activePeriod
        ? pendingItems.filter((item) =>
            item.workItem.workYear === activePeriod.year && item.workItem.workMonth === activePeriod.month)
        : [];
    const otherPeriodPendingCount = activePeriod ? pendingItems.length - activePending.length : 0;

    async function handleSignOut() {
        setSigningOut(true);
        setSignOutError('');
        try {
            await signOut();
        } catch (reason) {
            setSignOutError(errorText(reason));
        } finally {
            setSigningOut(false);
        }
    }

    return (
        <SafeAreaView style={styles.safeArea}>
            <ScrollView contentContainerStyle={styles.content}>
                <View style={styles.header}>
                    <View style={styles.headerCopy}>
                        <Text style={styles.eyebrow}>FIELD WORKER</Text>
                        <Text style={styles.title}>Sync your work</Text>
                        <Text style={styles.muted}>Signed in as {session.username}</Text>
                    </View>
                    <Pressable
                        onPress={handleSignOut}
                        disabled={signingOut || syncing}
                        style={styles.signOutButton}>
                        <Text style={styles.signOutText}>Sign out</Text>
                    </Pressable>
                </View>

                <View style={styles.periodCard}>
                    <Text style={styles.cardEyebrow}>BACKEND ACTIVE PERIOD</Text>
                    <Text style={styles.periodTitle}>
                        {activePeriod ? formatPeriod(activePeriod.year, activePeriod.month) : 'Not loaded'}
                    </Text>
                    <Text style={styles.muted}>
                        {activePeriod
                            ? 'Only work from this period can be uploaded.'
                            : 'Sync to retrieve the active work period and load its meters.'}
                    </Text>
                </View>

                <View style={styles.queueCard}>
                    <View style={styles.queueHeading}>
                        <View style={styles.flex}>
                            <Text style={styles.cardTitle}>Waiting to upload</Text>
                            <Text style={styles.muted}>
                                {!activePeriod
                                    ? 'Sync to check saved drafts against the backend active period.'
                                    : activePending.length === 0
                                        ? 'Your saved work stays on this device until you sync.'
                                        : `${activePending.length} saved item${activePending.length === 1 ? '' : 's'} for the active period.`}
                            </Text>
                        </View>
                        <View style={styles.queueBadge}>
                            <Text style={styles.queueCount}>{activePending.length}</Text>
                        </View>
                    </View>
                    {otherPeriodPendingCount > 0 && (
                        <View style={styles.warningBox}>
                            <Text style={styles.warningText}>
                                {otherPeriodPendingCount} draft{otherPeriodPendingCount === 1 ? '' : 's'} outside the
                                active period remain on this device and will not be uploaded.
                            </Text>
                        </View>
                    )}
                    <Pressable
                        accessibilityRole="button"
                        onPress={syncNow}
                        disabled={syncing}
                        style={({pressed}) => [
                            styles.syncButton,
                            syncing && styles.disabledButton,
                            pressed && !syncing && styles.pressed,
                        ]}>
                        {syncing
                            ? <ActivityIndicator color="#FFFFFF"/>
                            : <Text style={styles.syncButtonText}>Sync now</Text>}
                    </Pressable>
                </View>

                {syncMessage ? (
                    <View style={styles.resultCard}>
                        <Text style={styles.resultText}>{syncMessage}</Text>
                    </View>
                ) : null}
                {syncError ? <Text style={styles.error}>{syncError}</Text> : null}
                {signOutError ? <Text style={styles.error}>{`Could not sign out: ${signOutError}`}</Text> : null}
            </ScrollView>
        </SafeAreaView>
    );
}

function formatPeriod(year: number, month: number) {
    return `${new Intl.DateTimeFormat(undefined, {month: 'long', timeZone: 'UTC'})
        .format(new Date(Date.UTC(year, month - 1, 1)))} ${year}`;
}

function errorText(reason: unknown) {
    return reason instanceof Error ? reason.message : 'Something went wrong.';
}

const styles = StyleSheet.create({
    safeArea: {flex: 1, backgroundColor: COLORS.background},
    flex: {flex: 1},
    content: {padding: 20, paddingBottom: 36, gap: 16},
    header: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10},
    headerCopy: {flex: 1},
    eyebrow: {color: COLORS.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.3, marginBottom: 7},
    title: {color: COLORS.text, fontSize: 27, fontWeight: '800', letterSpacing: -0.5, marginBottom: 4},
    muted: {color: COLORS.muted, fontSize: 14, lineHeight: 20},
    signOutButton: {paddingVertical: 9, paddingHorizontal: 11},
    signOutText: {color: COLORS.accent, fontSize: 13, fontWeight: '700'},
    periodCard: {backgroundColor: COLORS.surface, borderRadius: 18, padding: 18, gap: 6},
    cardEyebrow: {color: COLORS.accent, fontSize: 10, fontWeight: '800', letterSpacing: 1.1},
    periodTitle: {color: COLORS.text, fontSize: 22, fontWeight: '800'},
    queueCard: {backgroundColor: COLORS.accentLight, borderRadius: 18, padding: 16, gap: 14},
    queueHeading: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12},
    cardTitle: {color: COLORS.text, fontSize: 18, fontWeight: '800', marginBottom: 4},
    queueBadge: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: COLORS.surface,
    },
    queueCount: {color: COLORS.accent, fontSize: 19, fontWeight: '800'},
    warningBox: {borderRadius: 12, backgroundColor: '#FFF0D7', padding: 12},
    warningText: {color: COLORS.warning, fontSize: 13, lineHeight: 19, fontWeight: '600'},
    syncButton: {
        minHeight: 50,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: COLORS.accent,
        borderRadius: 12,
        paddingHorizontal: 16,
    },
    syncButtonText: {color: '#FFFFFF', fontSize: 15, fontWeight: '700'},
    disabledButton: {opacity: 0.6},
    pressed: {opacity: 0.75},
    resultCard: {backgroundColor: COLORS.surface, borderRadius: 14, padding: 15},
    resultText: {color: COLORS.accent, fontSize: 14, lineHeight: 20, fontWeight: '600'},
    error: {color: COLORS.danger, fontSize: 13, lineHeight: 19},
});
