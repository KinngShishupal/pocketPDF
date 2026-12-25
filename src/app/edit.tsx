import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { BusyOverlay } from '@/components/busy-overlay';
import { DocThumb } from '@/components/doc-row';
import { LibraryPicker } from '@/components/library-picker';
import { PageEditor } from '@/components/page-editor';
import { PageThumb } from '@/components/page-thumb';
import { SortableGrid } from '@/components/sortable-grid';
import { Footer, GhostButton, IconBadge, PrimaryButton, Screen, SectionLabel, ToolHeader, Txt, tap } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { applyEdits, readPages, uid, type Ann, type EditPage, type PageCrop } from '@/lib/edit';
import { formatBytes, formatDate } from '@/lib/fs';
import { t, tn } from '@/lib/i18n';
import { getDoc, saveDoc, useDocs } from '@/lib/library';
import { usePdfRenderer } from '@/lib/pdf-renderer';
import { fromDoc, pickPdfs, type PickedFile } from '@/lib/pickers';
import { TOOLS, type IconName } from '@/lib/tools';
import { useTask } from '@/lib/use-task';

const tool = TOOLS.edit;
const COLS = 3;
const GAP = 10;

type Changes = { edits: number; cropped: number; rotated: number; structure: boolean; total: number };

function countChanges(pages: EditPage[], initial: EditPage[]): Changes {
  const edits = pages.reduce((n, p) => n + p.anns.length, 0);
  const cropped = pages.filter((p) => p.crop).length;
  const rotated = pages.filter((p) => p.rotate !== 0).length;
  const structure = pages.map((p) => p.key).join('|') !== initial.map((p) => p.key).join('|');
  return { edits, cropped, rotated, structure, total: edits + cropped + rotated + (structure ? 1 : 0) };
}

export default function Edit() {
  const { docId } = useLocalSearchParams<{ docId?: string }>();
  const { width } = useWindowDimensions();
  const { status, load, render, text, view } = usePdfRenderer();
  const task = useTask();

  const [file, setFile] = useState<PickedFile | null>(() => {
    const d = getDoc(docId);
    return d ? fromDoc(d) : null;
  });
  const [initial, setInitial] = useState<EditPage[]>([]);
  const [pages, setPages] = useState<EditPage[]>([]);
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const [dragging, setDragging] = useState(false);
  const [editing, setEditing] = useState<{ key: string; image?: string } | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);

  useEffect(() => {
    if (!file) return;
    let alive = true;
    const renderThumbs = async () => {
      try {
        const count = await load(file.uri);
        for (let i = 0; i < count && alive; i++) {
          const img = await render(i, 360);
          if (alive) setThumbs((t) => ({ ...t, [i]: img }));
        }
      } catch {
        // Previews are optional; the grid falls back to blank pages.
      }
    };
    readPages(file.uri)
      .then((read) => {
        if (!alive) return;
        setInitial(read);
        setPages(read);
        renderThumbs();
      })
      .catch((e: Error) => {
        if (!alive) return;
        Alert.alert(t('Cannot open PDF'), e.message);
        setFile(null);
      });
    return () => {
      alive = false;
    };
  }, [file, load, render]);

  const changes = countChanges(pages, initial);
  const cellW = (width - S.lg * 2 - GAP * (COLS - 1)) / COLS;
  const cellH = cellW * 1.38;
  const editingIndex = editing ? pages.findIndex((p) => p.key === editing.key) : -1;
  const current = editingIndex >= 0 ? pages[editingIndex] : null;
  const editingSrc = current ? current.src : null;
  // Stable per page, so the editor detects text once.
  const loadText = useMemo(
    () => (editingSrc !== null && status !== 'failed' ? () => text(editingSrc) : undefined),
    [editingSrc, status, text],
  );

  /** Swaps in a new file, asking first if that would throw away unsaved changes. */
  const chooseFile = (next: PickedFile | null) => {
    const swap = () => {
      setPages([]);
      setInitial([]);
      setThumbs({});
      setFile(next);
    };
    if (!changes.total) return swap();
    Alert.alert(t('Discard your changes?'), t('Your edits to this PDF haven’t been saved yet.'), [
      { text: t('Keep editing'), style: 'cancel' },
      { text: t('Discard'), style: 'destructive', onPress: swap },
    ]);
  };

  const fromDevice = async () => {
    const [picked] = await pickPdfs(false);
    if (picked) chooseFile(picked);
  };

  const discardAll = () =>
    Alert.alert(t('Discard all changes?'), t('The pages go back to how they are in the original PDF.'), [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Discard'), style: 'destructive', onPress: () => setPages(initial) },
    ]);

  /** Opens a page full-screen, upgrading its preview to a sharp render. */
  const openPage = (page: EditPage) => {
    const preview = page.src !== null ? thumbs[page.src] : undefined;
    setEditing({ key: page.key, image: preview });
    if (page.src !== null && status !== 'failed') {
      render(page.src, 1400)
        .then((img) => setEditing((e) => (e && e.key === page.key ? { ...e, image: img } : e)))
        .catch(() => {});
    }
  };

  const insertAfter = (key: string, page: EditPage) =>
    setPages((ps) => {
      const i = ps.findIndex((p) => p.key === key);
      return [...ps.slice(0, i + 1), page, ...ps.slice(i + 1)];
    });

  const pageActions = (page: EditPage, index: number) => ({
    onChange: (anns: Ann[]) => setPages((ps) => ps.map((p) => (p.key === page.key ? { ...p, anns } : p))),
    onNavigate: (dir: -1 | 1) => {
      const next = pages[index + dir];
      if (next) openPage(next);
    },
    onRotate: (delta: number) =>
      setPages((ps) => ps.map((p) => (p.key === page.key ? { ...p, rotate: (p.rotate + delta + 360) % 360 } : p))),
    onCrop: (crop: PageCrop | undefined) => setPages((ps) => ps.map((p) => (p.key === page.key ? { ...p, crop } : p))),
    onDuplicate: () => {
      const copy: EditPage = { ...page, key: uid(), anns: page.anns.map((a) => ({ ...a, id: uid() })) };
      insertAfter(page.key, copy);
      openPage(copy);
    },
    onInsertBlank: () => {
      const blank: EditPage = { key: uid(), src: null, base: 0, rotate: 0, box: page.box, anns: [] };
      insertAfter(page.key, blank);
      openPage(blank);
    },
    onDelete: () => {
      if (pages.length <= 1) {
        Alert.alert(t('Keep at least one page'), t('A PDF needs at least one page.'));
        return;
      }
      Alert.alert(t('Delete page {n}?', { n: index + 1 }), t('You can still discard all changes by leaving without saving.'), [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Delete'),
          style: 'destructive',
          onPress: () => {
            const neighbour = pages[index + 1] ?? pages[index - 1];
            setPages((ps) => ps.filter((p) => p.key !== page.key));
            if (neighbour) openPage(neighbour);
            else setEditing(null);
          },
        },
      ]);
    },
  });

  const save = async () => {
    if (!file) return;
    const doc = await task.run(t('Saving your edits'), async () => {
      const res = await applyEdits(file.uri, pages);
      return saveDoc({ name: `${file.name} (edited)`, source: 'edit', pages: res.pages, bytes: res.bytes });
    });
    if (doc) {
      const parts = [
        changes.edits && tn(changes.edits, '{n} edit', '{n} edits'),
        changes.cropped && t('{n} cropped', { n: changes.cropped }),
        changes.rotated && t('{n} rotated', { n: changes.rotated }),
      ].filter(Boolean);
      router.replace({
        pathname: '/result',
        params: { id: doc.id, note: parts.length ? t('{changes} across {n} pages.', { changes: parts.join(' · '), n: pages.length }) : t('Page changes applied.') },
      });
    }
  };

  const loading = !!file && pages.length === 0;

  return (
    <Screen glow={tool.colors[0]} glow2={tool.colors[1]}>
      {view}
      <ToolHeader title={t('Edit PDF')} subtitle={t('Edit text, annotate, crop, rotate & reorder')} icon={tool.icon} colors={tool.colors} />

      {!file ? (
        <StartScreen onDevice={fromDevice} onLibrary={() => setLibraryOpen(true)} onPick={(d) => chooseFile(d)} />
      ) : (
        <ScrollView scrollEnabled={!dragging} contentContainerStyle={{ paddingHorizontal: S.lg, paddingBottom: 150 }}>
          <DocBar file={file} pages={pages.length} onChange={fromDevice} onLibrary={() => setLibraryOpen(true)} />

          {loading ? (
            <View style={styles.loading}>
              <ActivityIndicator color={tool.colors[1]} />
              <Txt variant="caption">{t('Reading pages…')}</Txt>
            </View>
          ) : (
            <Animated.View entering={FadeIn}>
              <ChangesStrip changes={changes} onDiscard={discardAll} />

              {status === 'failed' && (
                <View style={styles.offline}>
                  <Ionicons name="cloud-offline-outline" size={16} color={C.sub} />
                  <Txt variant="caption" style={{ flex: 1 }}>
                    {t('Page previews need an internet connection. You can still edit; changes are placed exactly.')}
                  </Txt>
                </View>
              )}

              <View style={styles.hintRow}>
                <Hint icon="hand-left-outline" text={t('Tap a page to edit')} />
                {pages.length > 1 && <Hint icon="move-outline" text={t('Hold & drag to reorder')} />}
              </View>

              <SortableGrid
                items={pages}
                keyOf={(p) => p.key}
                cols={COLS}
                cellW={cellW}
                cellH={cellH}
                gap={GAP}
                onDragStateChange={setDragging}
                onTap={(key) => {
                  const page = pages.find((p) => p.key === key);
                  if (!page) return;
                  tap();
                  openPage(page);
                }}
                onReorder={(keys) =>
                  setPages((ps) => {
                    if (keys.join('|') === ps.map((p) => p.key).join('|')) return ps;
                    const byKey = new Map(ps.map((p) => [p.key, p]));
                    return keys.map((k) => byKey.get(k)).filter((p): p is EditPage => !!p);
                  })
                }
                renderItem={(p, i) => (
                  <PageCell
                    page={p}
                    index={i}
                    width={cellW}
                    height={cellH}
                    image={p.src !== null ? thumbs[p.src] : undefined}
                    loading={p.src !== null && status !== 'failed'}
                  />
                )}
              />
            </Animated.View>
          )}
        </ScrollView>
      )}

      {file && (
        <Footer>
          <PrimaryButton
            label={changes.total ? t('Save as new PDF') : t('No changes yet')}
            icon="save-outline"
            colors={tool.colors}
            disabled={!pages.length || !changes.total}
            onPress={save}
          />
        </Footer>
      )}

      <LibraryPicker visible={libraryOpen} onClose={() => setLibraryOpen(false)} onSelect={([d]) => d && chooseFile(fromDoc(d))} />

      {/* One modal for the whole session, so moving between pages doesn't replay the slide-in. */}
      <Modal visible={!!current} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setEditing(null)}>
        {current && (
          <PageEditor
            key={current.key}
            page={current}
            index={editingIndex}
            count={pages.length}
            image={editing?.image}
            colors={tool.colors}
            loadText={loadText}
            onClose={() => setEditing(null)}
            {...pageActions(current, editingIndex)}
          />
        )}
      </Modal>
      <BusyOverlay visible={task.busy} label={task.label} colors={tool.colors} />
    </Screen>
  );
}

// ---------- No file yet ----------

function StartScreen({
  onDevice,
  onLibrary,
  onPick,
}: {
  onDevice: () => void;
  onLibrary: () => void;
  onPick: (file: PickedFile) => void;
}) {
  const docs = useDocs();
  const recent = docs.slice(0, 3);

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: S.lg, paddingBottom: S.xxl }} showsVerticalScrollIndicator={false}>
      <Animated.View entering={FadeInDown.duration(450)}>
        <LinearGradient colors={[tool.colors[0] + '33', tool.colors[1] + '14']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.stack}>
            <View style={[styles.sheet, styles.sheetBack]} />
            <View style={[styles.sheet, styles.sheetMid]} />
            <View style={styles.sheet}>
              <View style={[styles.line, { width: '70%' }]} />
              <View style={[styles.line, { width: '90%', backgroundColor: '#FDE047' }]} />
              <View style={[styles.line, { width: '55%' }]} />
              <View style={[styles.line, { width: '80%' }]} />
              <View style={[styles.pen, { backgroundColor: tool.colors[0] }]}>
                <Ionicons name="pencil" size={14} color="#fff" />
              </View>
            </View>
          </View>
          <Txt variant="h1" style={{ textAlign: 'center' }}>
            {t('Edit any PDF')}
          </Txt>
          <Txt style={{ textAlign: 'center' }}>{t('Change text, mark up, crop and rearrange pages. Your original stays untouched.')}</Txt>
          <View style={{ alignSelf: 'stretch', gap: S.sm, marginTop: S.md }}>
            <PrimaryButton label={t('Choose from device')} icon="folder-open-outline" colors={tool.colors} onPress={onDevice} />
            <GhostButton label={t('Pick from library')} icon="albums-outline" onPress={onLibrary} />
          </View>
        </LinearGradient>
      </Animated.View>

      {recent.length > 0 && (
        <Animated.View entering={FadeInDown.delay(80).duration(450)}>
          <SectionLabel>{t('Recent documents')}</SectionLabel>
          <View style={styles.recentCard}>
            {recent.map((d, i) => (
              <Pressable
                key={d.id}
                onPress={() => {
                  tap();
                  onPick(fromDoc(d));
                }}
                style={({ pressed }) => [styles.recentRow, i > 0 && styles.recentDivider, pressed && { backgroundColor: C.cardHi }]}>
                <DocThumb doc={d} size={40} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="label" numberOfLines={1}>
                    {d.name}
                  </Txt>
                  <Txt variant="caption">
                    {tn(d.pages, '{n} page', '{n} pages')} · {formatBytes(d.size)} · {formatDate(d.createdAt)}
                  </Txt>
                </View>
                <View style={[styles.openPill, { backgroundColor: tool.colors[0] + '26' }]}>
                  <Text style={[styles.openPillText, { color: tool.colors[1] }]}>{t('Edit')}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </Animated.View>
      )}

    </ScrollView>
  );
}

// ---------- File loaded ----------

function DocBar({ file, pages, onChange, onLibrary }: { file: PickedFile; pages: number; onChange: () => void; onLibrary: () => void }) {
  const meta = [pages ? tn(pages, '{n} page', '{n} pages') : null, file.size ? formatBytes(file.size) : null].filter(Boolean).join(' · ');
  return (
    <Animated.View entering={FadeIn} style={styles.docBar}>
      <IconBadge icon="document-text" colors={tool.colors} size={44} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="label" numberOfLines={1}>
          {file.name}
        </Txt>
        <Txt variant="caption">{meta || t('PDF document')}</Txt>
      </View>
      <Pressable
        hitSlop={6}
        onPress={() => {
          tap();
          Alert.alert(t('Open another PDF'), undefined, [
            { text: t('From device'), onPress: onChange },
            { text: t('From library'), onPress: onLibrary },
            { text: t('Cancel'), style: 'cancel' },
          ]);
        }}
        style={({ pressed }) => [styles.changeBtn, pressed && { backgroundColor: C.cardHi }]}>
        <Ionicons name="swap-horizontal" size={15} color={C.text} />
        <Text style={styles.changeText}>{t('Change')}</Text>
      </Pressable>
    </Animated.View>
  );
}

function ChangesStrip({ changes, onDiscard }: { changes: Changes; onDiscard: () => void }) {
  const chips: { icon: IconName; label: string }[] = [];
  if (changes.edits) chips.push({ icon: 'brush', label: tn(changes.edits, '{n} edit', '{n} edits') });
  if (changes.cropped) chips.push({ icon: 'crop', label: t('{n} cropped', { n: changes.cropped }) });
  if (changes.rotated) chips.push({ icon: 'refresh', label: t('{n} rotated', { n: changes.rotated }) });
  if (changes.structure) chips.push({ icon: 'layers-outline', label: t('Pages changed') });

  return (
    <View style={styles.changes}>
      {chips.length ? (
        <>
          <View style={styles.chips}>
            {chips.map((c) => (
              <View key={c.label} style={[styles.chip, { backgroundColor: tool.colors[0] + '24', borderColor: tool.colors[0] + '55' }]}>
                <Ionicons name={c.icon} size={12} color={tool.colors[1]} />
                <Text style={styles.chipText}>{c.label}</Text>
              </View>
            ))}
          </View>
          <Pressable hitSlop={8} onPress={onDiscard}>
            <Text style={styles.discard}>{t('Discard')}</Text>
          </Pressable>
        </>
      ) : (
        <View style={styles.chips}>
          <Ionicons name="sparkles-outline" size={14} color={C.faint} />
          <Txt variant="caption">{t('No changes yet. Open a page to start editing.')}</Txt>
        </View>
      )}
    </View>
  );
}

function Hint({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.hint}>
      <Ionicons name={icon} size={13} color={C.faint} />
      <Txt variant="caption" style={{ fontSize: 12 }}>
        {text}
      </Txt>
    </View>
  );
}

function PageCell({
  page,
  index,
  width,
  height,
  image,
  loading,
}: {
  page: EditPage;
  index: number;
  width: number;
  height: number;
  image?: string;
  loading: boolean;
}) {
  const touched = page.anns.length > 0 || !!page.crop || page.rotate !== 0;
  return (
    <View style={[styles.cell, { width, height }, touched && { borderColor: tool.colors[0] + '99' }]}>
      <PageThumb box={page.box} rotation={page.base + page.rotate} image={image} loading={loading} maxW={width - 14} maxH={height - 14} />

      <View style={styles.pageNo}>
        <Text style={styles.pageNoText}>{index + 1}</Text>
      </View>

      <View style={styles.badges}>
        {page.src === null && (
          <View style={[styles.badge, { backgroundColor: C.surface2 }]}>
            <Text style={styles.badgeText}>{t('NEW')}</Text>
          </View>
        )}
        {page.anns.length > 0 && (
          <View style={[styles.badge, { backgroundColor: tool.colors[0] }]}>
            <Ionicons name="brush" size={9} color="#fff" />
            <Text style={styles.badgeText}>{page.anns.length}</Text>
          </View>
        )}
        {page.crop && (
          <View style={[styles.badge, { backgroundColor: tool.colors[1] }]}>
            <Ionicons name="crop" size={10} color="#fff" />
          </View>
        )}
        {page.rotate !== 0 && (
          <View style={[styles.badge, { backgroundColor: '#64748B' }]}>
            <Ionicons name="refresh" size={10} color="#fff" />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Start screen
  hero: {
    alignItems: 'center',
    gap: S.sm,
    padding: S.xl,
    borderRadius: R.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.borderStrong,
  },
  stack: { width: 120, height: 128, alignItems: 'center', justifyContent: 'center', marginBottom: S.md },
  sheet: {
    position: 'absolute',
    width: 86,
    height: 112,
    borderRadius: 8,
    backgroundColor: '#fff',
    padding: 12,
    gap: 7,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  sheetBack: { transform: [{ rotate: '-12deg' }, { translateX: -14 }], backgroundColor: '#D9D9E6', padding: 0 },
  sheetMid: { transform: [{ rotate: '7deg' }, { translateX: 12 }], backgroundColor: '#ECECF4', padding: 0 },
  line: { height: 6, borderRadius: 3, backgroundColor: '#D4D4E0' },
  pen: {
    position: 'absolute',
    right: -12,
    bottom: -10,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: C.bg,
  },
  recentCard: {
    borderRadius: R.lg,
    backgroundColor: C.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    overflow: 'hidden',
  },
  recentRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.md, paddingVertical: S.md },
  recentDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  openPill: { paddingHorizontal: S.md, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  openPillText: { fontSize: 13, fontWeight: '700' },

  // Loaded
  docBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    padding: S.md,
    borderRadius: R.lg,
    backgroundColor: C.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.borderStrong,
  },
  changeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: S.md,
    borderRadius: 17,
    backgroundColor: C.surface2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.borderStrong,
  },
  changeText: { color: C.text, fontSize: 13, fontWeight: '600' },
  loading: { alignItems: 'center', gap: S.sm, paddingVertical: S.xxl },
  changes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.sm,
    marginTop: S.md,
    minHeight: 44,
    paddingHorizontal: S.md,
    paddingVertical: S.sm,
    borderRadius: R.md,
    backgroundColor: C.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 26, paddingHorizontal: 9, borderRadius: 13, borderWidth: 1 },
  chipText: { color: C.text, fontSize: 12, fontWeight: '700' },
  discard: { color: C.danger, fontSize: 13, fontWeight: '700' },
  offline: { flexDirection: 'row', alignItems: 'center', gap: S.sm, padding: S.md, borderRadius: R.md, backgroundColor: C.card, marginTop: S.md },
  hintRow: { flexDirection: 'row', flexWrap: 'wrap', gap: S.lg, marginTop: S.lg, marginBottom: S.md },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cell: {
    borderRadius: R.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.surface,
    borderWidth: 1.5,
    borderColor: C.border,
  },
  pageNo: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    minWidth: 22,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7,7,15,0.78)',
  },
  pageNoText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  badges: { position: 'absolute', top: 6, right: 6, flexDirection: 'row', gap: 3 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 5, height: 18, minWidth: 18, borderRadius: 9, justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
});
