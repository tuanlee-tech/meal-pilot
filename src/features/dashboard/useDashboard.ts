import { useMemo, useState } from 'react';
import { calculateNutritionPlan, calculateWeightMilestones } from '../../core/calculator';
import { useAppStore } from '../../store/useAppStore';

export function useDashboard() {
  const startWeightKg = useAppStore((s) => s.startWeightKg);
  const profile = useAppStore((s) => s.profile);
  const metrics = useAppStore((s) => s.metrics);
  const days = useAppStore((s) => s.days);
  const activeDayIndex = useAppStore((s) => s.activeDayIndex);
  const updateProfileAndRecalculate = useAppStore((s) => s.updateProfileAndRecalculate);
  const addBodyMetric = useAppStore((s) => s.addBodyMetric);
  const deleteBodyMetric = useAppStore((s) => s.deleteBodyMetric);

  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  const [metricSheetOpen, setMetricSheetOpen] = useState(false);

  const plan = useMemo(() => calculateNutritionPlan(profile), [profile]);
  const targetWeightKg = profile.targetWeightKg ?? 65;

  const milestones = useMemo(
    () => calculateWeightMilestones(startWeightKg, targetWeightKg, profile.weightKg),
    [startWeightKg, targetWeightKg, profile.weightKg],
  );

  const activeDay = days[activeDayIndex] ?? days[0];
  const eatenStats = useMemo(() => {
    const meals = activeDay?.meals ?? [];
    const eatenMeals = meals.filter((m) => m.eaten);
    return {
      eatenCount: eatenMeals.length,
      totalMeals: meals.length,
      calories: eatenMeals.reduce((sum, m) => sum + m.calories, 0),
      protein: eatenMeals.reduce((sum, m) => sum + m.proteinGrams, 0),
      carbs: eatenMeals.reduce((sum, m) => sum + m.carbsGrams, 0),
      fat: eatenMeals.reduce((sum, m) => sum + m.fatGrams, 0),
    };
  }, [activeDay]);

  const latestMetric = metrics[metrics.length - 1];
  const firstMetric = metrics[0];
  const weightDelta = latestMetric && firstMetric ? latestMetric.weightKg - firstMetric.weightKg : 0;

  const exportMetricsCsv = () => {
    const headers = ['Ngay', 'CanNang_kg', 'VongEo_cm', 'BodyFat_pct', 'Ngu_h', 'NangLuong', 'Nuoc_L', 'GhiChu'];
    const lines = [
      headers.join(','),
      ...metrics.map((m) =>
        [
          m.date,
          m.weightKg,
          m.waistCm,
          m.bodyFatPct,
          m.sleepHours,
          m.energyScore,
          m.waterLiters,
          `"${(m.note || '').replace(/"/g, '""')}"`,
        ].join(','),
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'MealPilot_ChiSo_CoThe.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return {
    startWeightKg,
    targetWeightKg,
    profile,
    plan,
    milestones,
    metrics,
    latestMetric,
    weightDelta,
    activeDay,
    eatenStats,
    profileSheetOpen,
    setProfileSheetOpen,
    metricSheetOpen,
    setMetricSheetOpen,
    updateProfileAndRecalculate,
    addBodyMetric,
    deleteBodyMetric,
    exportMetricsCsv,
  };
}
