import { useEffect, useMemo, useState } from 'react';
import {
  View, Text, Pressable, Alert, ActivityIndicator, BackHandler, Modal, useColorScheme,
  TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import {
  initDb, getDeviceId, getLastSeq, getAllRecords, getPendingRecords,
  saveRecordLocally, markSynced, applyServerResponse,
  // new helpers: paste db_additions.js into your db.js
  updateRecordLocally, setRecordDeleted, getVersions,
} from './db';
// import { bleSync } from './ble';   // uncomment when ble.js exists (see Bluetooth step)

import { palettes, ThemeContext, parseContent, tint, priorityRank } from './theme';
import { fmt } from './ui';
import {
  HomeScreen, FormScreen, DetailScreen, HistoryScreen, TrashScreen, ScanScreen, SettingsScreen,
} from './screens';

const DEFAULT_PC_IP = '192.168.1.8';
const SERVER_PORT = 3000;

const SORTS = {
  newest: { label: 'Newest first', fn: (a, b) => ts(b) - ts(a) },
  oldest: { label: 'Oldest first', fn: (a, b) => ts(a) - ts(b) },
  priority: {
    label: 'Priority: Critical first',
    fn: (a, b) =>
      priorityRank(parseContent(a).priority) - priorityRank(parseContent(b).priority) || ts(b) - ts(a),
  },
  priorityLow: {
    label: 'Priority: Low first',
    fn: (a, b) =>
      priorityRank(parseContent(b).priority) - priorityRank(parseContent(a).priority) || ts(b) - ts(a),
  },
  title: {
    label: 'Title A to Z',
    fn: (a, b) => (parseContent(a).title || '').localeCompare(parseContent(b).title || ''),
  },
};
const ts = (r) => new Date(r.updatedAt).getTime() || 0;

export default function App() {
  const system = useColorScheme();
  const [themeMode, setThemeMode] = useState('system');
  const scheme = themeMode === 'system' ? system || 'dark' : themeMode;
  const C = palettes[scheme];

  // data
  const [cards, setCards] = useState([]);
  const [deviceId, setDeviceId] = useState('Loading...');
  const [deviceName, setDeviceName] = useState('My Phone');
  const [lastSeq, setLastSeq] = useState(0);
  const [versions, setVersions] = useState([]);

  // connection
  const [pcIp, setPcIp] = useState(DEFAULT_PC_IP);
  const [transport, setTransport] = useState('wifi'); // 'wifi' | 'ble'
  const [connected, setConnected] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState(null);

  // ui
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [sortKey, setSortKey] = useState('newest');
  const [sortOpen, setSortOpen] = useState(false);
  const [quick, setQuick] = useState('all'); // 'all' | 'pending' | 'critical'
  const [hubOpen, setHubOpen] = useState(false);
  const [ipDraft, setIpDraft] = useState('');

  // navigation: a simple stack, no extra library needed
  const [stack, setStack] = useState([{ name: 'home' }]);
  const route = stack[stack.length - 1];
  const push = (name, params = {}) => setStack((s) => [...s, { name, params }]);
  const pop = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  const goTab = (name) => setStack([{ name }]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) { pop(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [stack.length]);

  // ---------- startup ----------
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const id = await initDb();
        const records = await getAllRecords();
        const seq = await getLastSeq();
        if (mounted) { setDeviceId(id); setCards(records); setLastSeq(seq); }
      } catch (e) {
        console.log('Database initialization error:', e);
        Alert.alert('Database error', 'Could not start local storage.');
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  async function refreshCards() {
    try {
      setCards(await getAllRecords());
      setLastSeq(await getLastSeq());
    } catch (e) { console.log('Refresh error:', e); }
  }

  function showToast(m) {
    setToast(m);
    setTimeout(() => setToast(''), 3000);
  }

  // ---------- derived data ----------
  const active = cards.filter((r) => Number(r.deleted) === 0);
  const trashed = cards.filter((r) => Number(r.deleted) === 1);

  const stats = useMemo(() => {
    const st = (s) => active.filter((r) => parseContent(r).status === s).length;
    return {
      total: active.length,
      pending: active.filter((r) => Number(r.pending) === 1).length,
      critical: active.filter((r) => priorityRank(parseContent(r).priority) === 0).length,
      done: st('Done'),
      doing: st('Doing'),
    };
  }, [cards]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return active
      .filter((r) => filter === 'All' || parseContent(r).status === filter)
      .filter((r) => quick !== 'pending' || Number(r.pending) === 1)
      .filter((r) => quick !== 'critical' || priorityRank(parseContent(r).priority) === 0)
      .filter((r) => {
        if (!q) return true;
        const c = parseContent(r);
        return [c.title, c.body, c.location].some((x) => (x || '').toLowerCase().includes(q));
      })
      .sort(SORTS[sortKey].fn);
  }, [cards, query, filter, quick, sortKey]);

  const current = cards.find((r) => r.id === route.params?.id);

  // ---------- actions ----------
  async function handleSave(values, id) {
    try {
      if (id) await updateRecordLocally(id, values);
      else await saveRecordLocally(values.title, values.body, values.priority, values.location, values.status);
      await refreshCards();
      pop();
      showToast(id ? 'Changes saved · Waiting to sync' : 'Record saved · Waiting to sync');
    } catch (e) {
      console.log('Save error:', e);
      Alert.alert('Could not save', 'Something went wrong while saving. Try again.');
    }
  }

  function handleDelete(id) {
    Alert.alert('Delete this record?', 'You can restore it from Recently deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await setRecordDeleted(id, true);
            await refreshCards();
            goTab('home');
            showToast('Moved to Recently deleted');
          } catch (e) { Alert.alert('Could not delete', String(e.message || e)); }
        },
      },
    ]);
  }

  async function handleRestore(id) {
    try {
      await setRecordDeleted(id, false);
      await refreshCards();
      showToast('Record restored');
    } catch (e) { Alert.alert('Could not restore', String(e.message || e)); }
  }

  async function handleRestoreVersion(content) {
    try {
      await updateRecordLocally(route.params.id, content);
      await refreshCards();
      pop();
      showToast('Earlier version restored');
    } catch (e) { Alert.alert('Could not restore', String(e.message || e)); }
  }

  useEffect(() => {
    if (route.name !== 'history') return;
    getVersions(route.params.id).then(setVersions).catch(() => setVersions([]));
  }, [route.name, route.params?.id]);

  // ---------- sync (same logic as before, now with a transport switch) ----------
  async function syncNow() {
    if (syncing) return;
    setSyncing(true);
    let lastUrl = '';
    try {
      const changes = await getPendingRecords();
      const currentSeq = await getLastSeq();
      const payload = { deviceId: getDeviceId(), lastSeq: currentSeq, changes };

      let result;
      if (transport === 'ble') {
        // result = await bleSync(payload);
        throw new Error('Bluetooth sync is not wired up yet');
      } else {
        const url = `http://${pcIp.trim()}:${SERVER_PORT}/sync`;
        lastUrl = url;
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 8000);
        let response;
        try {
          response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: ctrl.signal,
          });
        } finally {
          clearTimeout(timer);
        }
        if (!response.ok) throw new Error(`Server returned HTTP ${response.status}`);
        const raw = await response.text();
        try {
          result = JSON.parse(raw);
        } catch {
          throw new Error(`Reply was not JSON: ${raw.slice(0, 80)}`);
        }
      }

      if (typeof result.newSeq !== 'number' || !Array.isArray(result.changes)) {
        throw new Error('Invalid sync response from PC Hub');
      }

      await markSynced(changes.map((r) => r.id));
      await applyServerResponse(result.newSeq, result.changes);
      await refreshCards();

      setConnected(true);
      setLastSynced(new Date());
      showToast(changes.length > 0 ? `Synced · ${changes.length} sent` : 'Synced · Everything is up to date');
    } catch (e) {
      console.log('Sync error:', e);
      setConnected(false);
      const reason = e?.name === 'AbortError' ? 'Timed out after 8 seconds' : String(e?.message || e);
      Alert.alert(
        'Sync failed',
        transport === 'ble'
          ? `Could not reach the PC Hub over Bluetooth.\n\n${reason}`
          : `Tried: ${lastUrl}\n\n${reason}`
      );
    } finally {
      setSyncing(false);
    }
  }

  // ---------- loading ----------
  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={C.purple} />
        <Text style={{ color: C.muted, marginTop: 14 }}>Starting SyncNest...</Text>
      </View>
    );
  }

  // ---------- pages ----------
  const mainTabs = ['home', 'trash', 'settings'];
  const isMain = mainTabs.includes(route.name);

  let page = null;
  if (route.name === 'home') {
    page = (
      <HomeScreen
        records={visible} stats={stats} query={query} setQuery={setQuery}
        filter={filter} setFilter={setFilter} quick={quick} setQuick={setQuick}
        sortLabel={SORTS[sortKey].label}
        onSort={() => setSortOpen(true)}
        onOpen={(id) => push('detail', { id })}
        onAdd={() => push('form')}
      />
    );
  } else if (route.name === 'trash') {
    page = <TrashScreen items={trashed} onRestore={handleRestore} />;
  } else if (route.name === 'settings') {
    page = (
      <SettingsScreen
        themeMode={themeMode} setThemeMode={setThemeMode}
        deviceName={deviceName} setDeviceName={setDeviceName} deviceId={deviceId}
        pcIp={pcIp} setPcIp={setPcIp} transport={transport} setTransport={setTransport}
        onScan={() => push('scan')}
      />
    );
  } else if (route.name === 'form') {
    page = (
      <FormScreen
        initial={route.params?.id && current ? parseContent(current) : null}
        onSave={(v) => handleSave(v, route.params?.id)}
        onBack={pop}
      />
    );
  } else if (route.name === 'detail') {
    page = (
      <DetailScreen
        item={current} onBack={pop}
        onEdit={() => push('form', { id: current.id })}
        onHistory={() => push('history', { id: current.id })}
        onDelete={() => handleDelete(current.id)}
      />
    );
  } else if (route.name === 'history') {
    page = <HistoryScreen item={current} versions={versions} onRestore={handleRestoreVersion} onBack={pop} />;
  } else if (route.name === 'scan') {
    page = (
      <ScanScreen
        onBack={pop}
        onFound={(ip) => { setPcIp(ip); setTransport('wifi'); pop(); showToast(`Hub found at ${ip}`); }}
      />
    );
  }

  const tabs = [
    { key: 'home', icon: 'home', label: 'Home', onPress: () => goTab('home') },
    { key: 'scan', icon: 'qr-code', label: 'Scan', onPress: () => push('scan') },
    { key: 'trash', icon: 'trash', label: 'Deleted', onPress: () => goTab('trash') },
    { key: 'settings', icon: 'settings', label: 'Settings', onPress: () => goTab('settings') },
  ];

  return (
    <ThemeContext.Provider value={C}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />

        {/* TOP: device name and ID */}
        {isMain && (
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 52 }}>
            <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: tint(C.purple), alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: C.purple, fontSize: 20, fontWeight: '800' }}>
                {(deviceName.trim()[0] || 'D').toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text numberOfLines={1} style={{ color: C.text, fontSize: 17, fontWeight: '700' }}>{deviceName}</Text>
              <Text numberOfLines={1} style={{ color: C.teal, fontSize: 12, marginTop: 2 }}>{deviceId}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: C.card, paddingHorizontal: 13, paddingVertical: 10, borderRadius: 16 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: connected ? C.green : C.amber }} />
              <Text style={{ color: C.text, fontSize: 12, fontWeight: '600' }}>{connected ? 'Connected' : 'Offline'}</Text>
            </View>
          </View>
        )}

        <View style={{ flex: 1 }}>{page}</View>

        {/* BOTTOM: SyncNest status, then tab bar */}
        {isMain && (
          <View>
            {toast !== '' && (
              <View style={{ alignSelf: 'center', backgroundColor: C.purple, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10, marginBottom: 8 }}>
                <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 13 }}>{toast}</Text>
              </View>
            )}
            <View style={{ marginHorizontal: 16, backgroundColor: C.card, borderRadius: 24, padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: tint(C.orange), alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={transport === 'ble' ? 'bluetooth' : 'wifi'} size={22} color={C.orange} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ color: C.text, fontWeight: '700', fontSize: 15 }}>SyncNest</Text>
                <Text style={{ color: C.muted, fontSize: 12, marginTop: 2 }}>
                  {stats.pending} waiting · Seq {lastSeq} · {lastSynced ? `Last ${fmt(lastSynced)}` : 'Not synced yet'}
                </Text>
              </View>
              <Pressable
                onPress={syncNow}
                disabled={syncing}
                style={{ backgroundColor: C.purple, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 13, minWidth: 96, alignItems: 'center', opacity: syncing ? 0.7 : 1 }}
              >
                {syncing ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Sync now</Text>}
              </Pressable>
              </View>

              {transport === 'wifi' ? (
                <Pressable
                  onPress={() => { setIpDraft(pcIp); setHubOpen(true); }}
                  style={{ minHeight: 48, marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.card2, borderRadius: 16, paddingHorizontal: 14 }}
                >
                  <Text style={{ color: C.muted, fontSize: 13 }}>Hub address</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={{ color: C.text, fontWeight: '700', fontSize: 15 }}>{pcIp}</Text>
                    <Ionicons name="create-outline" size={18} color={C.purple} />
                  </View>
                </Pressable>
              ) : (
                <View style={{ minHeight: 48, marginTop: 10, justifyContent: 'center', backgroundColor: C.card2, borderRadius: 16, paddingHorizontal: 14 }}>
                  <Text style={{ color: C.muted, fontSize: 13 }}>Looking for the hub over Bluetooth</Text>
                </View>
              )}
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-around', paddingTop: 10, paddingBottom: 26 }}>
              {tabs.map((t) => {
                const on = route.name === t.key;
                return (
                  <Pressable key={t.key} onPress={t.onPress} style={{ alignItems: 'center', justifyContent: 'center', minHeight: 52, width: 80 }}>
                    <Ionicons name={on ? t.icon : `${t.icon}-outline`} size={24} color={on ? C.purple : C.muted} />
                    <Text style={{ color: on ? C.purple : C.muted, fontSize: 11, fontWeight: '600', marginTop: 3 }}>{t.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {/* toast on sub-pages */}
        {!isMain && toast !== '' && (
          <View style={{ position: 'absolute', bottom: 40, alignSelf: 'center', backgroundColor: C.purple, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10 }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 13 }}>{toast}</Text>
          </View>
        )}

        {/* HUB ADDRESS SHEET */}
        <Modal visible={hubOpen} transparent animationType="slide" onRequestClose={() => setHubOpen(false)}>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }} onPress={() => setHubOpen(false)}>
              <Pressable onPress={() => {}} style={{ backgroundColor: C.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 34 }}>
                <Text style={{ color: C.text, fontSize: 18, fontWeight: '700' }}>Hub address</Text>
                <Text style={{ color: C.muted, fontSize: 13, marginTop: 4, marginBottom: 14 }}>
                  Type the PC's IP address, for example 192.168.1.8
                </Text>
                <TextInput
                  value={ipDraft}
                  onChangeText={setIpDraft}
                  autoFocus
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="192.168.1.8"
                  placeholderTextColor={C.muted}
                  keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'decimal-pad'}
                  style={{ minHeight: 56, backgroundColor: C.input, color: C.text, borderWidth: 1, borderColor: C.border, borderRadius: 16, paddingHorizontal: 16, fontSize: 18 }}
                />
                <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
                  <Pressable
                    onPress={() => { setHubOpen(false); push('scan'); }}
                    style={{ flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: tint(C.purple), borderRadius: 16 }}
                  >
                    <Ionicons name="qr-code-outline" size={20} color={C.purple} />
                    <Text style={{ color: C.purple, fontWeight: '800' }}>Scan QR</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      const ip = ipDraft.trim();
                      if (!ip) { Alert.alert('Enter an address', 'Type the hub IP, like 192.168.1.8'); return; }
                      setPcIp(ip); setTransport('wifi'); setHubOpen(false); showToast(`Hub set to ${ip}`);
                    }}
                    style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: C.purple, borderRadius: 16 }}
                  >
                    <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 15 }}>Save</Text>
                  </Pressable>
                </View>
              </Pressable>
            </Pressable>
          </KeyboardAvoidingView>
        </Modal>

        {/* SORT SHEET */}
        <Modal visible={sortOpen} transparent animationType="slide" onRequestClose={() => setSortOpen(false)}>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }} onPress={() => setSortOpen(false)}>
            <View style={{ backgroundColor: C.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 34 }}>
              <Text style={{ color: C.text, fontSize: 18, fontWeight: '700', marginBottom: 12 }}>Sort records</Text>
              {Object.entries(SORTS).map(([key, s]) => (
                <Pressable
                  key={key}
                  onPress={() => { setSortKey(key); setSortOpen(false); }}
                  style={{ minHeight: 56, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <Text style={{ color: sortKey === key ? C.purple : C.text, fontSize: 16, fontWeight: sortKey === key ? '700' : '500' }}>{s.label}</Text>
                  {sortKey === key && <Ionicons name="checkmark" size={20} color={C.purple} />}
                </Pressable>
              ))}
            </View>
          </Pressable>
        </Modal>
      </View>
    </ThemeContext.Provider>
  );
}
