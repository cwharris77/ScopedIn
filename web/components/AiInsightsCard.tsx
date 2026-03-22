'use client';

import { AIAnalysis } from '@shared/services/llm/service';
import { RefreshCw, Sparkles } from 'lucide-react';

interface AiInsightsCardProps {
  analysis: AIAnalysis;
  regenLoading: boolean;
  onRegen: () => void;
}

export function AiInsightsCard({ analysis, regenLoading, onRegen }: AiInsightsCardProps) {
  return (
    <div className="rounded-xl bg-background-secondary p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles size={20} className="text-primary" />
          <h2 className="text-lg font-semibold text-white">AI Insights</h2>
          {regenLoading && <RefreshCw size={14} className="text-text-muted animate-spin" />}
        </div>
        <button
          onClick={onRegen}
          disabled={regenLoading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-primary bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
          Refresh insights
          <RefreshCw size={12} />
        </button>
      </div>

      <p className="text-text-secondary">{analysis.summary}</p>

      {analysis.insights?.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-white mb-2">Key Insights</h3>
          <ul className="space-y-1">
            {analysis.insights.map((insight, i) => (
              <li key={i} className="text-text-secondary text-sm flex gap-2">
                <span className="text-primary">&bull;</span> {insight}
              </li>
            ))}
          </ul>
        </div>
      )}

      {analysis.recommendations?.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-white mb-2">Recommendations</h3>
          <ul className="space-y-1">
            {analysis.recommendations.map((rec, i) => (
              <li key={i} className="text-text-secondary text-sm flex gap-2">
                <span className="text-warning">&bull;</span> {rec}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
