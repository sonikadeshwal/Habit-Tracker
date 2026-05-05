// src/components/SuggestionsPanel.tsx
import React, { useState } from "react";
import { Lightbulb, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { Suggestion } from "../utils/suggestionsEngine";

interface SuggestionsPanelProps {
  suggestions: Suggestion[];
}

const priorityColors: Record<string, string> = {
  high: "border-red-400 bg-red-50 dark:bg-red-900/20",
  medium: "border-yellow-400 bg-yellow-50 dark:bg-yellow-900/20",
  low: "border-green-400 bg-green-50 dark:bg-green-900/20",
};

const priorityBadge: Record<string, string> = {
  high: "bg-red-100 text-red-700 dark:bg-red-800 dark:text-red-200",
  medium: "bg-yellow-100 text-yellow-700 dark:bg-yellow-800 dark:text-yellow-200",
  low: "bg-green-100 text-green-700 dark:bg-green-800 dark:text-green-200",
};

export const SuggestionsPanel: React.FC<SuggestionsPanelProps> = ({ suggestions }) => {
  const [expanded, setExpanded] = useState(true);
  const [dismissed, setDismissed] = useState<Set<number>>(new Set());

  const visible = suggestions.filter((_, i) => !dismissed.has(i));

  if (suggestions.length === 0) return null;

  return (
    <div className="mb-6 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full flex items-center justify-between px-5 py-4 text-left"
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-purple-500" />
          <span className="font-semibold text-gray-800 dark:text-gray-100">
            Personalized Suggestions
          </span>
          {visible.length > 0 && (
            <span className="ml-1 text-xs font-medium bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-200 px-2 py-0.5 rounded-full">
              {visible.length}
            </span>
          )}
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-gray-400" />
        ) : (
          <ChevronDown className="w-4 h-4 text-gray-400" />
        )}
      </button>

      {expanded && (
        <div className="px-5 pb-5 flex flex-col gap-3">
          {visible.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              All suggestions dismissed. Keep up the great work!
            </p>
          ) : (
            visible.map((s, idx) => {
              const originalIdx = suggestions.indexOf(s);
              return (
                <div
                  key={originalIdx}
                  className={`flex gap-3 rounded-xl border-l-4 p-4 ${priorityColors[s.priority]}`}
                >
                  <Lightbulb className="w-5 h-5 mt-0.5 text-gray-400 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-sm text-gray-800 dark:text-gray-100">
                        {s.emoji && <span className="mr-1">{s.emoji}</span>}
                        {s.message}
                      </p>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-full ${priorityBadge[s.priority]}`}
                        >
                          {s.priority}
                        </span>
                        <button
                          onClick={() =>
                            setDismissed((prev) => new Set([...prev, originalIdx]))
                          }
                          className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xs"
                          aria-label="Dismiss"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
                      {s.tip}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
