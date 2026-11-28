import {Redirect} from 'expo-router';
import {useState} from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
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
    border: '#DCE5DF',
    danger: '#A52B2B',
};

export default function LoginScreen() {
    const {session, initialized, signIn} = useAppState();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    if (!initialized) {
        return (
            <SafeAreaView style={styles.safeArea}>
                <ActivityIndicator color={COLORS.accent}/>
            </SafeAreaView>
        );
    }

    if (session) return <Redirect href="/(tabs)/work"/>;

    async function handleLogin() {
        setBusy(true);
        setError('');
        try {
            await signIn(username, password);
            setPassword('');
        } catch (reason) {
            setError(errorText(reason));
        } finally {
            setBusy(false);
        }
    }

    return (
        <SafeAreaView style={styles.safeArea}>
            <KeyboardAvoidingView
                style={styles.centered}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <View style={styles.loginCard}>
                    <Text style={styles.eyebrow}>FIELD WORKER</Text>
                    <Text style={styles.title}>Meter readings, made simple.</Text>
                    <Text style={styles.muted}>
                        Sign in before your shift. Your saved readings and photos stay on this device until you sync.
                    </Text>
                    <TextInput
                        autoCapitalize="none"
                        autoCorrect={false}
                        placeholder="Username"
                        placeholderTextColor={COLORS.muted}
                        value={username}
                        onChangeText={setUsername}
                        style={styles.input}
                        accessibilityLabel="Username"
                    />
                    <TextInput
                        placeholder="Password"
                        placeholderTextColor={COLORS.muted}
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry
                        style={styles.input}
                        accessibilityLabel="Password"
                        onSubmitEditing={handleLogin}
                    />
                    {error ? <Text style={styles.error}>{error}</Text> : null}
                    <Button
                        title="Sign in"
                        onPress={handleLogin}
                        disabled={busy || !username || !password}
                    />
                    {busy ? <ActivityIndicator color={COLORS.accent}/> : null}
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

function Button({
    title,
    onPress,
    disabled,
}: {
    title: string;
    onPress: () => void;
    disabled: boolean;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{disabled}}
            onPress={onPress}
            disabled={disabled}
            style={[styles.button, disabled && styles.disabledButton]}>
            <Text style={styles.buttonText}>{title}</Text>
        </Pressable>
    );
}

function errorText(reason: unknown) {
    return reason instanceof Error ? reason.message : 'Something went wrong.';
}

const styles = StyleSheet.create({
    safeArea: {flex: 1, justifyContent: 'center', backgroundColor: COLORS.background},
    centered: {justifyContent: 'center', padding: 22},
    loginCard: {backgroundColor: COLORS.surface, borderRadius: 22, padding: 22, gap: 16},
    eyebrow: {color: COLORS.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.3, marginBottom: 7},
    title: {color: COLORS.text, fontSize: 27, fontWeight: '800', letterSpacing: -0.5},
    muted: {color: COLORS.muted, fontSize: 14, lineHeight: 20},
    input: {
        backgroundColor: COLORS.surface,
        color: COLORS.text,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 13,
        fontSize: 16,
    },
    error: {color: COLORS.danger, fontSize: 13, lineHeight: 19},
    button: {
        minHeight: 48,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: COLORS.accent,
        borderRadius: 12,
        paddingHorizontal: 16,
    },
    buttonText: {color: '#FFFFFF', fontSize: 15, fontWeight: '700'},
    disabledButton: {opacity: 0.55},
});
