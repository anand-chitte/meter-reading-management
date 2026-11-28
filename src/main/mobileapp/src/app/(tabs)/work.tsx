import {Image} from 'expo-image';
import {SymbolView} from 'expo-symbols';
import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import {useEffect, useMemo, useState} from 'react';
import {
    ActivityIndicator,
    BackHandler,
    FlatList,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import {saveDraft} from '@/lib/local-store';
import {useAppState} from '@/lib/app-state';
import type {LocalWorkItem} from '@/lib/types';

const COLORS = {
    background: '#F3F6F4',
    surface: '#FFFFFF',
    text: '#18231E',
    muted: '#64736B',
    accent: '#176B52',
    accentLight: '#E1F2EA',
    border: '#DCE5DF',
    warning: '#9A5A10',
    danger: '#A52B2B',
};

type FilterCategory = 'division' | 'area' | 'zone' | 'status';
type WorkCardStatus = 'saved-offline' | 'uploaded' | 'not-started';
type PhotoAsset = Pick<ImagePicker.ImagePickerAsset, 'uri' | 'width' | 'height'>;
const WORK_STATUS_OPTIONS: {value: WorkCardStatus; label: string}[] = [
    {value: 'saved-offline', label: 'Saved offline'},
    {value: 'uploaded', label: 'Uploaded'},
    {value: 'not-started', label: 'Not started'},
];

export default function HomeScreen() {
    const {activePeriod} = useAppState();
    const periodKey = activePeriod ? `${activePeriod.year}-${activePeriod.month}` : 'no-period';
    return <WorkContent key={periodKey}/>;
}

function WorkContent() {
    const {
        session,
        items,
        activePeriod,
        reloadItems,
    } = useAppState();
    const [divisionFilter, setDivisionFilter] = useState<string | null>(null);
    const [areaFilter, setAreaFilter] = useState<number | null>(null);
    const [zoneFilter, setZoneFilter] = useState<string | null>(null);
    const [statusFilter, setStatusFilter] = useState<WorkCardStatus | null>(null);
    const [filterPageVisible, setFilterPageVisible] = useState(false);
    const [sortOptionsVisible, setSortOptionsVisible] = useState(false);
    const [filterCategory, setFilterCategory] = useState<FilterCategory>('division');
    const [filterSearch, setFilterSearch] = useState('');
    const [consumerSearch, setConsumerSearch] = useState('');
    const [draftDivision, setDraftDivision] = useState<string | null>(null);
    const [draftArea, setDraftArea] = useState<number | null>(null);
    const [draftZone, setDraftZone] = useState<string | null>(null);
    const [draftStatus, setDraftStatus] = useState<WorkCardStatus | null>(null);
    const [consumerSortAscending, setConsumerSortAscending] = useState(true);
    const [selected, setSelected] = useState<LocalWorkItem | null>(null);
    const [reading, setReading] = useState('');
    const [remark, setRemark] = useState('');
    const [photos, setPhotos] = useState<string[]>([]);
    const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const activeItems = useMemo(() => activePeriod
        ? items.filter((item) =>
            item.workItem.workYear === activePeriod.year && item.workItem.workMonth === activePeriod.month)
        : items, [activePeriod, items]);
    const divisionOptions = useMemo(() => uniqueOptions(activeItems.map((item) => ({
        value: item.workItem.divisionCode,
        label: item.workItem.divisionCode,
    }))), [activeItems]);
    const filterAreaItems = useMemo(() => activeItems.filter((item) =>
        !draftDivision || item.workItem.divisionCode === draftDivision), [activeItems, draftDivision]);
    const areaOptions = useMemo(() => uniqueOptions(filterAreaItems.map((item) => ({
        value: String(item.workItem.areaId),
        label: `${item.workItem.areaCode} - ${item.workItem.areaName}`,
    }))), [filterAreaItems]);
    const zoneItems = useMemo(() => filterAreaItems.filter((item) =>
        draftArea === null || item.workItem.areaId === draftArea), [draftArea, filterAreaItems]);
    const zoneOptions = useMemo(() => uniqueOptions(zoneItems.map((item) => ({
        value: `${item.workItem.areaId}:${item.workItem.zoneCode}`,
        label: draftArea === null
            ? `${item.workItem.zoneCode} - ${item.workItem.areaCode}`
            : item.workItem.zoneCode,
    }))), [draftArea, zoneItems]);
    const visibleItems = useMemo(() => {
        const query = consumerSearch.trim().toLocaleLowerCase();
        return activeItems
            .filter((item) => !divisionFilter || item.workItem.divisionCode === divisionFilter)
            .filter((item) => areaFilter === null || item.workItem.areaId === areaFilter)
            .filter((item) => !zoneFilter
                || `${item.workItem.areaId}:${item.workItem.zoneCode}` === zoneFilter)
            .filter((item) => !statusFilter || getWorkCardStatus(item) === statusFilter)
            .filter((item) => !query || [
                item.workItem.consumerNo,
                item.workItem.consumerName ?? '',
                item.workItem.plotNo ?? '',
            ].some((value) => value.toLocaleLowerCase().includes(query)))
            .sort((left, right) => {
                const order = compareConsumerNumbers(left.workItem.consumerNo, right.workItem.consumerNo);
                return consumerSortAscending ? order : -order;
            });
    }, [
        activeItems,
        areaFilter,
        consumerSearch,
        consumerSortAscending,
        divisionFilter,
        statusFilter,
        zoneFilter,
    ]);
    const activeFilterCount = [divisionFilter, areaFilter, zoneFilter, statusFilter]
        .filter((filter) => filter !== null).length;
    const filterOptions = filterCategory === 'division'
        ? divisionOptions
        : filterCategory === 'area'
            ? areaOptions
            : filterCategory === 'zone'
                ? zoneOptions
                : WORK_STATUS_OPTIONS;
    useEffect(() => {
        if (!filterPageVisible && !sortOptionsVisible && !selected) return;
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            if (filterPageVisible) closeFilterPage();
            else if (sortOptionsVisible) setSortOptionsVisible(false);
            else if (selected) setSelected(null);
            return true;
        });
        return () => subscription.remove();
    }, [filterPageVisible, sortOptionsVisible, selected]);

    function showEditor(item: LocalWorkItem) {
        setSelected(item);
        setReading(item.readingText);
        setRemark(item.remarkText);
        setPhotos(item.photoUris);
        setMessage('');
        setError('');
    }

    function openFilterPage() {
        setFilterSearch('');
        setDraftDivision(divisionFilter);
        setDraftArea(areaFilter);
        setDraftZone(zoneFilter);
        setDraftStatus(statusFilter);
        setFilterCategory('division');
        setFilterPageVisible(true);
    }

    function applyFilters() {
        setDivisionFilter(draftDivision);
        setAreaFilter(draftArea);
        setZoneFilter(draftZone);
        setStatusFilter(draftStatus);
        setFilterPageVisible(false);
    }

    function resetDraftFilters() {
        setDraftDivision(null);
        setDraftArea(null);
        setDraftZone(null);
        setDraftStatus(null);
    }

    function draftValue(category: FilterCategory) {
        if (category === 'division') return draftDivision;
        if (category === 'area') return draftArea === null ? null : String(draftArea);
        if (category === 'zone') return draftZone;
        return draftStatus;
    }

    function clearDraftCategory(category: FilterCategory) {
        if (category === 'division') {
            setDraftDivision(null);
            setDraftArea(null);
            setDraftZone(null);
        } else if (category === 'area') {
            setDraftArea(null);
            setDraftZone(null);
        } else if (category === 'zone') {
            setDraftZone(null);
        } else {
            setDraftStatus(null);
        }
    }

    function selectDraftOption(category: FilterCategory, value: string) {
        if (category === 'division') {
            setDraftDivision(value);
            setDraftArea(null);
            setDraftZone(null);
        } else if (category === 'area') {
            setDraftArea(Number(value));
            setDraftZone(null);
        } else if (category === 'zone') {
            setDraftZone(value);
        } else {
            const selectedStatus = WORK_STATUS_OPTIONS.find((option) => option.value === value)?.value;
            if (selectedStatus) setDraftStatus(selectedStatus);
        }
    }

    function closeFilterPage() {
        setFilterPageVisible(false);
        setFilterSearch('');
    }

    async function persistSelected() {
        if (!session || !selected) return;
        if (photos.length === 0) {
            setError('Add at least one photo before saving this field reading.');
            return;
        }
        if (photos.length > 5) {
            setError('A field reading can include up to five photos.');
            return;
        }
        if (reading.trim() && (!Number.isFinite(Number(reading)) || Number(reading) < 0)) {
            setError('Reading must be a non-negative number.');
            return;
        }
        if (remark.length > 2000) {
            setError('Remark must be 2000 characters or fewer.');
            return;
        }
        const updated: LocalWorkItem = {
            ...selected,
            readingText: reading.trim(),
            remarkText: remark.trim(),
            photoUris: photos,
            syncStatus: 'pending',
        };
        setBusy(true);
        setError('');
        try {
            await saveDraft(session.username, updated);
            await reloadItems();
            setSelected(null);
            setMessage('Saved on this device. Open the Sync tab when you have a reliable connection.');
        } catch (reason) {
            setError(`Could not save this work locally: ${errorText(reason)}`);
        } finally {
            setBusy(false);
        }
    }

    async function addPickedPhotos(assets: PhotoAsset[]) {
        const remaining = 5 - photos.length;
        if (remaining <= 0) {
            setError('You can add up to five photos.');
            return;
        }
        setBusy(true);
        setError('');
        try {
            const savedUris: string[] = [];
            for (const [index, asset] of assets.slice(0, remaining).entries()) {
                const compressed = await ImageManipulator.manipulateAsync(
                    asset.uri,
                    asset.width > 1600 ? [{resize: {width: 1600}}] : [],
                    {compress: 0.72, format: ImageManipulator.SaveFormat.JPEG}
                );
                const compressedFile = new FileSystem.File(compressed.uri);
                if (compressedFile.size !== null && compressedFile.size > 5 * 1024 * 1024) {
                    compressedFile.delete();
                    throw new Error('Photo could not be compressed below 5 MB. Choose a smaller image.');
                }
                const stored = new FileSystem.File(
                    FileSystem.Paths.document,
                    `reading-${selected?.workItem.id ?? 'new'}-${Date.now()}-${index}.jpg`
                );
                await compressedFile.copy(stored);
                compressedFile.delete();
                savedUris.push(stored.uri);
            }
            setPhotos((current) => [...current, ...savedUris]);
        } catch (reason) {
            setError(`Could not save the selected photo: ${errorText(reason)}`);
        } finally {
            setBusy(false);
        }
    }

    async function takePhoto() {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
            setError('Camera permission is needed to take a photo.');
            return;
        }
        const result = await ImagePicker.launchCameraAsync({mediaTypes: ['images'], quality: 1});
        if (!result.canceled) await addPickedPhotos(result.assets);
    }

    async function choosePhotos() {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsMultipleSelection: true,
            selectionLimit: Math.max(1, 5 - photos.length),
            quality: 1,
        });
        if (!result.canceled) await addPickedPhotos(result.assets);
    }

    if (!session) return null;

    if (selected) {
        return (
            <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
                <KeyboardAvoidingView
                    style={styles.flex}
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                    <ScrollView contentContainerStyle={styles.content}>
                        <Pressable onPress={() => setSelected(null)} style={styles.backButton}>
                            <Text style={styles.backText}>Back to this month</Text>
                        </Pressable>
                        <Text style={styles.eyebrow}>CONSUMER {selected.workItem.consumerNo}</Text>
                        <Text style={styles.title}>Meter reading</Text>
                        <Text style={styles.muted}>
                            {selected.workItem.areaName} - {selected.workItem.zoneCode}
                        </Text>
                        <View style={styles.infoCard}>
                            <InfoLine label="Previous reading" value={formatValue(selected.workItem.previousReading)}/>
                        </View>
                        <Text style={styles.label}>Current reading <Text
                            style={styles.optional}>(optional)</Text></Text>
                        <TextInput
                            value={reading}
                            onChangeText={setReading}
                            keyboardType="decimal-pad"
                            placeholder="Enter meter reading"
                            placeholderTextColor={COLORS.muted}
                            style={styles.input}
                            accessibilityLabel="Current meter reading"
                        />
                        <Text style={styles.label}>Remark <Text style={styles.optional}>(optional)</Text></Text>
                        <TextInput
                            value={remark}
                            onChangeText={setRemark}
                            multiline
                            maxLength={2000}
                            placeholder="Add a note for this reading"
                            placeholderTextColor={COLORS.muted}
                            style={[styles.input, styles.remarkInput]}
                            accessibilityLabel="Remark"
                        />
                        <View style={styles.photoHeading}>
                            <Text style={styles.label}>Photos <Text style={styles.required}>required - up to
                                5</Text></Text>
                            <Text style={styles.optional}>{photos.length}/5</Text>
                        </View>
                        <View style={styles.photoButtons}>
                            <ActionButton
                                title="Take photo"
                                onPress={takePhoto}
                                disabled={busy || photos.length >= 5}
                                secondary
                            />
                            <ActionButton
                                title="Choose photos"
                                onPress={choosePhotos}
                                disabled={busy || photos.length >= 5}
                                secondary
                            />
                        </View>
                        <View style={styles.photoGrid}>
                            {photos.map((uri) => (
                                <View key={uri} style={styles.photoTile}>
                                    <View style={styles.photoImageContainer}>
                                        <Pressable
                                            accessibilityRole="button"
                                            accessibilityLabel="View photo full size"
                                            onPress={() => setPreviewPhoto(uri)}
                                            style={styles.photoPreviewButton}
                                        >
                                            <Image source={{uri}} style={styles.photo} contentFit="cover"/>
                                        </Pressable>
                                        <Pressable
                                            onPress={() => setPhotos((current) => current.filter((value) => value !== uri))}
                                            style={styles.removePhoto}>
                                            <Text style={styles.removePhotoText}>x</Text>
                                        </Pressable>
                                    </View>
                                    <PhotoSize uri={uri}/>
                                </View>
                            ))}
                        </View>
                        {error ? <Text style={styles.error}>{error}</Text> : null}
                        <ActionButton title="Save for sync" onPress={persistSelected} disabled={busy}/>
                        {busy ? <ActivityIndicator color={COLORS.accent} style={styles.spinner}/> : null}
                    </ScrollView>
                </KeyboardAvoidingView>
                <Modal
                    visible={previewPhoto !== null}
                    animationType="fade"
                    onRequestClose={() => setPreviewPhoto(null)}
                    statusBarTranslucent
                    navigationBarTranslucent
                >
                    <View style={styles.photoPreview}>
                        {previewPhoto && (
                            <Image
                                source={{uri: previewPhoto}}
                                style={styles.photoPreviewImage}
                                contentFit="contain"
                            />
                        )}
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Close photo preview"
                            onPress={() => setPreviewPhoto(null)}
                            style={styles.photoPreviewClose}
                        >
                            <Text style={styles.photoPreviewCloseText}>Close</Text>
                        </Pressable>
                    </View>
                </Modal>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
            <View style={styles.workScreen}>
                <View style={styles.header}>
                    <View style={styles.headerTitleRow}>
                        <Text style={styles.title}>Work</Text>
                        <Text style={styles.periodSubtitle}>
                            {activePeriod
                                ? `${new Intl.DateTimeFormat(undefined, {
                                    month: 'long',
                                    timeZone: 'UTC',
                                }).format(new Date(Date.UTC(activePeriod.year, activePeriod.month - 1, 1)))} ${activePeriod.year}`
                                : 'Sync to load active month'}
                        </Text>
                    </View>
                </View>
                {message ? <Text style={styles.success}>{message}</Text> : null}
                {error ? <Text style={styles.error}>{error}</Text> : null}
                <View style={styles.workTools}>
                    <View style={styles.searchBox}>
                        <Text style={styles.searchIcon}>⌕</Text>
                        <TextInput
                            value={consumerSearch}
                            onChangeText={setConsumerSearch}
                            placeholder="Search consumer, name or plot"
                            placeholderTextColor={COLORS.muted}
                            style={styles.consumerSearch}
                            accessibilityLabel="Search by consumer number, name, or plot number"
                            returnKeyType="search"
                        />
                        {consumerSearch.length > 0 && (
                            <Pressable onPress={() => setConsumerSearch('')} accessibilityLabel="Clear search">
                                <Text style={styles.searchClear}>×</Text>
                            </Pressable>
                        )}
                    </View>
                    <View style={styles.actionRow}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Sort consumer numbers ${consumerSortAscending ? 'ascending' : 'descending'}`}
                            onPress={() => setSortOptionsVisible(true)}
                            style={({pressed}) => [styles.toolAction, pressed && styles.pressed]}>
                            <SymbolView
                                name={{ios: 'arrow.up.arrow.down', android: 'sort', web: 'sort'}}
                                size={20}
                                tintColor={COLORS.text}
                            />
                            <Text style={styles.toolActionText}>Sort</Text>
                            <Text style={styles.toolActionDetail}>
                                {consumerSortAscending ? '↑' : '↓'} Consumer no.
                            </Text>
                        </Pressable>
                        <View style={styles.actionDivider}/>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={activeFilterCount > 0
                                ? `Filters, ${activeFilterCount} applied`
                                : 'Filter locations'}
                            onPress={openFilterPage}
                            style={({pressed}) => [styles.toolAction, pressed && styles.pressed]}>
                            <SymbolView
                                name={{ios: 'line.3.horizontal.decrease', android: 'filter_list', web: 'filter_list'}}
                                size={20}
                                tintColor={activeFilterCount > 0 ? COLORS.accent : COLORS.text}
                            />
                            <Text style={[
                                styles.toolActionText,
                                activeFilterCount > 0 && styles.toolActionTextActive,
                            ]}>Filter</Text>
                            {activeFilterCount > 0 && (
                                <View style={styles.filterCountBadge}>
                                    <Text style={styles.filterCountText}>{activeFilterCount}</Text>
                                </View>
                            )}
                        </Pressable>
                    </View>
                </View>
                <View style={styles.sectionHeading}>
                    <Text style={styles.sectionTitle}>
                        {activePeriod ? 'Active month work' : 'Saved work'}
                    </Text>
                    <Text style={styles.optional}>{visibleItems.length} meters</Text>
                </View>
                <FlatList
                    style={styles.workCardsScroll}
                    contentContainerStyle={styles.workCardsContent}
                    keyboardShouldPersistTaps="handled"
                    data={visibleItems}
                    keyExtractor={(item) => String(item.workItem.id)}
                    ListEmptyComponent={
                        <View style={styles.emptyCard}>
                            <Text style={styles.emptyTitle}>
                                {activeItems.length === 0 ? 'No work loaded yet' : 'No matching meters'}
                            </Text>
                            <Text style={styles.muted}>
                                {activeItems.length === 0
                                    ? 'Connect to the network and tap Sync now to load the backend&apos;s active-month meters.'
                                    : 'Change or clear the selected filters to see more meters.'}
                            </Text>
                        </View>
                    }
                    renderItem={({item}) => (
                        <Pressable
                            onPress={() => showEditor(item)}
                            style={({pressed}) => [styles.workCard, pressed && styles.pressed]}>
                            <View style={styles.workIdentity}>
                                <View style={styles.workIdentityCopy}>
                                    <Text style={styles.consumer}>Consumer {item.workItem.consumerNo}</Text>
                                    <Text style={styles.consumerName}>
                                        Name: {item.workItem.consumerName?.trim() || '-'}
                                    </Text>
                                    <Text style={styles.plotNo}>Plot No: {item.workItem.plotNo || '-'}</Text>
                                    <Text style={styles.locationText}>
                                        {item.workItem.areaName} - Zone {item.workItem.zoneCode}
                                    </Text>
                                </View>
                            </View>
                            <View style={styles.workSummary}>
                                <Text style={getWorkCardStatus(item) === 'saved-offline'
                                    ? [styles.status, styles.pendingStatus]
                                    : styles.status}>
                                    {WORK_STATUS_OPTIONS.find((option) =>
                                        option.value === getWorkCardStatus(item))?.label}
                                </Text>
                                <Text style={styles.summaryText}>
                                    Previous: {formatValue(item.workItem.previousReading)}
                                </Text>
                                <Text style={styles.summaryText}>
                                    {item.photoUris.length || item.workItem.photoCount || 0} photo(s)
                                </Text>
                            </View>
                        </Pressable>
                    )}
                />
            </View>
            <Modal
                visible={filterPageVisible}
                animationType="slide"
                onRequestClose={closeFilterPage}>
                <SafeAreaView style={styles.filterPage}>
                    <View style={styles.filterPageHeader}>
                        <Pressable onPress={closeFilterPage} accessibilityLabel="Close filters">
                            <Text style={styles.filterBack}>‹</Text>
                        </Pressable>
                        <Text style={styles.filterPageTitle}>Filters</Text>
                        <View style={styles.filterHeaderActions}>
                            {activeFilterCount > 0 && (
                                <Text style={styles.filterCountText}>{activeFilterCount} applied</Text>
                            )}
                        </View>
                    </View>
                    <View style={styles.filterPageBody}>
                        <View style={styles.categoryRail}>
                            {([
                                {key: 'division', label: 'Division', value: draftDivision},
                                {key: 'area', label: 'Area', value: draftArea},
                                {key: 'zone', label: 'Zone', value: draftZone},
                                {key: 'status', label: 'Status', value: draftStatus},
                            ] as const).map((category) => (
                                <Pressable
                                    key={category.key}
                                    onPress={() => {
                                        setFilterCategory(category.key);
                                        setFilterSearch('');
                                    }}
                                    style={[
                                        styles.filterCategory,
                                        filterCategory === category.key && styles.filterCategoryActive,
                                    ]}>
                                    <Text style={[
                                        styles.filterCategoryText,
                                        filterCategory === category.key && styles.filterCategoryTextActive,
                                    ]}>{category.label}</Text>
                                    {category.value !== null && (
                                        <View style={styles.categorySelectedDot}/>
                                    )}
                                </Pressable>
                            ))}
                        </View>
                        <View style={styles.filterOptionPane}>
                            <TextInput
                                value={filterSearch}
                                onChangeText={setFilterSearch}
                                placeholder={`Search ${filterCategory}`}
                                placeholderTextColor={COLORS.muted}
                                style={styles.filterSearch}
                                accessibilityLabel={`Search ${filterCategory} options`}
                                autoCapitalize="none"
                            />
                            <ScrollView contentContainerStyle={styles.filterOptionsList}>
                                <FilterOption
                                    label="All"
                                    subtitle={`All ${filterCategory === 'status' ? 'statuses' : `${filterCategory}s`}`}
                                    selected={draftValue(filterCategory) === null}
                                    onPress={() => clearDraftCategory(filterCategory)}
                                />
                                {filterOptions.filter((option) =>
                                    option.label.toLocaleLowerCase().includes(filterSearch.trim().toLocaleLowerCase()))
                                    .map((option) => (
                                        <FilterOption
                                            key={option.value}
                                            label={option.label}
                                            subtitle={filterCategory === 'status' ? 'Work status' : filterCategory}
                                            selected={draftValue(filterCategory) === option.value}
                                            onPress={() => selectDraftOption(filterCategory, option.value)}
                                        />
                                    ))}
                                {filterOptions
                                    .filter((option) =>
                                        option.label.toLocaleLowerCase().includes(filterSearch.trim().toLocaleLowerCase()))
                                    .length === 0 && <Text style={styles.filterEmpty}>
                                        No matching {filterCategory === 'status' ? 'statuses.' : 'locations.'}
                                    </Text>}
                            </ScrollView>
                        </View>
                    </View>
                    <View style={styles.filterPageFooter}>
                        <Pressable onPress={resetDraftFilters} style={styles.filterResetButton}>
                            <Text style={styles.filterResetText}>Reset</Text>
                        </Pressable>
                        <Pressable onPress={applyFilters} style={styles.filterApplyButton}>
                            <Text style={styles.filterApplyText}>Apply filters</Text>
                        </Pressable>
                    </View>
                </SafeAreaView>
            </Modal>
            <Modal
                visible={sortOptionsVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setSortOptionsVisible(false)}>
                <View style={styles.sortModalBackdrop}>
                    <View style={styles.sortModal}>
                        <View style={styles.sortModalHeading}>
                            <View>
                                <Text style={styles.sortModalTitle}>Sort by consumer number</Text>
                                <Text style={styles.sortModalSubtitle}>Natural order: 1, 2, 9, 10, 11</Text>
                            </View>
                            <Pressable
                                onPress={() => setSortOptionsVisible(false)}
                                accessibilityLabel="Close sort options">
                                <Text style={styles.searchClear}>×</Text>
                            </Pressable>
                        </View>
                        <FilterOption
                            label="Ascending"
                            subtitle="Smallest to largest"
                            selected={consumerSortAscending}
                            onPress={() => {
                                setConsumerSortAscending(true);
                                setSortOptionsVisible(false);
                            }}
                        />
                        <FilterOption
                            label="Descending"
                            subtitle="Largest to smallest"
                            selected={!consumerSortAscending}
                            onPress={() => {
                                setConsumerSortAscending(false);
                                setSortOptionsVisible(false);
                            }}
                        />
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

function uniqueOptions(options: { value: string; label: string }[]) {
    return Array.from(new Map(options.map((option) => [option.value, option])).values())
        .sort((left, right) => left.label.localeCompare(right.label, undefined, {numeric: true}));
}

function compareConsumerNumbers(left: string, right: string) {
    const leftParts = left.toLocaleUpperCase().match(/\d+|\D+/g) ?? [];
    const rightParts = right.toLocaleUpperCase().match(/\d+|\D+/g) ?? [];
    const count = Math.min(leftParts.length, rightParts.length);
    for (let index = 0; index < count; index += 1) {
        const leftPart = leftParts[index];
        const rightPart = rightParts[index];
        const leftIsNumber = /^\d+$/.test(leftPart);
        const rightIsNumber = /^\d+$/.test(rightPart);
        let comparison = 0;
        if (leftIsNumber && rightIsNumber) {
            const leftNumber = BigInt(leftPart);
            const rightNumber = BigInt(rightPart);
            comparison = leftNumber < rightNumber ? -1 : leftNumber > rightNumber ? 1 : 0;
        } else {
            comparison = leftPart.localeCompare(rightPart, undefined, {sensitivity: 'base'});
        }
        if (comparison !== 0) return comparison;
    }
    if (leftParts.length !== rightParts.length) return leftParts.length - rightParts.length;
    return left.localeCompare(right, undefined, {sensitivity: 'base'});
}

function getWorkCardStatus(item: LocalWorkItem): WorkCardStatus {
    if (item.syncStatus === 'pending') return 'saved-offline';
    if (item.workItem.status === 'SYNCED' || item.workItem.status === 'UPLOADED') return 'uploaded';
    return 'not-started';
}

function FilterOption({
                          label,
                          subtitle,
                          selected,
                          onPress,
                      }: {
    label: string;
    subtitle: string;
    selected: boolean;
    onPress: () => void;
}) {
    return (
        <Pressable onPress={onPress} style={[styles.filterOption, selected && styles.filterOptionSelected]}>
            <View style={styles.filterOptionCopy}>
                <Text style={styles.filterOptionText}>{label}</Text>
                <Text style={styles.filterOptionSubtitle}>{subtitle}</Text>
            </View>
            <View style={[styles.radio, selected && styles.radioSelected]}>
                {selected && <View style={styles.radioDot}/>}
            </View>
        </Pressable>
    );
}

function ActionButton({
                          title,
                          onPress,
                          disabled,
                          secondary = false,
                      }: {
    title: string;
    onPress: () => void;
    disabled?: boolean;
    secondary?: boolean;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            onPress={onPress}
            disabled={disabled}
            style={({pressed}) => [
                styles.button,
                secondary && styles.secondaryButton,
                disabled && styles.disabledButton,
                pressed && !disabled && styles.pressed,
            ]}>
            <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{title}</Text>
        </Pressable>
    );
}

function InfoLine({label, value}: { label: string; value: string }) {
    return (
        <View style={styles.infoLine}>
            <Text style={styles.muted}>{label}</Text>
            <Text style={styles.infoValue}>{value}</Text>
        </View>
    );
}

function formatValue(value: number | null) {
    return value === null ? '-' : String(value);
}

function errorText(reason: unknown) {
    return reason instanceof Error ? reason.message : 'Something went wrong.';
}

function PhotoSize({uri}: {uri: string}) {
    const [size] = useState<number | null>(() => {
        try {
            return new FileSystem.File(uri).size;
        } catch {
            return null;
        }
    });

    return (
        <Text style={styles.photoSize}>
            {size === null ? 'Size unavailable' : formatFileSize(size)}
        </Text>
    );
}

function formatFileSize(bytes: number) {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const styles = StyleSheet.create({
    safeArea: {flex: 1, backgroundColor: COLORS.background},
    workScreen: {flex: 1, paddingTop: 16, gap: 10},
    flex: {flex: 1},
    centered: {flex: 1, justifyContent: 'center', padding: 22},
    content: {padding: 20, paddingBottom: 36, gap: 14},
    workCardsScroll: {flex: 1},
    workCardsContent: {paddingHorizontal: 20, paddingTop: 4, paddingBottom: 12, gap: 14},
    loginCard: {backgroundColor: COLORS.surface, borderRadius: 22, padding: 22, gap: 16},
    header: {
        marginHorizontal: 20,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12
    },
    headerTitleRow: {flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap'},
    eyebrow: {color: COLORS.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.3, marginBottom: 7},
    title: {color: COLORS.text, fontSize: 27, fontWeight: '800', letterSpacing: -0.5},
    periodSubtitle: {color: COLORS.muted, fontSize: 13, lineHeight: 18, flexShrink: 1},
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
    label: {color: COLORS.text, fontSize: 15, fontWeight: '700'},
    optional: {color: COLORS.muted, fontSize: 12, fontWeight: '500'},
    required: {color: COLORS.accent, fontSize: 12, fontWeight: '600'},
    button: {
        minHeight: 48,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: COLORS.accent,
        borderRadius: 12,
        paddingHorizontal: 16,
    },
    buttonText: {color: '#FFFFFF', fontSize: 15, fontWeight: '700'},
    secondaryButton: {backgroundColor: COLORS.accentLight, flex: 1},
    secondaryButtonText: {color: COLORS.accent},
    disabledButton: {opacity: 0.55},
    pressed: {opacity: 0.75},
    success: {color: COLORS.accent, fontSize: 13, lineHeight: 19, marginHorizontal: 20},
    error: {color: COLORS.danger, fontSize: 13, lineHeight: 19, marginHorizontal: 20},
    workTools: {
        marginHorizontal: 20,
        backgroundColor: COLORS.surface,
        borderRadius: 14,
        paddingHorizontal: 12,
        paddingVertical: 10,
        gap: 5,
    },
    filterHeaderActions: {flexDirection: 'row', alignItems: 'center', gap: 8},
    filterCountBadge: {
        minWidth: 20,
        height: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: COLORS.accentLight,
        paddingHorizontal: 6,
        borderRadius: 10,
    },
    filterCountText: {color: COLORS.accent, fontSize: 11, fontWeight: '800'},
    searchBox: {
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        backgroundColor: COLORS.background,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: 12,
        paddingHorizontal: 12,
    },
    searchIcon: {color: COLORS.muted, fontSize: 24, lineHeight: 27},
    consumerSearch: {flex: 1, color: COLORS.text, fontSize: 14, paddingVertical: 9},
    searchClear: {color: COLORS.muted, fontSize: 22, paddingHorizontal: 3},
    actionRow: {
        minHeight: 42,
        flexDirection: 'row',
        alignItems: 'center',
    },
    toolAction: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        paddingVertical: 7,
    },
    toolActionText: {color: COLORS.text, fontSize: 13, fontWeight: '700'},
    toolActionTextActive: {color: COLORS.accent},
    toolActionDetail: {color: COLORS.muted, fontSize: 11, fontWeight: '600'},
    actionDivider: {width: 1, height: 24, backgroundColor: COLORS.border},
    sortModalBackdrop: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(13, 30, 22, 0.46)',
    },
    sortModal: {
        backgroundColor: COLORS.surface,
        borderTopLeftRadius: 22,
        borderTopRightRadius: 22,
        padding: 18,
        paddingBottom: 28,
        gap: 10,
    },
    sortModalHeading: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4},
    sortModalTitle: {color: COLORS.text, fontSize: 17, fontWeight: '800'},
    sortModalSubtitle: {color: COLORS.muted, fontSize: 12, marginTop: 4},
    filterPage: {flex: 1, backgroundColor: COLORS.surface},
    filterPageHeader: {
        minHeight: 58,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 18,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    filterBack: {color: COLORS.text, fontSize: 32, lineHeight: 36, width: 32},
    filterPageTitle: {color: COLORS.text, fontSize: 18, fontWeight: '800'},
    filterPageBody: {flex: 1, flexDirection: 'row'},
    categoryRail: {width: 108, backgroundColor: '#F3F6F4'},
    filterCategory: {
        minHeight: 56,
        justifyContent: 'center',
        paddingHorizontal: 13,
        borderLeftWidth: 3,
        borderLeftColor: 'transparent',
        gap: 5,
    },
    filterCategoryActive: {backgroundColor: COLORS.surface, borderLeftColor: COLORS.accent},
    filterCategoryText: {color: COLORS.muted, fontSize: 13, fontWeight: '600'},
    filterCategoryTextActive: {color: COLORS.accent, fontWeight: '800'},
    categorySelectedDot: {width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.accent},
    filterOptionPane: {flex: 1, paddingHorizontal: 12, paddingTop: 14},
    filterPageFooter: {
        flexDirection: 'row',
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
        backgroundColor: COLORS.surface,
    },
    filterResetButton: {
        minHeight: 48,
        minWidth: 100,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: COLORS.border,
        backgroundColor: COLORS.surface,
    },
    filterResetText: {color: COLORS.accent, fontSize: 14, fontWeight: '800'},
    filterApplyButton: {
        minHeight: 48,
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
        backgroundColor: COLORS.accent,
    },
    filterApplyText: {color: '#FFFFFF', fontSize: 14, fontWeight: '800'},
    filterSearch: {
        minHeight: 46,
        color: COLORS.text,
        backgroundColor: COLORS.background,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: 12,
        paddingHorizontal: 14,
        fontSize: 14,
        marginBottom: 10,
    },
    filterOptionsList: {gap: 8, paddingBottom: 8},
    filterOption: {
        minHeight: 58,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#F7F9F7',
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: 12,
        paddingHorizontal: 13,
        paddingVertical: 9,
    },
    filterOptionSelected: {backgroundColor: COLORS.accentLight, borderColor: '#B7DCCB'},
    filterOptionCopy: {gap: 3, flex: 1},
    filterOptionText: {color: COLORS.text, fontSize: 14, fontWeight: '700'},
    filterOptionSubtitle: {color: COLORS.muted, fontSize: 11},
    radio: {
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 1.5,
        borderColor: '#A8B5AD',
        alignItems: 'center',
        justifyContent: 'center'
    },
    radioSelected: {borderColor: COLORS.accent},
    radioDot: {width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.accent},
    filterEmpty: {color: COLORS.muted, textAlign: 'center', paddingVertical: 24, fontSize: 13},
    sectionHeading: {
        marginHorizontal: 20,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 2,
    },
    sectionTitle: {color: COLORS.text, fontSize: 19, fontWeight: '800'},
    emptyCard: {backgroundColor: COLORS.surface, borderRadius: 16, padding: 18, gap: 6},
    emptyTitle: {color: COLORS.text, fontSize: 16, fontWeight: '700'},
    workCard: {
        backgroundColor: COLORS.surface,
        borderRadius: 14,
        padding: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        borderWidth: 1,
        borderColor: COLORS.border
    },
    workIdentity: {flex: 1, minWidth: 0},
    workIdentityCopy: {gap: 3},
    consumer: {color: COLORS.text, fontSize: 15, lineHeight: 19, fontWeight: '800'},
    consumerName: {color: COLORS.text, fontSize: 12, lineHeight: 16, fontWeight: '600'},
    plotNo: {color: COLORS.text, fontSize: 12, lineHeight: 16, fontWeight: '600'},
    locationText: {color: COLORS.muted, fontSize: 12, lineHeight: 16},
    status: {
        alignSelf: 'flex-start',
        maxWidth: '100%',
        color: COLORS.accent,
        backgroundColor: COLORS.accentLight,
        borderRadius: 20,
        overflow: 'hidden',
        paddingHorizontal: 9,
        paddingVertical: 5,
        fontSize: 11,
        fontWeight: '700'
    },
    pendingStatus: {color: COLORS.warning, backgroundColor: '#FFF0D7'},
    workSummary: {width: '42%', minWidth: 112, alignItems: 'flex-start', gap: 4},
    summaryText: {color: COLORS.muted, fontSize: 11, lineHeight: 14, fontWeight: '500'},
    logoutButton: {paddingVertical: 9, paddingHorizontal: 11},
    logoutText: {color: COLORS.accent, fontSize: 13, fontWeight: '700'},
    backButton: {alignSelf: 'flex-start', paddingVertical: 5},
    backText: {color: COLORS.accent, fontSize: 15, fontWeight: '700'},
    infoCard: {backgroundColor: COLORS.surface, borderRadius: 14, padding: 15, gap: 12, marginTop: 4},
    infoLine: {flexDirection: 'row', justifyContent: 'space-between', gap: 10},
    infoValue: {color: COLORS.text, fontSize: 14, fontWeight: '700'},
    remarkInput: {minHeight: 90, textAlignVertical: 'top'},
    photoHeading: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
    photoButtons: {flexDirection: 'row', gap: 10},
    photoGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: 10},
    photoTile: {width: 88, gap: 3},
    photoImageContainer: {width: 88, height: 88},
    photo: {width: '100%', height: '100%', borderRadius: 10, backgroundColor: COLORS.border},
    photoPreviewButton: {width: '100%', height: '100%'},
    photoPreview: {flex: 1, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center'},
    photoPreviewImage: {width: '100%', height: '100%'},
    photoPreviewClose: {
        position: 'absolute',
        top: 52,
        right: 20,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 20,
        backgroundColor: '#18231ECC',
    },
    photoPreviewCloseText: {color: '#FFFFFF', fontSize: 15, fontWeight: '700'},
    photoSize: {color: COLORS.muted, fontSize: 10, fontWeight: '600', textAlign: 'center'},
    removePhoto: {
        position: 'absolute',
        top: -6,
        right: -6,
        width: 25,
        height: 25,
        borderRadius: 13,
        backgroundColor: COLORS.danger,
        alignItems: 'center',
        justifyContent: 'center'
    },
    removePhotoText: {color: '#FFFFFF', fontSize: 19, lineHeight: 22, fontWeight: '700'},
    spinner: {marginTop: 3},
});
