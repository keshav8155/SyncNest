import { useRef, useState } from 'react';
import { View, Text, FlatList, ScrollView, Pressable, TextInput, Alert, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import {
  useC, tint, parseContent, PRIORITIES, STATUSES, PRIORITY_COLOR, STATUS_COLOR,
} from './theme';
import { Tag, Chip, IconBtn, TopBar, Field, Empty, RecordRow, fmt } from './ui';

const FILTERS = ['All', ...STATUSES];

/* ---------------------------------- HOME ---------------------------------- */

// Top summary blocks. Tapping one filters the list below.
const STAT = {
  all: { bg: '#5B3DF5', fg: '#FFFFFF', label: 'All records', icon: 'layers' },
  pending: { bg: '#F59E0B', fg: '#1F1300', label: 'Waiting to sync', icon: 'cloud-upload' },
  critical: { bg: '#E11D48', fg: '#FFFFFF', label: 'Critical', icon: 'flame' },
};

function StatCard({ kind, value, active, onPress }) {
  const C = useC();
  const t = STAT[kind];
  return (
    <Pressable
      onPress={onPress}
      style={{ borderRadius: 32, borderWidth: 3, borderColor: active ? C.text : 'transparent' }}
    >
      <View style={{ width: 160, height: 150, borderRadius: 28, backgroundColor: t.bg, padding: 14, justifyContent: 'space-between', overflow: 'hidden' }}>
        <View style={{ position: 'absolute', right: -34, top: -34, width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,255,255,0.16)' }} />
        <View style={{ position: 'absolute', right: 18, bottom: -46, width: 90, height: 90, borderRadius: 45, backgroundColor: 'rgba(255,255,255,0.10)' }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.92)', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 14 }}>
          <Ionicons name={t.icon} size={14} color="#1A1A1A" />
          <Text style={{ color: '#1A1A1A', fontSize: 12, fontWeight: '700' }}>{t.label}</Text>
        </View>
        <View>
          <Text style={{ color: t.fg, fontSize: 40, fontWeight: '800' }}>{value}</Text>
          <Text style={{ color: t.fg, opacity: 0.8, fontSize: 12, fontWeight: '600' }}>
            {active ? 'Tap to clear' : 'Tap to view'}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function MiniStat({ icon, label, value, color, onPress, active }) {
  const C = useC();
  return (
    <Pressable
      onPress={onPress}
      style={{ flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 18, paddingHorizontal: 8, backgroundColor: active ? tint(color) : 'transparent' }}
    >
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: tint(color), alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <View>
        <Text style={{ color: C.muted, fontSize: 12 }}>{label}</Text>
        <Text style={{ color: C.text, fontSize: 18, fontWeight: '700' }}>{value}</Text>
      </View>
    </Pressable>
  );
}

export function HomeScreen({ records, stats, query, setQuery, filter, setFilter, quick, setQuick, sortLabel, onSort, onOpen, onAdd }) {
  const C = useC();
  const listRef = useRef(null);
  const headingY = useRef(0);

  function scrollToRecords() {
    setTimeout(
      () => listRef.current?.scrollToOffset({ offset: Math.max(headingY.current - 8, 0), animated: true }),
      60
    );
  }

  // Tap a block: filter the list, then scroll down to it. Tap again to clear.
  function pickAll() {
    setQuick('all');
    setFilter('All');
    scrollToRecords();
  }
  function pickQuick(kind) {
    setQuick(quick === kind ? 'all' : kind);
    if (quick !== kind) {
      setFilter('All');
      scrollToRecords();
    }
  }
  function pickStatus(st) {
    setQuick('all');
    setFilter(filter === st ? 'All' : st);
    scrollToRecords();
  }

  const emptyText =
    quick === 'pending' ? 'Nothing is waiting to sync. Everything is on the hub.'
    : quick === 'critical' ? 'No critical records right now.'
    : 'No records here yet. Tap + to add the first one.';

  const header = (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 14 }} style={{ marginTop: 16 }}>
        <StatCard kind="all" value={stats.total} active={quick === 'all' && filter === 'All'} onPress={pickAll} />
        <StatCard kind="pending" value={stats.pending} active={quick === 'pending'} onPress={() => pickQuick('pending')} />
        <StatCard kind="critical" value={stats.critical} active={quick === 'critical'} onPress={() => pickQuick('critical')} />
      </ScrollView>

      <View style={{ flexDirection: 'row', paddingHorizontal: 22, marginTop: 20 }}>
        <MiniStat icon="checkmark" label="Done" value={stats.done} color={C.green} active={filter === 'Done'} onPress={() => pickStatus('Done')} />
        <MiniStat icon="construct" label="In progress" value={stats.doing} color={C.purple} active={filter === 'Doing'} onPress={() => pickStatus('Doing')} />
      </View>

      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20, marginTop: 22 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, paddingHorizontal: 14 }}>
          <Ionicons name="search" size={18} color={C.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search records"
            placeholderTextColor={C.muted}
            style={{ flex: 1, color: C.text, paddingVertical: 13, paddingHorizontal: 10, fontSize: 15 }}
          />
        </View>
        <IconBtn name="swap-vertical" onPress={onSort} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }} style={{ marginTop: 14 }}>
        {FILTERS.map((f) => (
          <Chip key={f} label={f} active={filter === f} onPress={() => { setQuick('all'); setFilter(f); }} />
        ))}
      </ScrollView>

      <View onLayout={(e) => { headingY.current = e.nativeEvent.layout.y; }} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 22, marginTop: 22, marginBottom: 12 }}>
        <Text style={{ color: C.text, fontSize: 22, fontWeight: '700' }}>
          {quick === 'pending' ? 'Waiting to sync' : quick === 'critical' ? 'Critical records' : 'Records'}
        </Text>
        <Text style={{ color: C.muted, fontSize: 12 }}>{records.length} shown · {sortLabel}</Text>
      </View>
      {quick !== 'all' && (
        <Pressable
          onPress={() => setQuick('all')}
          style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginHorizontal: 20, marginBottom: 12, borderRadius: 16, backgroundColor: tint(STAT[quick].bg, '33') }}
        >
          <Ionicons name="close-circle" size={20} color={STAT[quick].bg} />
          <Text style={{ color: C.text, fontWeight: '700' }}>Clear filter</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        ref={listRef}
        data={records}
        keyExtractor={(i) => i.id}
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: 20 }}>
            <RecordRow item={item} onPress={() => onOpen(item.id)} />
          </View>
        )}
        ListEmptyComponent={<Empty icon="file-tray-outline" text={emptyText} />}
        contentContainerStyle={{ paddingBottom: 90 }}
        showsVerticalScrollIndicator={false}
      />
      <Pressable
        onPress={onAdd}
        style={{ position: 'absolute', right: 20, bottom: 12, width: 64, height: 64, borderRadius: 22, backgroundColor: C.purple, alignItems: 'center', justifyContent: 'center', elevation: 6 }}
      >
        <Ionicons name="add" size={30} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}

/* ------------------------------ ADD / EDIT FORM ------------------------------ */

export function FormScreen({ initial, onSave, onBack }) {
  const C = useC();
  const editing = !!initial;
  const [title, setTitle] = useState(initial?.title || '');
  const [body, setBody] = useState(initial?.body || '');
  const [location, setLocation] = useState(initial?.location || '');
  const [priority, setPriority] = useState(initial?.priority || 'Medium');
  const [status, setStatus] = useState(initial?.status || 'To do');

  function submit() {
    if (!title.trim()) {
      Alert.alert('Add a title', 'Every record needs a title.');
      return;
    }
    onSave({ title: title.trim(), body: body.trim(), location: location.trim(), priority, status });
  }

  return (
    <View style={{ flex: 1 }}>
      <TopBar title={editing ? 'Edit record' : 'New record'} onBack={onBack} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Field label="Title *" value={title} onChangeText={setTitle} placeholder="What happened?" />
        <Field label="Description" value={body} onChangeText={setBody} placeholder="Add details" multiline />
        <Field label="Location" value={location} onChangeText={setLocation} placeholder="Where?" />

        <Text style={{ color: C.muted, fontSize: 13, fontWeight: '600', marginBottom: 8 }}>Priority</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {PRIORITIES.map((p) => (
            <Chip key={p} label={p} color={PRIORITY_COLOR[p]} active={priority === p} onPress={() => setPriority(p)} />
          ))}
        </View>

        <Text style={{ color: C.muted, fontSize: 13, fontWeight: '600', marginBottom: 8 }}>Status</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 }}>
          {STATUSES.map((s) => (
            <Chip key={s} label={s} color={STATUS_COLOR[s]} active={status === s} onPress={() => setStatus(s)} />
          ))}
        </View>

        <Pressable onPress={submit} style={{ backgroundColor: C.purple, borderRadius: 18, padding: 17, alignItems: 'center' }}>
          <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 16 }}>{editing ? 'Save changes' : 'Save record'}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

/* --------------------------------- DETAIL --------------------------------- */

function InfoRow({ label, value }) {
  const C = useC();
  return (
    <View style={{ marginTop: 16 }}>
      <Text style={{ color: C.text, fontSize: 15, fontWeight: '700' }}>{label}</Text>
      <Text style={{ color: C.muted, fontSize: 13, marginTop: 3 }}>{value}</Text>
    </View>
  );
}

export function DetailScreen({ item, onBack, onEdit, onHistory, onDelete }) {
  const C = useC();
  if (!item) return <TopBar title="Record" onBack={onBack} />;
  const c = parseContent(item);
  const pc = PRIORITY_COLOR[c.priority] || PRIORITY_COLOR.Medium;
  const sc = STATUS_COLOR[c.status] || STATUS_COLOR['To do'];
  const pending = Number(item.pending) === 1;

  return (
    <View style={{ flex: 1 }}>
      <TopBar title="Record details" onBack={onBack} right={<IconBtn name="create-outline" onPress={onEdit} />} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
        <View style={{ backgroundColor: C.card, borderRadius: 28, padding: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 60, height: 60, borderRadius: 19, backgroundColor: tint(pc), alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="flag" size={28} color={pc} />
            </View>
            <View style={{ flex: 1, marginLeft: 14 }}>
              <Text style={{ color: C.text, fontSize: 20, fontWeight: '800' }}>{c.title || 'Untitled record'}</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                <Tag label={c.status || 'To do'} color={sc} />
                <Tag label={c.priority || 'Medium'} color={pc} />
              </View>
            </View>
          </View>
          <InfoRow label="Description" value={c.body || 'No description'} />
          <InfoRow label="Location" value={c.location || 'Not specified'} />
          <InfoRow label="Last updated" value={fmt(item.updatedAt)} />
          <InfoRow label="Sync state" value={pending ? 'Waiting to sync' : 'Synced'} />
          <InfoRow label="Record ID" value={String(item.id)} />
        </View>

        <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
          <Pressable onPress={onHistory} style={{ flex: 1, minHeight: 56, backgroundColor: C.card, borderRadius: 18, paddingHorizontal: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
            <Ionicons name="git-branch-outline" size={20} color={C.purple} />
            <Text style={{ color: C.text, fontWeight: '700' }}>Version history</Text>
          </Pressable>
          <Pressable onPress={onDelete} style={{ flex: 1, minHeight: 56, backgroundColor: tint(C.red), borderRadius: 18, paddingHorizontal: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
            <Ionicons name="trash-outline" size={20} color={C.red} />
            <Text style={{ color: C.red, fontWeight: '700' }}>Delete</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

/* ----------------------------- VERSION HISTORY ----------------------------- */

export function HistoryScreen({ item, versions, onRestore, onBack }) {
  const C = useC();
  const now = item ? parseContent(item) : {};
  return (
    <View style={{ flex: 1 }}>
      <TopBar title="Version history" onBack={onBack} />
      <FlatList
        data={versions}
        keyExtractor={(v) => String(v.vid)}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
        ListHeaderComponent={
          <View style={{ backgroundColor: tint(C.purple), borderRadius: 20, padding: 16, marginBottom: 14 }}>
            <Text style={{ color: C.purple, fontWeight: '800' }}>Current version</Text>
            <Text style={{ color: C.text, marginTop: 4, fontSize: 15 }}>{now.title || 'Untitled record'}</Text>
            <Text style={{ color: C.muted, marginTop: 2, fontSize: 12 }}>{item ? fmt(item.updatedAt) : ''}</Text>
          </View>
        }
        ListEmptyComponent={<Empty icon="git-branch-outline" text="No earlier versions yet. Each edit you make is saved here." />}
        renderItem={({ item: v }) => {
          let c = {};
          try { c = JSON.parse(v.content); } catch {}
          return (
            <View style={{ backgroundColor: C.card, borderRadius: 22, padding: 16, marginBottom: 12 }}>
              <Text style={{ color: C.muted, fontSize: 12 }}>{fmt(v.savedAt)}</Text>
              <Text style={{ color: C.text, fontSize: 16, fontWeight: '700', marginTop: 4 }}>{c.title || 'Untitled record'}</Text>
              <Text numberOfLines={2} style={{ color: C.muted, fontSize: 13, marginTop: 4 }}>{c.body || 'No description'}</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
                <Tag label={c.status || 'To do'} color={STATUS_COLOR[c.status] || STATUS_COLOR['To do']} />
                <Tag label={c.priority || 'Medium'} color={PRIORITY_COLOR[c.priority] || PRIORITY_COLOR.Medium} />
              </View>
              <Pressable onPress={() => onRestore(c)} style={{ marginTop: 12, minHeight: 48, alignSelf: 'flex-start', justifyContent: 'center', backgroundColor: tint(C.purple), borderRadius: 16, paddingHorizontal: 20 }}>
                <Text style={{ color: C.purple, fontWeight: '800', fontSize: 14 }}>Restore this version</Text>
              </Pressable>
            </View>
          );
        }}
      />
    </View>
  );
}

/* ------------------------------ RECENTLY DELETED ------------------------------ */

export function TrashScreen({ items, onRestore }) {
  const C = useC();
  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 22, marginTop: 16, marginBottom: 12 }}>
        <Text style={{ color: C.text, fontSize: 22, fontWeight: '700' }}>Recently deleted</Text>
        <Text style={{ color: C.muted, fontSize: 13, marginTop: 4 }}>Restore a record to bring it back on every device.</Text>
      </View>
      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30 }}
        ListEmptyComponent={<Empty icon="trash-outline" text="Nothing deleted. Records you delete will wait here." />}
        renderItem={({ item }) => (
          <RecordRow
            item={item}
            right={
              <Pressable onPress={() => onRestore(item.id)} style={{ minHeight: 48, minWidth: 84, alignItems: 'center', justifyContent: 'center', backgroundColor: tint(C.purple), borderRadius: 16, paddingHorizontal: 16 }}>
                <Text style={{ color: C.purple, fontWeight: '800', fontSize: 14 }}>Restore</Text>
              </Pressable>
            }
          />
        )}
      />
    </View>
  );
}

/* --------------------------------- SCAN QR --------------------------------- */

export function ScanScreen({ onFound, onBack }) {
  const C = useC();
  const [perm, requestPerm] = useCameraPermissions();
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState('Point the camera at the QR code shown on the PC Hub.');

  function handle({ data }) {
    const m = String(data).match(/(\d{1,3}(?:\.\d{1,3}){3})/);
    if (!m) {
      setMsg('That QR code has no hub address. Try the one on the PC Hub screen.');
      return;
    }
    setDone(true);
    onFound(m[1]);
  }

  return (
    <View style={{ flex: 1 }}>
      <TopBar title="Scan hub QR" onBack={onBack} />
      {!perm ? null : !perm.granted ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 }}>
          <Ionicons name="camera-outline" size={48} color={C.muted} />
          <Text style={{ color: C.muted, textAlign: 'center', marginVertical: 14 }}>
            SyncNest needs the camera to read the hub's QR code.
          </Text>
          <Pressable onPress={requestPerm} style={{ minHeight: 52, justifyContent: 'center', backgroundColor: C.purple, borderRadius: 16, paddingHorizontal: 28 }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 15 }}>Allow camera</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ flex: 1, marginHorizontal: 20, marginBottom: 30, borderRadius: 28, overflow: 'hidden' }}>
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={done ? undefined : handle}
          />
          <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.65)', padding: 18 }}>
            <Text style={{ color: '#FFFFFF', textAlign: 'center' }}>{msg}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

/* --------------------------------- SETTINGS --------------------------------- */

function Group({ title, children }) {
  const C = useC();
  return (
    <View style={{ marginBottom: 20 }}>
      <Text style={{ color: C.muted, fontSize: 13, fontWeight: '600', marginBottom: 8, marginLeft: 4 }}>{title}</Text>
      <View style={{ backgroundColor: C.card, borderRadius: 24, padding: 16 }}>{children}</View>
    </View>
  );
}

export function SettingsScreen({ themeMode, setThemeMode, deviceName, setDeviceName, deviceId, pcIp, setPcIp, transport, setTransport, onScan }) {
  const C = useC();
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
      <Text style={{ color: C.text, fontSize: 22, fontWeight: '700', marginBottom: 16, marginLeft: 2 }}>Settings</Text>

      <Group title="Appearance">
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => (
            <Chip key={k} label={l} active={themeMode === k} onPress={() => setThemeMode(k)} />
          ))}
        </View>
      </Group>

      <Group title="This device">
        <Field label="Device name" value={deviceName} onChangeText={setDeviceName} placeholder="My phone" />
        <Text style={{ color: C.muted, fontSize: 13 }}>Device ID</Text>
        <Text selectable style={{ color: C.teal, fontSize: 14, marginTop: 4 }}>{deviceId}</Text>
      </Group>

      <Group title="Connection">
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
          <Chip label="Wi-Fi" active={transport === 'wifi'} onPress={() => setTransport('wifi')} />
          <Chip label="Bluetooth" active={transport === 'ble'} onPress={() => setTransport('ble')} />
        </View>
        {transport === 'wifi' && (
          <>
            <Field label="Hub IP address" value={pcIp} onChangeText={setPcIp} placeholder="192.168.1.8" autoCapitalize="none" autoCorrect={false} keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'decimal-pad'} />
            <Pressable onPress={onScan} style={{ minHeight: 52, backgroundColor: tint(C.purple), borderRadius: 16, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <Ionicons name="qr-code-outline" size={20} color={C.purple} />
              <Text style={{ color: C.purple, fontWeight: '700' }}>Scan hub QR code</Text>
            </Pressable>
          </>
        )}
        {transport === 'ble' && (
          <Text style={{ color: C.muted, fontSize: 13, lineHeight: 19 }}>
            SyncNest will look for a nearby PC Hub over Bluetooth when you tap Sync now.
          </Text>
        )}
      </Group>

      <Group title="About">
        <Text style={{ color: C.text, fontWeight: '700' }}>SyncNest</Text>
        <Text style={{ color: C.muted, fontSize: 13, marginTop: 4 }}>Offline-first field records that sync when you are near the hub. Built by team byteX.</Text>
      </Group>
    </ScrollView>
  );
}
