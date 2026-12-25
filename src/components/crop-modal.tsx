import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, PanResponder, StyleSheet, View, type LayoutRectangle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GhostButton, IconButton, PrimaryButton, Screen, Txt } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { rotateCrop, type PageCrop } from '@/lib/edit';
import { t } from '@/lib/i18n';
import type { Gradient } from '@/lib/tools';

/** Crop rectangle as fractions (0..1) of the displayed image. */
type Crop = { x: number; y: number; w: number; h: number };
type Working = { uri: string; width: number; height: number };
type Box = { x: number; y: number; w: number; h: number };
type Drag = { l: boolean; r: boolean; t: boolean; b: boolean; move: boolean; start: Crop };

const FULL: Crop = { x: 0, y: 0, w: 1, h: 1 };
const MIN = 0.08; // smallest crop side, as a fraction of the image
const GRAB = 32; // touch distance (px) that grabs an edge or corner

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const isFull = (c: Crop) => c.x < 0.001 && c.y < 0.001 && c.w > 0.999 && c.h > 0.999;

async function render(uri: string, rotate = 0): Promise<Working> {
  const ref = await ImageManipulator.manipulate(uri).rotate(rotate).renderAsync();
  if (!rotate) return { uri, width: ref.width, height: ref.height };
  const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.95 });
  return { uri: out.uri, width: out.width, height: out.height };
}

/** A photo or scan: crop & rotate are baked into a new image file. */
export type ImageSource = { kind: 'image'; uri: string; rotate: number };
/**
 * A PDF page: returns the area to keep (fractions of the unrotated page) and
 * leaves the page itself untouched. `image` is the unrotated page render, if any.
 */
export type PageSource = { kind: 'page'; image?: string; box: { w: number; h: number }; rotation: number; crop?: PageCrop };

type Props = {
  source: ImageSource | PageSource | null;
  colors: Gradient;
  onCancel: () => void;
  /** Image sources: the new image (rotation baked in, so reset your own rotation to 0). */
  onDone?: (uri: string) => void;
  /** Page sources: the crop to apply, or undefined for the whole page. */
  onCrop?: (crop: PageCrop | undefined) => void;
};

const keyOf = (s: ImageSource | PageSource) => (s.kind === 'image' ? `${s.uri}:${s.rotate}` : `page:${s.rotation}`);

/** Full-screen crop editor for a photo/scan or a PDF page. */
export function CropModal({ source, ...rest }: Props) {
  return (
    <Modal visible={!!source} animationType="slide" presentationStyle="fullScreen" onRequestClose={rest.onCancel}>
      {/* Keyed so each opened item starts with fresh editor state. */}
      {source && <CropEditor key={keyOf(source)} source={source} {...rest} />}
    </Modal>
  );
}

function CropEditor({ source, colors, onCancel, onDone, onCrop }: Props & { source: ImageSource | PageSource }) {
  const insets = useSafeAreaInsets();
  const isPage = source.kind === 'page';
  // Pages are shown as they appear in the PDF (rotated); `working` holds the displayed size.
  const [working, setWorking] = useState<Working | null>(() => {
    if (source.kind !== 'page') return null;
    const sideways = source.rotation % 180 !== 0;
    return { uri: source.image ?? '', width: sideways ? source.box.h : source.box.w, height: sideways ? source.box.w : source.box.h };
  });
  const [initialCrop] = useState<Crop>(() => (source.kind === 'page' ? rotateCrop(source.crop ?? FULL, source.rotation) : FULL));
  const [crop, setCrop] = useState<Crop>(initialCrop);
  const [area, setArea] = useState<LayoutRectangle | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const imgUri = source.kind === 'image' ? source.uri : null;
  const imgRotate = source.kind === 'image' ? source.rotate : 0;
  useEffect(() => {
    if (imgUri === null) return;
    let alive = true;
    render(imgUri, imgRotate)
      .then((w) => alive && setWorking(w))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [imgUri, imgRotate]);

  // Where the image sits inside the editing area ("contain" fit).
  const box = useMemo<Box | null>(() => {
    if (!working || !area) return null;
    const scale = Math.min(area.width / working.width, area.height / working.height);
    const w = working.width * scale;
    const h = working.height * scale;
    return { x: (area.width - w) / 2, y: (area.height - h) / 2, w, h };
  }, [working, area]);

  // The responder is created once, so it reads live values through this ref (written only in handlers/effects).
  const live = useRef({ crop: initialCrop, box: null as Box | null, drag: null as Drag | null });
  useEffect(() => {
    live.current.box = box;
  }, [box]);

  const updateCrop = (next: Crop) => {
    live.current.crop = next;
    setCrop(next);
  };

  // PanResponder handlers only read refs when gestures fire, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const s = live.current;
        const b = s.box;
        if (!b) return;
        const c = s.crop;
        const px = e.nativeEvent.locationX - b.x;
        const py = e.nativeEvent.locationY - b.y;
        const L = c.x * b.w;
        const R = (c.x + c.w) * b.w;
        const T = c.y * b.h;
        const B = (c.y + c.h) * b.h;
        const inX = px > L - GRAB && px < R + GRAB;
        const inY = py > T - GRAB && py < B + GRAB;
        const l = inY && Math.abs(px - L) < GRAB;
        const r = inY && !l && Math.abs(px - R) < GRAB;
        const t = inX && Math.abs(py - T) < GRAB;
        const bo = inX && !t && Math.abs(py - B) < GRAB;
        const move = !l && !r && !t && !bo && px > L && px < R && py > T && py < B;
        s.drag = l || r || t || bo || move ? { l, r, t, b: bo, move, start: c } : null;
      },
      onPanResponderMove: (_, g) => {
        const s = live.current;
        const b = s.box;
        const d = s.drag;
        if (!b || !d) return;
        const dx = g.dx / b.w;
        const dy = g.dy / b.h;
        const st = d.start;
        let next: Crop;
        if (d.move) {
          next = { ...st, x: clamp(st.x + dx, 0, 1 - st.w), y: clamp(st.y + dy, 0, 1 - st.h) };
        } else {
          let x1 = st.x;
          let y1 = st.y;
          let x2 = st.x + st.w;
          let y2 = st.y + st.h;
          if (d.l) x1 = clamp(st.x + dx, 0, x2 - MIN);
          if (d.r) x2 = clamp(st.x + st.w + dx, x1 + MIN, 1);
          if (d.t) y1 = clamp(st.y + dy, 0, y2 - MIN);
          if (d.b) y2 = clamp(st.y + st.h + dy, y1 + MIN, 1);
          next = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
        }
        s.crop = next;
        setCrop(next);
      },
      onPanResponderRelease: () => {
        live.current.drag = null;
      },
      onPanResponderTerminate: () => {
        live.current.drag = null;
      },
    }),
  );

  const rotate = async () => {
    if (!working || busy || isPage) return;
    setBusy(true);
    try {
      const next = await render(working.uri, 90);
      // Carry the crop through the 90° clockwise turn.
      updateCrop(rotateCrop(crop, 90));
      setWorking(next);
    } finally {
      setBusy(false);
    }
  };

  const apply = async () => {
    if (!working || busy) return;
    if (source.kind === 'page') {
      onCrop?.(isFull(crop) ? undefined : rotateCrop(crop, 360 - source.rotation));
      return;
    }
    if (isFull(crop)) {
      onDone?.(working.uri);
      return;
    }
    setBusy(true);
    try {
      const originX = Math.round(crop.x * working.width);
      const originY = Math.round(crop.y * working.height);
      const width = Math.min(working.width - originX, Math.round(crop.w * working.width));
      const height = Math.min(working.height - originY, Math.round(crop.h * working.height));
      const ref = await ImageManipulator.manipulate(working.uri).crop({ originX, originY, width, height }).renderAsync();
      const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.95 });
      onDone?.(out.uri);
    } finally {
      setBusy(false);
    }
  };

  const sel = box && {
    left: box.x + crop.x * box.w,
    top: box.y + crop.y * box.h,
    width: crop.w * box.w,
    height: crop.h * box.h,
  };

  return (
    <Screen glow={colors[0]} glow2={colors[1]}>
      <View style={[styles.head, { paddingTop: insets.top + S.sm }]}>
        <IconButton icon="close" onPress={onCancel} />
        <Txt variant="h2" style={{ flex: 1, textAlign: 'center' }}>
          {isPage ? t('Crop page') : t('Crop & rotate')}
        </Txt>
        {isPage ? <View style={{ width: 40 }} /> : <IconButton icon="refresh" onPress={rotate} tint={working ? C.text : C.faint} />}
      </View>

      <View style={styles.area} onLayout={(e) => setArea(e.nativeEvent.layout)} {...responder.panHandlers}>
        {working && box && sel ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {source.kind === 'page' ? (
              <PagePreview source={source} box={box} />
            ) : (
              <Image
                source={{ uri: working.uri }}
                style={{ position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h }}
                contentFit="fill"
              />
            )}
            {/* Dim everything outside the crop. */}
            <View style={[styles.dim, { left: box.x, top: box.y, width: box.w, height: sel.top - box.y }]} />
            <View
              style={[styles.dim, { left: box.x, top: sel.top + sel.height, width: box.w, height: box.y + box.h - sel.top - sel.height }]}
            />
            <View style={[styles.dim, { left: box.x, top: sel.top, width: sel.left - box.x, height: sel.height }]} />
            <View
              style={[styles.dim, { left: sel.left + sel.width, top: sel.top, width: box.x + box.w - sel.left - sel.width, height: sel.height }]}
            />
            <View style={[styles.sel, sel]}>
              <View style={[styles.third, { left: '33.33%', top: 0, bottom: 0, width: StyleSheet.hairlineWidth }]} />
              <View style={[styles.third, { left: '66.66%', top: 0, bottom: 0, width: StyleSheet.hairlineWidth }]} />
              <View style={[styles.third, { top: '33.33%', left: 0, right: 0, height: StyleSheet.hairlineWidth }]} />
              <View style={[styles.third, { top: '66.66%', left: 0, right: 0, height: StyleSheet.hairlineWidth }]} />
              <View style={[styles.corner, { left: -3, top: -3, borderLeftWidth: 4, borderTopWidth: 4 }]} />
              <View style={[styles.corner, { right: -3, top: -3, borderRightWidth: 4, borderTopWidth: 4 }]} />
              <View style={[styles.corner, { left: -3, bottom: -3, borderLeftWidth: 4, borderBottomWidth: 4 }]} />
              <View style={[styles.corner, { right: -3, bottom: -3, borderRightWidth: 4, borderBottomWidth: 4 }]} />
            </View>
          </View>
        ) : failed ? (
          <Txt style={{ flex: 1, textAlign: 'center', textAlignVertical: 'center' }}>{t("This image couldn't be opened.")}</Txt>
        ) : (
          <ActivityIndicator color={colors[0]} style={{ flex: 1 }} />
        )}
        {busy && <ActivityIndicator pointerEvents="none" color="#fff" size="large" style={StyleSheet.absoluteFill} />}
      </View>

      <Txt variant="caption" style={{ textAlign: 'center', marginTop: S.sm }}>
        {t('Drag the corners or edges to crop · drag inside to move')}
      </Txt>
      <View style={[styles.foot, { paddingBottom: insets.bottom + S.lg }]}>
        <GhostButton label={t('Reset')} icon="scan-outline" onPress={() => updateCrop(FULL)} style={{ flex: 1 }} />
        <View style={{ flex: 2 }}>
          <PrimaryButton label={t('Apply')} icon="checkmark" colors={colors} disabled={!working || busy} onPress={apply} />
        </View>
      </View>
    </Screen>
  );
}

/** The unrotated page render, turned to match how the page appears in the PDF. */
function PagePreview({ source, box }: { source: PageSource; box: Box }) {
  const sideways = source.rotation % 180 !== 0;
  const w = sideways ? box.h : box.w;
  const h = sideways ? box.w : box.h;
  return (
    <View
      style={{
        position: 'absolute',
        left: box.x + (box.w - w) / 2,
        top: box.y + (box.h - h) / 2,
        width: w,
        height: h,
        backgroundColor: '#fff',
        transform: [{ rotate: `${source.rotation}deg` }],
      }}>
      {source.image ? <Image source={{ uri: source.image }} style={StyleSheet.absoluteFill} contentFit="fill" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg, paddingBottom: S.sm },
  area: { flex: 1, marginHorizontal: S.lg, marginTop: S.sm },
  dim: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.6)' },
  sel: { position: 'absolute', borderWidth: 1, borderColor: '#fff' },
  third: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.45)' },
  corner: { position: 'absolute', width: 22, height: 22, borderColor: '#fff' },
  foot: { flexDirection: 'row', gap: S.sm, padding: S.lg },
});
