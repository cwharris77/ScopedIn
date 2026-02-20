/**
 * Gemini AI service for task performance analysis
 * Calls the analyze-tasks Supabase Edge Function
 */

import { supabase } from '@/lib/supabase';
import { logger } from '@shared/utils';

export interface AIAnalysis {
  summary: string;
  insights: string[];
  recommendations: string[];
}

export const analyzeTaskPerformance = async (): Promise<AIAnalysis | null> => {
  try {
    const { data, error } = await supabase.functions.invoke('analyze-tasks');

    if (error) {
      logger.error(error, { context: 'gemini_edge_function' });
      return null;
    }

    return data as AIAnalysis;
  } catch (error: any) {
    logger.error(error, { context: 'gemini_analysis' });
    return null;
  }
};
