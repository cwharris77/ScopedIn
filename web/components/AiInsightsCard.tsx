'use client';

import { AIAnalysis } from '@shared/services/llm/service';
import { formatCreditsResetDate } from '@shared/utils';
import { InfoTooltip } from './ui/Tooltip';
import { Info, RefreshCw, Sparkles } from 'lucide-react';

interface AiInsightsCardProps {
  analysis: AIAnalysis;
  regenLoading: boolean;
  onRegen: () => void;
}

export function AiInsightsCard({ analysis, regenLoading, onRegen }: AiInsightsCardProps) {
  const outOfCredits =
    typeof analysis.credits_remaining === 'number' && analysis.credits_remaining < 1;
  const resetDate = formatCreditsResetDate(analysis.credits_reset_at);
  const showRegenControls = analysis.has_patterns !== false;

  return (
    <div className="rounded-xl bg-background-secondary p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles size={20} className="text-primary" />
          <h2 className="text-lg font-semibold text-white">AI Insights</h2>
          {regenLoading && <RefreshCw size={14} className="text-text-muted animate-spin" />}
        </div>
        {showRegenControls && (
          <div className="flex items-center gap-3">
            {typeof analysis.credits_remaining === 'number' && (
              <InfoTooltip content="Credits are used when regenerating your summary." side="bottom">
                <span className="inline-flex cursor-help items-center gap-1.5">
                  <span className="text-xs font-medium text-warning">
                    {analysis.credits_remaining} credit{analysis.credits_remaining !== 1 ? 's' : ''}{' '}
                    left
                  </span>
                  <Info size={12} className="text-text-muted" />
                </span>
              </InfoTooltip>
            )}
            {outOfCredits ? (
              <InfoTooltip
                content={
                  resetDate
                    ? `Out of credits this week. Resets ${resetDate}.`
                    : 'Out of credits this week. Resets next week.'
                }
                side="bottom">
                <span className="inline-flex cursor-help items-center gap-1">
                  <button
                    disabled
                    aria-label={`Regenerate — out of credits${resetDate ? `; resets ${resetDate}` : ''}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background-secondary px-3 py-1.5 text-xs font-semibold text-text-muted opacity-50 cursor-not-allowed">
                    Regenerate
                    <RefreshCw size={12} />
                  </button>
                </span>
              </InfoTooltip>
            ) : (
              <button
                onClick={onRegen}
                disabled={regenLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-primary bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                Regenerate
                <RefreshCw size={12} />
              </button>
            )}
          </div>
        )}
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
