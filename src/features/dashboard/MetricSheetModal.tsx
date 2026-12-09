import React, { useEffect, useRef, useState } from 'react';
import { Block, List, ListInput, PageContent, Sheet } from 'framework7-react';
import { CloseXIcon, SheetPortal } from '../../components/ui';
import { DiscardChangesDialog } from '../../components/ui/DiscardChangesDialog';
import { useFormSheetSwipeGuard } from '../../components/ui/useFormSheetSwipeGuard';
import { isMetricFormDirty, type MetricFormSnapshot } from '../../core/form-sheet-dirty';
import type { BodyMetricEntry } from '../../storage/app-storage';

interface MetricSheetModalProps {
  opened: boolean;
  onClose: () => void;
  defaultWeightKg: number;
  defaultBodyFatPct: number;
  latestMetricDate?: string;
  onAddMetric: (entry: Omit<BodyMetricEntry, 'id'>) => void;
}

function getLocalIsoDateOffset(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const DATE_PRESETS = [
  { label: 'Hôm nay', daysAgo: 0 },
  { label: 'Hôm qua', daysAgo: 1 },
  { label: '3 ngày trước', daysAgo: 3 },
  { label: '7 ngày trước', daysAgo: 7 },
] as const;

export function MetricSheetModal({
  opened,
  onClose,
  defaultWeightKg,
  defaultBodyFatPct,
  latestMetricDate,
  onAddMetric,
}: MetricSheetModalProps) {
  const todayIso = getLocalIsoDateOffset(0);
  const [date, setDate] = useState(todayIso);
  const [weightKg, setWeightKg] = useState(String(defaultWeightKg));
  const [waistCm, setWaistCm] = useState('98.0');
  const [bodyFatPct, setBodyFatPct] = useState(String(defaultBodyFatPct));
  const [sleepHours, setSleepHours] = useState('7.5');
  const [note, setNote] = useState('');
  const [initialSnapshot, setInitialSnapshot] = useState<MetricFormSnapshot>(() => ({
    date: todayIso,
    weightKg: String(defaultWeightKg),
    waistCm: '98.0',
    bodyFatPct: String(defaultBodyFatPct),
    sleepHours: '7.5',
    note: '',
  }));
  const wasOpenedRef = useRef(false);

  useEffect(() => {
    if (opened && !wasOpenedRef.current) {
      const nextSnapshot: MetricFormSnapshot = {
        date: getLocalIsoDateOffset(0),
        weightKg: String(defaultWeightKg),
        waistCm: '98.0',
        bodyFatPct: String(defaultBodyFatPct),
        sleepHours: '7.5',
        note: '',
      };
      setDate(nextSnapshot.date);
      setWeightKg(nextSnapshot.weightKg);
      setWaistCm(nextSnapshot.waistCm);
      setBodyFatPct(nextSnapshot.bodyFatPct);
      setSleepHours(nextSnapshot.sleepHours);
      setNote(nextSnapshot.note);
      setInitialSnapshot(nextSnapshot);
    }
    wasOpenedRef.current = opened;
  }, [opened, defaultWeightKg, defaultBodyFatPct]);

  const isBackfill = Boolean(latestMetricDate && date < latestMetricDate);
  const isDirty =
    opened &&
    isMetricFormDirty(initialSnapshot, {
      date,
      weightKg,
      waistCm,
      bodyFatPct,
      sleepHours,
      note,
    });

  const {
    sheetRef,
    confirmDiscardOpen,
    handleSheetOpen,
    handleKeepEditing,
    handleConfirmDiscard,
    closeSheetInstance,
  } = useFormSheetSwipeGuard({
    opened,
    isDirty,
    sheetSelector: '.fm-metric-sheet',
    onDiscard: () => {
      setDate(initialSnapshot.date);
      setWeightKg(initialSnapshot.weightKg);
      setWaistCm(initialSnapshot.waistCm);
      setBodyFatPct(initialSnapshot.bodyFatPct);
      setSleepHours(initialSnapshot.sleepHours);
      setNote(initialSnapshot.note);
      closeSheetInstance();
      onClose();
    },
  });

  const handleClose = () => {
    closeSheetInstance();
    onClose();
  };

  const handleSave = () => {
    onAddMetric({
      date: date || todayIso,
      weightKg: Number(weightKg) || defaultWeightKg,
      waistCm: Number(waistCm) || 0,
      bodyFatPct: Number(bodyFatPct) || defaultBodyFatPct,
      sleepHours: Number(sleepHours) || 7.5,
      energyScore: 8,
      waterLiters: 2.5,
      note: note.trim(),
    });
    setDate(initialSnapshot.date);
    setWeightKg(initialSnapshot.weightKg);
    setWaistCm(initialSnapshot.waistCm);
    setBodyFatPct(initialSnapshot.bodyFatPct);
    setSleepHours(initialSnapshot.sleepHours);
    setNote('');
    handleClose();
  };

  return (
    <SheetPortal>
      <Sheet
        ref={sheetRef}
        className="fm-metric-sheet"
      opened={opened}
      onSheetOpen={handleSheetOpen}
      onSheetClosed={onClose}
      backdrop
      closeByBackdropClick
      swipeToClose
      style={{ height: 'auto', maxHeight: '88vh', borderTopLeftRadius: '28px', borderTopRightRadius: '28px' }}
    >
      <div className="fm-sheet-handle" />
      <div className="fm-sheet-head">
        <h2 className="fm-sheet-title">Ghi chỉ số cơ thể</h2>
        <button type="button" aria-label="Đóng ghi cân" className="fm-sheet-close" onClick={handleClose}>
          <CloseXIcon />
        </button>
      </div>

      <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
        <div className="fm-day-chips-wrap fm-h-scroll no-swipeback" style={{ paddingTop: '2px', paddingBottom: '6px' }}>
          {DATE_PRESETS.map((preset) => {
            const presetIso = getLocalIsoDateOffset(preset.daysAgo);
            const active = date === presetIso;
            return (
              <button
                key={preset.label}
                type="button"
                className={`fm-day-toggle-pill ${active ? 'is-active' : ''}`}
                onClick={() => setDate(presetIso)}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {isBackfill && (
          <div
            style={{
              margin: '4px 16px 6px',
              padding: '10px 14px',
              borderRadius: '14px',
              background: 'rgba(18, 183, 106, 0.12)',
              fontSize: '12px',
              lineHeight: 1.4,
              color: 'var(--fm-text-primary)',
            }}
          >
            Đang ghi bổ sung ngày quá khứ ({date}). Dữ liệu sẽ được thêm vào biểu đồ theo đúng thứ tự thời gian, không ghi đè cân nặng hiện tại.
          </div>
        )}

        <List strongIos insetIos dividersIos>
          <ListInput
            label="Ngày đo"
            type="date"
            max={todayIso}
            value={date}
            onInput={(e) => setDate((e.target as HTMLInputElement).value)}
          />
          <ListInput
            label="Cân nặng (kg)"
            type="number"
            step="0.1"
            value={weightKg}
            onInput={(e) => setWeightKg((e.target as HTMLInputElement).value)}
          />
          <ListInput
            label="Vòng eo (cm)"
            type="number"
            step="0.1"
            value={waistCm}
            onInput={(e) => setWaistCm((e.target as HTMLInputElement).value)}
          />
          <ListInput
            label="Body Fat (%)"
            type="number"
            step="0.1"
            value={bodyFatPct}
            onInput={(e) => setBodyFatPct((e.target as HTMLInputElement).value)}
          />
          <ListInput
            label="Giấc ngủ (giờ)"
            type="number"
            step="0.5"
            value={sleepHours}
            onInput={(e) => setSleepHours((e.target as HTMLInputElement).value)}
          />
          <ListInput
            label="Ghi chú buổi tập"
            type="text"
            placeholder="VD: 7.000 bước + Tập tạ"
            value={note}
            onInput={(e) => setNote((e.target as HTMLInputElement).value)}
          />
        </List>

        <Block>
          <button type="button" className="fm-btn-primary" onClick={handleSave}>
            {isBackfill ? `Lưu vào lịch sử ngày ${date}` : 'Lưu chỉ số cơ thể'}
          </button>
        </Block>
      </PageContent>
      </Sheet>
      <DiscardChangesDialog
        opened={confirmDiscardOpen}
        titleId="metric-discard-dialog-title"
        onDiscard={handleConfirmDiscard}
        onKeepEditing={handleKeepEditing}
      />
    </SheetPortal>
  );
}

export default MetricSheetModal;
