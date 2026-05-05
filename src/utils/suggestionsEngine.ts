// src/utils/suggestionsEngine.ts

export interface Habit {
  id: string;
  name: string;
  emoji?: string;
  color?: string;
  frequency: "daily" | "custom";
  frequency_days?: number[]; // 0=Sun..6=Sat
  created_at: string;
}

export interface HabitLog {
  habit_id: string;
  completed_date: string; // "YYYY-MM-DD"
}

export interface Suggestion {
  habitId: string | null; // null = global suggestion
  habitName?: string;
  emoji?: string;
  type: "streak" | "relapse" | "consistency" | "frequency" | "new_habit" | "global";
  priority: "high" | "medium" | "low";
  message: string;
  tip: string;
}

interface HabitStats {
  habit: Habit;
  currentStreak: number;
  longestStreak: number;
  completionRate7d: number; // 0..1
  completionRate30d: number;
  missedDays: number; // in last 7 days
  totalLogs: number;
}

function getDatesInRange(start: Date, end: Date): string[] {
  const dates: string[] = [];
  const cur = new Date(start);
  while (cur <= end) {
    dates.push(cur.toISOString().split("T")[0]);
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

function getScheduledDates(habit: Habit, dates: string[]): string[] {
  if (habit.frequency === "daily") return dates;
  const days = habit.frequency_days ?? [];
  return dates.filter((d) => {
    const dow = new Date(d + "T00:00:00").getDay();
    return days.includes(dow);
  });
}

function computeCurrentStreak(scheduledDates: string[], logSet: Set<string>): number {
  const sorted = [...scheduledDates].sort().reverse();
  let streak = 0;
  for (const d of sorted) {
    if (logSet.has(d)) streak++;
    else break;
  }
  return streak;
}

function computeLongestStreak(scheduledDates: string[], logSet: Set<string>): number {
  const sorted = [...scheduledDates].sort();
  let longest = 0;
  let cur = 0;
  for (const d of sorted) {
    if (logSet.has(d)) {
      cur++;
      longest = Math.max(longest, cur);
    } else {
      cur = 0;
    }
  }
  return longest;
}

function getHabitStats(habit: Habit, logs: HabitLog[]): HabitStats {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const thirtyDaysAgo = new Date(today);
  thirtyDaysAgo.setDate(today.getDate() - 29);

  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 6);

  const habitCreated = new Date(habit.created_at);
  habitCreated.setHours(0, 0, 0, 0);

  const allDates = getDatesInRange(
    habitCreated > thirtyDaysAgo ? habitCreated : thirtyDaysAgo,
    today
  );

  const logSet = new Set(
    logs.filter((l) => l.habit_id === habit.id).map((l) => l.completed_date)
  );

  const scheduled30 = getScheduledDates(habit, allDates);
  const scheduled7 = getScheduledDates(
    habit,
    getDatesInRange(sevenDaysAgo > habitCreated ? sevenDaysAgo : habitCreated, today)
  );

  const completionRate30d =
    scheduled30.length > 0
      ? scheduled30.filter((d) => logSet.has(d)).length / scheduled30.length
      : 0;

  const completionRate7d =
    scheduled7.length > 0
      ? scheduled7.filter((d) => logSet.has(d)).length / scheduled7.length
      : 0;

  const missedDays = scheduled7.filter((d) => !logSet.has(d)).length;

  const allScheduled = getScheduledDates(
    habit,
    getDatesInRange(habitCreated, today)
  );

  return {
    habit,
    currentStreak: computeCurrentStreak(allScheduled, logSet),
    longestStreak: computeLongestStreak(allScheduled, logSet),
    completionRate7d,
    completionRate30d,
    missedDays,
    totalLogs: logSet.size,
  };
}

export function generateSuggestions(habits: Habit[], logs: HabitLog[]): Suggestion[] {
  if (habits.length === 0) return [];

  const suggestions: Suggestion[] = [];
  const allStats = habits.map((h) => getHabitStats(h, logs));

  for (const stats of allStats) {
    const { habit, currentStreak, longestStreak, completionRate7d, completionRate30d, missedDays } = stats;

    // 🔥 Streak milestone
    if (currentStreak > 0 && [3, 7, 14, 21, 30, 60, 100].includes(currentStreak)) {
      suggestions.push({
        habitId: habit.id,
        habitName: habit.name,
        emoji: habit.emoji,
        type: "streak",
        priority: currentStreak >= 21 ? "high" : "medium",
        message: `${currentStreak}-day streak on "${habit.name}"! 🔥`,
        tip:
          currentStreak >= 21
            ? "You're past the 21-day mark — this habit is becoming automatic. Keep it locked in!"
            : `You're building momentum. Missing now would reset your streak, so stay consistent today.`,
      });
    }

    // 📉 Slipping — was consistent, now dropping
    if (completionRate30d >= 0.7 && completionRate7d < 0.5) {
      suggestions.push({
        habitId: habit.id,
        habitName: habit.name,
        emoji: habit.emoji,
        type: "relapse",
        priority: "high",
        message: `"${habit.name}" is slipping this week`,
        tip: `You had ${Math.round(completionRate30d * 100)}% consistency last month but only ${Math.round(completionRate7d * 100)}% this week. What changed? Try anchoring this habit to a fixed daily trigger (e.g. right after breakfast).`,
      });
    }

    // ✅ High consistency
    if (completionRate30d >= 0.9 && stats.totalLogs >= 10) {
      suggestions.push({
        habitId: habit.id,
        habitName: habit.name,
        emoji: habit.emoji,
        type: "consistency",
        priority: "low",
        message: `"${habit.name}" — ${Math.round(completionRate30d * 100)}% consistency over 30 days`,
        tip: "Excellent! Consider leveling up: increase duration, add a related habit, or help someone else start this habit.",
      });
    }

    // ⚠️ Missed multiple days this week
    if (missedDays >= 3 && currentStreak === 0) {
      suggestions.push({
        habitId: habit.id,
        habitName: habit.name,
        emoji: habit.emoji,
        type: "relapse",
        priority: "high",
        message: `"${habit.name}" missed ${missedDays} days this week`,
        tip: `Don't break the chain twice. Even a 2-minute version of this habit today counts as a win. Start small to restart momentum.`,
      });
    }

    // 📅 Frequency suggestion — completing every day but set to custom
    if (
      habit.frequency === "custom" &&
      completionRate7d === 1 &&
      stats.totalLogs >= 14
    ) {
      suggestions.push({
        habitId: habit.id,
        habitName: habit.name,
        emoji: habit.emoji,
        type: "frequency",
        priority: "low",
        message: `Consider switching "${habit.name}" to Daily`,
        tip: "You've been completing this habit every single day. Switching the schedule to Daily will give you more accurate streak tracking.",
      });
    }

    // 🌱 New habit (<7 logs) with good start
    if (stats.totalLogs > 0 && stats.totalLogs <= 7 && completionRate7d >= 0.7) {
      suggestions.push({
        habitId: habit.id,
        habitName: habit.name,
        emoji: habit.emoji,
        type: "new_habit",
        priority: "medium",
        message: `Strong start on "${habit.name}"! 🌱`,
        tip: "The first 2 weeks are the hardest. Stack this habit next to something you already do every day to make it stick.",
      });
    }
  }

  // 🌍 Global suggestions
  const avgCompletion =
    allStats.reduce((sum, s) => sum + s.completionRate7d, 0) / allStats.length;

  if (avgCompletion < 0.4 && habits.length > 3) {
    suggestions.push({
      habitId: null,
      type: "global",
      priority: "high",
      message: "You're tracking too many habits at once",
      tip: `Research shows focusing on 1–3 habits at a time leads to much better long-term success. Consider pausing your lower-priority habits and building on 2–3 strong ones first.`,
    });
  }

  if (avgCompletion >= 0.85 && habits.length >= 2) {
    suggestions.push({
      habitId: null,
      type: "global",
      priority: "low",
      message: "You're crushing it across the board! 🏆",
      tip: `Overall ${Math.round(avgCompletion * 100)}% completion this week. You're in the top tier of habit consistency. Feel free to add a new challenge habit.`,
    });
  }

  // Sort: high → medium → low
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  return suggestions.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
}
