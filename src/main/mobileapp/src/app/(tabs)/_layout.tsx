import {Redirect, Tabs} from 'expo-router';
import {SymbolView} from 'expo-symbols';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';

import {useAppState} from '@/lib/app-state';

const COLORS = {
    background: '#F3F6F4',
    surface: '#FFFFFF',
    navigationBar: '#18231E',
    muted: '#64736B',
    accent: '#176B52',
    activeTab: '#E3F0EA',
    border: '#DCE5DF',
};

export const unstable_settings = {
    anchor: 'work',
};

export default function TabLayout() {
    const {session, items, initialized} = useAppState();
    const insets = useSafeAreaInsets();

    if (!initialized) {
        return (
            <SafeAreaView style={styles.loading}>
                <ActivityIndicator color={COLORS.accent}/>
            </SafeAreaView>
        );
    }

    if (!session) return <Redirect href="/"/>;

    const pendingCount = items.filter((item) => item.syncStatus === 'pending').length;

    return (
        <Tabs
            backBehavior="initialRoute"
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: COLORS.accent,
                tabBarInactiveTintColor: COLORS.muted,
            }}
            tabBar={({state, navigateToTab}) => (
                <View style={[styles.tabBar, {height: 62 + insets.bottom, paddingBottom: insets.bottom}]}>
                    <View style={styles.tabBarRow}>
                        {state.routes.map((route, index) => {
                            const focused = state.index === index;
                            const label = route.name === 'work' ? 'Work' : 'Sync';
                            const badge = route.name === 'sync' && pendingCount > 0 ? pendingCount : undefined;

                            return (
                                <Pressable
                                    key={route.key}
                                    accessibilityRole="tab"
                                    accessibilityLabel={label}
                                    accessibilityState={{selected: focused}}
                                    onPress={() => navigateToTab(route.key)}
                                    style={[
                                        styles.tabButton,
                                        focused && styles.activeTabButton,
                                    ]}
                                >
                                    <View style={styles.tabIconContainer}>
                                        <SymbolView
                                            name={route.name === 'work'
                                                ? {ios: 'list.bullet', android: 'list_alt', web: 'list_alt'}
                                                : {ios: 'arrow.triangle.2.circlepath', android: 'sync', web: 'sync'}}
                                            size={22}
                                            tintColor={focused ? COLORS.accent : COLORS.muted}
                                        />
                                        {badge !== undefined && (
                                            <View style={styles.badge}>
                                                <Text style={styles.badgeText}>{badge}</Text>
                                            </View>
                                        )}
                                    </View>
                                    <Text style={[
                                        styles.tabLabel,
                                        {color: focused ? COLORS.accent : COLORS.muted},
                                    ]}>
                                        {label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>
            )}>
            <Tabs.Screen
                name="work"
                options={{
                    title: 'Work',
                    tabBarLabel: 'Work',
                    tabBarIcon: ({color}) => (
                        <SymbolView
                            name={{ios: 'list.bullet', android: 'list_alt', web: 'list_alt'}}
                            size={22}
                            tintColor={color}
                        />
                    ),
                }}
            />
            <Tabs.Screen
                name="sync"
                options={{
                    title: 'Sync',
                    tabBarLabel: 'Sync',
                    tabBarBadge: pendingCount > 0 ? pendingCount : undefined,
                    tabBarIcon: ({color}) => (
                        <SymbolView
                            name={{ios: 'arrow.triangle.2.circlepath', android: 'sync', web: 'sync'}}
                            size={22}
                            tintColor={color}
                        />
                    ),
                }}
            />
        </Tabs>
    );
}

const styles = StyleSheet.create({
    loading: {flex: 1, justifyContent: 'center', backgroundColor: COLORS.background},
    tabBar: {
        backgroundColor: COLORS.navigationBar,
    },
    tabBarRow: {
        height: 62,
        flexDirection: 'row',
        backgroundColor: COLORS.surface,
        borderTopColor: COLORS.border,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    tabButton: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
    },
    activeTabButton: {
        backgroundColor: COLORS.activeTab,
    },
    tabIconContainer: {
        position: 'relative',
    },
    badge: {
        position: 'absolute',
        top: -5,
        right: -14,
        minWidth: 18,
        height: 18,
        paddingHorizontal: 4,
        borderRadius: 9,
        backgroundColor: '#D84949',
        alignItems: 'center',
        justifyContent: 'center',
    },
    badgeText: {
        color: COLORS.surface,
        fontSize: 10,
        fontWeight: '700',
    },
    tabLabel: {
        fontSize: 12,
        fontWeight: '700',
    },
});
