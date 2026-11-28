import {Stack} from 'expo-router';
import {NavigationBar} from 'expo-navigation-bar';
import {AppStateProvider} from '@/lib/app-state';

export default function RootLayout() {
    return (
        <AppStateProvider>
            <NavigationBar style="dark"/>
            <Stack screenOptions={{headerShown: false}}>
                <Stack.Screen name="index"/>
                <Stack.Screen name="(tabs)"/>
            </Stack>
        </AppStateProvider>
    );
}
