import { View, Text, Pressable, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useC, parseContent, PRIORITY_COLOR, STATUS_COLOR, tint } from './theme';

export function fmt(v) {
  const d = new Date(v);
  if (isNaN(d)) return '';
  return (
    d.toLocaleDateString([], { day: 'numeric', month: 'short' }) +
    ', ' +
    d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );
}

export function Tag({ label, color }) {
  return (
    <Text
      style={{
        color,
        backgroundColor: tint(color),
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        fontSize: 11,
        fontWeight: '700',
        overflow: 'hidden',
      }}
    >
      {label}
    </Text>
  );
}

export function Chip({ label, active, onPress, color }) {
  const C = useC();
  const accent = color || C.purple;
  return (
    <Pressable
      onPress={onPress}
      style={{
        minHeight: 48,
        justifyContent: 'center',
        paddingHorizontal: 20,
        borderRadius: 24,
        backgroundColor: active ? tint(accent, '33') : C.card,
        borderWidth: 1,
        borderColor: active ? accent : C.border,
      }}
    >
      <Text style={{ color: active ? accent : C.muted, fontWeight: '700', fontSize: 14 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function IconBtn({ name, onPress, color, bg, size = 22 }) {
  const C = useC();
  return (
    <Pressable
      onPress={onPress}
      style={{
        width: 48,
        height: 48,
        borderRadius: 16,
        backgroundColor: bg || C.card,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={name} size={size} color={color || C.text} />
    </Pressable>
  );
}

export function TopBar({ title, onBack, right }) {
  const C = useC();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 52,
        paddingBottom: 14,
      }}
    >
      <IconBtn name="chevron-back" onPress={onBack} />
      <Text style={{ color: C.text, fontSize: 18, fontWeight: '700' }}>{title}</Text>
      <View style={{ width: 48 }}>{right}</View>
    </View>
  );
}

export function Field({ label, ...props }) {
  const C = useC();
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: C.muted, fontSize: 13, fontWeight: '600', marginBottom: 7 }}>
        {label}
      </Text>
      <TextInput
        placeholderTextColor={C.muted}
        {...props}
        style={[
          {
            backgroundColor: C.input,
            color: C.text,
            borderWidth: 1,
            borderColor: C.border,
            borderRadius: 14,
            paddingHorizontal: 14,
            paddingVertical: 13,
            fontSize: 15,
          },
          props.multiline && { height: 100, textAlignVertical: 'top' },
        ]}
      />
    </View>
  );
}

export function Empty({ icon, text }) {
  const C = useC();
  return (
    <View style={{ alignItems: 'center', marginTop: 60, paddingHorizontal: 40 }}>
      <Ionicons name={icon} size={44} color={C.muted} />
      <Text style={{ color: C.muted, textAlign: 'center', marginTop: 12, fontSize: 14, lineHeight: 20 }}>
        {text}
      </Text>
    </View>
  );
}

// One record in a list: priority icon, title, place and time, status, sync state.
export function RecordRow({ item, onPress, right }) {
  const C = useC();
  const c = parseContent(item);
  const pc = PRIORITY_COLOR[c.priority] || PRIORITY_COLOR.Medium;
  const sc = STATUS_COLOR[c.status] || STATUS_COLOR['To do'];
  const pending = Number(item.pending) === 1;

  return (
    <Pressable
      onPress={onPress}
      style={{
        backgroundColor: C.card,
        borderRadius: 24,
        padding: 14,
        marginBottom: 12,
        flexDirection: 'row',
        alignItems: 'center',
      }}
    >
      <View
        style={{
          width: 54,
          height: 54,
          borderRadius: 17,
          backgroundColor: tint(pc),
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name="flag" size={24} color={pc} />
      </View>

      <View style={{ flex: 1, marginLeft: 14 }}>
        <Text numberOfLines={1} style={{ color: C.text, fontSize: 16, fontWeight: '700' }}>
          {c.title || 'Untitled record'}
        </Text>
        <Text numberOfLines={1} style={{ color: C.muted, fontSize: 12, marginTop: 3 }}>
          {c.location || 'No location'} · {fmt(item.updatedAt)}
        </Text>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, alignItems: 'center' }}>
          <Tag label={c.status || 'To do'} color={sc} />
          <Tag label={c.priority || 'Medium'} color={pc} />
        </View>
      </View>

      {right || (
        <Ionicons
          name={pending ? 'time' : 'checkmark-circle'}
          size={22}
          color={pending ? C.amber : C.green}
        />
      )}
    </Pressable>
  );
}
