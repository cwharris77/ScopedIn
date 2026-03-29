export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      ai_insights_credits: {
        Row: {
          credits: number
          reset_at: string
          user_id: string
        }
        Insert: {
          credits?: number
          reset_at: string
          user_id: string
        }
        Update: {
          credits?: number
          reset_at?: string
          user_id?: string
        }
        Relationships: []
      }
      app_config: {
        Row: {
          key: string
          value: string
        }
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      contact_submissions: {
        Row: {
          body: string
          created_at: string
          email: string | null
          id: string
          kind: string
          user_id: string | null
        }
        Insert: {
          body: string
          created_at?: string
          email?: string | null
          id?: string
          kind: string
          user_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          email?: string | null
          id?: string
          kind?: string
          user_id?: string | null
        }
        Relationships: []
      }
      daily_logs: {
        Row: {
          accuracy: number | null
          created_at: string
          date: string
          id: string
          tasks_completed: number | null
          total_actual_seconds: number | null
          total_estimated_seconds: number | null
          user_id: string
        }
        Insert: {
          accuracy?: number | null
          created_at?: string
          date: string
          id?: string
          tasks_completed?: number | null
          total_actual_seconds?: number | null
          total_estimated_seconds?: number | null
          user_id: string
        }
        Update: {
          accuracy?: number | null
          created_at?: string
          date?: string
          id?: string
          tasks_completed?: number | null
          total_actual_seconds?: number | null
          total_estimated_seconds?: number | null
          user_id?: string
        }
        Relationships: []
      }
      goal_checkpoints: {
        Row: {
          achieved: boolean
          actual_value: number | null
          created_at: string
          goal_id: string | null
          id: string
          task_count: number | null
          user_id: string
          window_end: string
          window_start: string
        }
        Insert: {
          achieved: boolean
          actual_value?: number | null
          created_at?: string
          goal_id?: string | null
          id?: string
          task_count?: number | null
          user_id: string
          window_end: string
          window_start: string
        }
        Update: {
          achieved?: boolean
          actual_value?: number | null
          created_at?: string
          goal_id?: string | null
          id?: string
          task_count?: number | null
          user_id?: string
          window_end?: string
          window_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_checkpoints_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "user_goals"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          archived: boolean | null
          color: string | null
          created_at: string
          id: string
          name: string
          user_id: string
        }
        Insert: {
          archived?: boolean | null
          color?: string | null
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          archived?: boolean | null
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      subtasks: {
        Row: {
          completed: boolean
          created_at: string
          id: string
          position: number
          task_id: string
          title: string
          user_id: string
        }
        Insert: {
          completed?: boolean
          created_at?: string
          id?: string
          position?: number
          task_id: string
          title: string
          user_id: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          id?: string
          position?: number
          task_id?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subtasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      suggestion_requests: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      tags: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          user_id: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      task_analyses: {
        Row: {
          analysis: Json
          completed_count: number
          created_at: string
          goals_snapshot: Json | null
          id: string
          milestones_hit: Json | null
          user_id: string
        }
        Insert: {
          analysis: Json
          completed_count: number
          created_at?: string
          goals_snapshot?: Json | null
          id?: string
          milestones_hit?: Json | null
          user_id: string
        }
        Update: {
          analysis?: Json
          completed_count?: number
          created_at?: string
          goals_snapshot?: Json | null
          id?: string
          milestones_hit?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      task_sessions: {
        Row: {
          ended_at: string | null
          id: string
          started_at: string
          task_id: string
          user_id: string
        }
        Insert: {
          ended_at?: string | null
          id?: string
          started_at: string
          task_id: string
          user_id: string
        }
        Update: {
          ended_at?: string | null
          id?: string
          started_at?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_sessions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_tags: {
        Row: {
          tag_id: string
          task_id: string
        }
        Insert: {
          tag_id: string
          task_id: string
        }
        Update: {
          tag_id?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_tags_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          actual_seconds: number | null
          completed_at: string | null
          completion_notes: string | null
          created_at: string
          description: string | null
          due_date: string | null
          estimated_minutes: number
          id: string
          name: string
          priority: number
          project_id: string | null
          recurrence_interval: string | null
          recurrence_pattern: Json | null
          started_at: string | null
          status: string | null
          subtask_completed_count: number
          subtask_count: number
          updated_at: string
          user_id: string
        }
        Insert: {
          actual_seconds?: number | null
          completed_at?: string | null
          completion_notes?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          estimated_minutes: number
          id?: string
          name: string
          priority?: number
          project_id?: string | null
          recurrence_interval?: string | null
          recurrence_pattern?: Json | null
          started_at?: string | null
          status?: string | null
          subtask_completed_count?: number
          subtask_count?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          actual_seconds?: number | null
          completed_at?: string | null
          completion_notes?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          estimated_minutes?: number
          id?: string
          name?: string
          priority?: number
          project_id?: string | null
          recurrence_interval?: string | null
          recurrence_pattern?: Json | null
          started_at?: string | null
          status?: string | null
          subtask_completed_count?: number
          subtask_count?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      templates: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          estimated_minutes: number
          id: string
          name: string
          priority: number | null
          use_count: number | null
          user_id: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          estimated_minutes: number
          id?: string
          name: string
          priority?: number | null
          use_count?: number | null
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          estimated_minutes?: number
          id?: string
          name?: string
          priority?: number | null
          use_count?: number | null
          user_id?: string
        }
        Relationships: []
      }
      user_goals: {
        Row: {
          created_at: string
          id: string
          is_active: boolean | null
          project_id: string | null
          tag_id: string | null
          target_unit: string | null
          target_value: number | null
          type: string
          user_id: string
          window_days: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          project_id?: string | null
          tag_id?: string | null
          target_unit?: string | null
          target_value?: number | null
          type: string
          user_id: string
          window_days?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          project_id?: string | null
          tag_id?: string | null
          target_unit?: string | null
          target_value?: number | null
          type?: string
          user_id?: string
          window_days?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "user_goals_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_goals_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      user_milestones: {
        Row: {
          achieved_at: string
          created_at: string
          id: string
          metadata: Json | null
          milestone_type: string
          user_id: string
        }
        Insert: {
          achieved_at?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          milestone_type: string
          user_id: string
        }
        Update: {
          achieved_at?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          milestone_type?: string
          user_id?: string
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          created_at: string
          id: string
          revenuecat_app_user_id: string | null
          subscription_expires_at: string | null
          subscription_provider: string | null
          tier: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id: string
          revenuecat_app_user_id?: string | null
          subscription_expires_at?: string | null
          subscription_provider?: string | null
          tier?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          revenuecat_app_user_id?: string | null
          subscription_expires_at?: string | null
          subscription_provider?: string | null
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      admin_users: {
        Row: {
          created_at: string | null
          email: string | null
          id: string | null
          project_count: number | null
          task_count: number | null
          tier: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      check_suggestion_rate_limit: {
        Args: { p_limit?: number; p_tier: string }
        Returns: Json
      }
      complete_task: {
        Args: {
          p_completion_notes?: string
          p_task_id: string
          p_user_id: string
        }
        Returns: {
          actual_seconds: number | null
          completed_at: string | null
          completion_notes: string | null
          created_at: string
          description: string | null
          due_date: string | null
          estimated_minutes: number
          id: string
          name: string
          priority: number
          project_id: string | null
          recurrence_interval: string | null
          recurrence_pattern: Json | null
          started_at: string | null
          status: string | null
          subtask_completed_count: number
          subtask_count: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      consume_ai_credit_and_save: {
        Args: {
          p_analysis: Json
          p_completed_count: number
          p_goals_snapshot?: Json
          p_milestones_hit?: Json
          p_tier: string
          p_user_id: string
        }
        Returns: Json
      }
      get_admin_metrics: { Args: never; Returns: Json }
      get_task_view: { Args: { p_task_id: string }; Returns: Json }
      pause_task: {
        Args: { p_task_id: string; p_user_id: string }
        Returns: {
          actual_seconds: number | null
          completed_at: string | null
          completion_notes: string | null
          created_at: string
          description: string | null
          due_date: string | null
          estimated_minutes: number
          id: string
          name: string
          priority: number
          project_id: string | null
          recurrence_interval: string | null
          recurrence_pattern: Json | null
          started_at: string | null
          status: string | null
          subtask_completed_count: number
          subtask_count: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      recalc_daily_log: {
        Args: { p_date: string; p_user_id: string }
        Returns: undefined
      }
      refresh_ai_credits_if_expired: {
        Args: { p_tier?: string; p_user_id: string }
        Returns: Json
      }
      start_task: {
        Args: { p_task_id: string; p_user_id: string }
        Returns: {
          actual_seconds: number | null
          completed_at: string | null
          completion_notes: string | null
          created_at: string
          description: string | null
          due_date: string | null
          estimated_minutes: number
          id: string
          name: string
          priority: number
          project_id: string | null
          recurrence_interval: string | null
          recurrence_pattern: Json | null
          started_at: string | null
          status: string | null
          subtask_completed_count: number
          subtask_count: number
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: false
          isSetofReturn: true
        }
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

