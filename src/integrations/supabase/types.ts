export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      announcement_reads: {
        Row: {
          announcement_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_reads_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "app_announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      app_announcements: {
        Row: {
          audience: string
          body: string
          created_at: string
          created_by: string
          id: string
          published_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          body: string
          created_at?: string
          created_by: string
          id?: string
          published_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          audience?: string
          body?: string
          created_at?: string
          created_by?: string
          id?: string
          published_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      athlete_eak_strategy: {
        Row: {
          athlete_id: string
          default_sem: number | null
          fall_stage1_pct: number | null
          fall_stage2_pct: number | null
          history_days: number | null
          in_session_drop_ok_pct: number | null
          in_session_drop_stop_pct: number | null
          meso_max_sessions: number | null
          meso_min_sessions: number | null
          noise_ratio_flag: number | null
          pool_mesocycles: number | null
          push_high_pct: number | null
          push_low_pct: number | null
          push_session_below_pct: number | null
          push_share: number | null
          readiness_below_pct: number | null
          readiness_share: number | null
          subjective_worse_days: number | null
          subjective_worse_points: number | null
          updated_at: string
          updated_by: string | null
          warmup_rpe_drift: number | null
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          default_sem?: number | null
          fall_stage1_pct?: number | null
          fall_stage2_pct?: number | null
          history_days?: number | null
          in_session_drop_ok_pct?: number | null
          in_session_drop_stop_pct?: number | null
          meso_max_sessions?: number | null
          meso_min_sessions?: number | null
          noise_ratio_flag?: number | null
          pool_mesocycles?: number | null
          push_high_pct?: number | null
          push_low_pct?: number | null
          push_session_below_pct?: number | null
          push_share?: number | null
          readiness_below_pct?: number | null
          readiness_share?: number | null
          subjective_worse_days?: number | null
          subjective_worse_points?: number | null
          updated_at?: string
          updated_by?: string | null
          warmup_rpe_drift?: number | null
        }
        Update: {
          athlete_id?: string
          default_sem?: number | null
          fall_stage1_pct?: number | null
          fall_stage2_pct?: number | null
          history_days?: number | null
          in_session_drop_ok_pct?: number | null
          in_session_drop_stop_pct?: number | null
          meso_max_sessions?: number | null
          meso_min_sessions?: number | null
          noise_ratio_flag?: number | null
          pool_mesocycles?: number | null
          push_high_pct?: number | null
          push_low_pct?: number | null
          push_session_below_pct?: number | null
          push_share?: number | null
          readiness_below_pct?: number | null
          readiness_share?: number | null
          subjective_worse_days?: number | null
          subjective_worse_points?: number | null
          updated_at?: string
          updated_by?: string | null
          warmup_rpe_drift?: number | null
        }
        Relationships: []
      }
      athlete_generator_preferences: {
        Row: {
          athlete_id: string
          settings: NonNullable<Json>
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          settings?: NonNullable<Json>
          updated_at?: string
          updated_by: string
        }
        Update: {
          athlete_id?: string
          settings?: NonNullable<Json>
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      athlete_season_plans: {
        Row: {
          athlete_id: string
          blocks: NonNullable<Json>
          coach_id: string
          competition_date: string | null
          competitions: NonNullable<Json>
          created_at: string
          generator_settings: NonNullable<Json>
          id: string
          name: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          blocks?: NonNullable<Json>
          coach_id: string
          competition_date?: string | null
          competitions?: NonNullable<Json>
          created_at?: string
          generator_settings?: NonNullable<Json>
          id?: string
          name?: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          blocks?: NonNullable<Json>
          coach_id?: string
          competition_date?: string | null
          competitions?: NonNullable<Json>
          created_at?: string
          generator_settings?: NonNullable<Json>
          id?: string
          name?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      athlete_strength_volume_profiles: {
        Row: {
          athlete_id: string
          bench_factor: number
          deadlift_factor: number
          deadlift_style: string | null
          heavy_set_warning: boolean
          squat_factor: number
          updated_at: string
          volume_tolerance: string
          weekly_set_cap: number | null
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          bench_factor?: number
          deadlift_factor?: number
          deadlift_style?: string | null
          heavy_set_warning?: boolean
          squat_factor?: number
          updated_at?: string
          volume_tolerance?: string
          weekly_set_cap?: number | null
        }
        Update: {
          athlete_id?: string
          bench_factor?: number
          deadlift_factor?: number
          deadlift_style?: string | null
          heavy_set_warning?: boolean
          squat_factor?: number
          updated_at?: string
          volume_tolerance?: string
          weekly_set_cap?: number | null
        }
        Relationships: []
      }
      athlete_unavailability: {
        Row: {
          athlete_id: string
          created_at: string
          created_by: string | null
          end_date: string
          id: string
          notes: string | null
          reason: Database["public"]["Enums"]["unavailability_reason"]
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          created_at?: string
          created_by?: string | null
          end_date: string
          id?: string
          notes?: string | null
          reason?: Database["public"]["Enums"]["unavailability_reason"]
          start_date: string
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          created_at?: string
          created_by?: string | null
          end_date?: string
          id?: string
          notes?: string | null
          reason?: Database["public"]["Enums"]["unavailability_reason"]
          start_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      athlete_warmup_loads: {
        Row: {
          athlete_id: string
          lift: string
          load_kg: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          lift: string
          load_kg: number
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          lift?: string
          load_kg?: number
          updated_at?: string
        }
        Relationships: []
      }
      athlete_weak_points: {
        Row: {
          athlete_id: string
          updated_at: string
          weak_points: string[]
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          updated_at?: string
          weak_points?: string[]
        }
        Update: {
          athlete_id?: string
          updated_at?: string
          weak_points?: string[]
        }
        Relationships: []
      }
      baseline_history: {
        Row: {
          athlete_id: string
          exercise: string
          id: string
          note: string | null
          one_rm_kg: number
          recorded_at: string
          recorded_by: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          exercise: string
          id?: string
          note?: string | null
          one_rm_kg: number
          recorded_at?: string
          recorded_by?: string | null
          source?: string
        }
        Update: {
          athlete_id?: string
          exercise?: string
          id?: string
          note?: string | null
          one_rm_kg?: number
          recorded_at?: string
          recorded_by?: string | null
          source?: string
        }
        Relationships: []
      }
      baseline_max_decisions: {
        Row: {
          athlete_id: string
          created_at: string
          decided_by: string
          decision: string
          training_log_id: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          created_at?: string
          decided_by: string
          decision: string
          training_log_id: string
        }
        Update: {
          athlete_id?: string
          created_at?: string
          decided_by?: string
          decision?: string
          training_log_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "baseline_max_decisions_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "baseline_max_decisions_training_log_id_fkey"
            columns: ["training_log_id"]
            isOneToOne: false
            referencedRelation: "training_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      baselines: {
        Row: {
          athlete_id: string
          created_at: string
          exercise: string
          exercise_id: string | null
          id: string
          one_rm_kg: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          created_at?: string
          exercise: string
          exercise_id?: string | null
          id?: string
          one_rm_kg: number
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          created_at?: string
          exercise?: string
          exercise_id?: string | null
          id?: string
          one_rm_kg?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "baselines_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      coach_athletes: {
        Row: {
          athlete_id: string
          coach_id: string
          created_at: string
          id: string
          status: string
          tag: string | null
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          coach_id: string
          created_at?: string
          id?: string
          status?: string
          tag?: string | null
        }
        Update: {
          athlete_id?: string
          coach_id?: string
          created_at?: string
          id?: string
          status?: string
          tag?: string | null
        }
        Relationships: []
      }
      coach_notice_reads: {
        Row: {
          notice_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          notice_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          notice_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coach_notice_reads_notice_id_fkey"
            columns: ["notice_id"]
            isOneToOne: false
            referencedRelation: "coach_notices"
            referencedColumns: ["id"]
          },
        ]
      }
      coach_notices: {
        Row: {
          body: string
          coach_id: string
          coach_name: string | null
          created_at: string
          id: string
          recipient_ids: string[] | null
          visible_until: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          coach_id: string
          coach_name?: string | null
          created_at?: string
          id?: string
          recipient_ids?: string[] | null
          visible_until?: string | null
        }
        Update: {
          body?: string
          coach_id?: string
          coach_name?: string | null
          created_at?: string
          id?: string
          recipient_ids?: string[] | null
          visible_until?: string | null
        }
        Relationships: []
      }
      coaching_availability: {
        Row: {
          coaching_places: number
          id: boolean
          overview_places: number
        }
        ComputedFields: never
        Insert: {
          coaching_places?: number
          id?: boolean
          overview_places?: number
        }
        Update: {
          coaching_places?: number
          id?: boolean
          overview_places?: number
        }
        Relationships: []
      }
      competitions: {
        Row: {
          athlete_id: string
          comp_date: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          comp_date: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          comp_date?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      eak_meso_evaluations: {
        Row: {
          athlete_id: string
          athlete_signal: boolean
          coach_decision: string
          coach_note: string | null
          created_at: string
          decided_at: string | null
          dl_m: number | null
          eak_m: number | null
          id: string
          l_m: number | null
          lift: string
          n_sessions: number
          nfor_flag: boolean
          noise_ratio: number | null
          outcome_dl_next: number | null
          outcome_status_next: string | null
          plan_changed: boolean | null
          readiness_signal: boolean
          sem_current: number | null
          sem_pool: number | null
          slope: number | null
          status: string
          strategy_snapshot: Json | null
          suggestion_text: string | null
          supporting_signals: Json | null
          te_i: number | null
          threshold_i: number | null
          window_end: string | null
          window_start: string | null
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          athlete_signal?: boolean
          coach_decision?: string
          coach_note?: string | null
          created_at?: string
          decided_at?: string | null
          dl_m?: number | null
          eak_m?: number | null
          id?: string
          l_m?: number | null
          lift: string
          n_sessions?: number
          nfor_flag?: boolean
          noise_ratio?: number | null
          outcome_dl_next?: number | null
          outcome_status_next?: string | null
          plan_changed?: boolean | null
          readiness_signal?: boolean
          sem_current?: number | null
          sem_pool?: number | null
          slope?: number | null
          status: string
          strategy_snapshot?: Json | null
          suggestion_text?: string | null
          supporting_signals?: Json | null
          te_i?: number | null
          threshold_i?: number | null
          window_end?: string | null
          window_start?: string | null
        }
        Update: {
          athlete_id?: string
          athlete_signal?: boolean
          coach_decision?: string
          coach_note?: string | null
          created_at?: string
          decided_at?: string | null
          dl_m?: number | null
          eak_m?: number | null
          id?: string
          l_m?: number | null
          lift?: string
          n_sessions?: number
          nfor_flag?: boolean
          noise_ratio?: number | null
          outcome_dl_next?: number | null
          outcome_status_next?: string | null
          plan_changed?: boolean | null
          readiness_signal?: boolean
          sem_current?: number | null
          sem_pool?: number | null
          slope?: number | null
          status?: string
          strategy_snapshot?: Json | null
          suggestion_text?: string | null
          supporting_signals?: Json | null
          te_i?: number | null
          threshold_i?: number | null
          window_end?: string | null
          window_start?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "eak_meso_evaluations_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      endurance_pb_history: {
        Row: {
          athlete_id: string
          id: string
          note: string | null
          recorded_at: string
          recorded_by: string | null
          ten_k_pb_seconds: number
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          id?: string
          note?: string | null
          recorded_at?: string
          recorded_by?: string | null
          ten_k_pb_seconds: number
        }
        Update: {
          athlete_id?: string
          id?: string
          note?: string | null
          recorded_at?: string
          recorded_by?: string | null
          ten_k_pb_seconds?: number
        }
        Relationships: []
      }
      endurance_sessions: {
        Row: {
          actual_distance_m: number | null
          actual_total_seconds: number | null
          athlete_id: string
          coach_id: string | null
          created_at: string
          date: string
          discipline: Database["public"]["Enums"]["endurance_discipline"]
          external_activity_id: string | null
          external_provider:
            | Database["public"]["Enums"]["external_provider"]
            | null
          id: string
          mode: Database["public"]["Enums"]["endurance_mode"]
          notes: string | null
          overall_rpe: number | null
          peak_rpe: number | null
          planned_avg_rpe: number | null
          planned_total_seconds: number | null
          predicted_10k_seconds: number | null
          status: string
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_distance_m?: number | null
          actual_total_seconds?: number | null
          athlete_id: string
          coach_id?: string | null
          created_at?: string
          date?: string
          discipline?: Database["public"]["Enums"]["endurance_discipline"]
          external_activity_id?: string | null
          external_provider?:
            | Database["public"]["Enums"]["external_provider"]
            | null
          id?: string
          mode?: Database["public"]["Enums"]["endurance_mode"]
          notes?: string | null
          overall_rpe?: number | null
          peak_rpe?: number | null
          planned_avg_rpe?: number | null
          planned_total_seconds?: number | null
          predicted_10k_seconds?: number | null
          status?: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          actual_distance_m?: number | null
          actual_total_seconds?: number | null
          athlete_id?: string
          coach_id?: string | null
          created_at?: string
          date?: string
          discipline?: Database["public"]["Enums"]["endurance_discipline"]
          external_activity_id?: string | null
          external_provider?:
            | Database["public"]["Enums"]["external_provider"]
            | null
          id?: string
          mode?: Database["public"]["Enums"]["endurance_mode"]
          notes?: string | null
          overall_rpe?: number | null
          peak_rpe?: number | null
          planned_avg_rpe?: number | null
          planned_total_seconds?: number | null
          predicted_10k_seconds?: number | null
          status?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      endurance_step_reps: {
        Row: {
          actual_avg_hr: number | null
          actual_avg_rpe: number | null
          actual_distance_m: number | null
          actual_duration_seconds: number | null
          created_at: string
          id: string
          notes: string | null
          rep_index: number
          step_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_avg_hr?: number | null
          actual_avg_rpe?: number | null
          actual_distance_m?: number | null
          actual_duration_seconds?: number | null
          created_at?: string
          id?: string
          notes?: string | null
          rep_index: number
          step_id: string
          updated_at?: string
        }
        Update: {
          actual_avg_hr?: number | null
          actual_avg_rpe?: number | null
          actual_distance_m?: number | null
          actual_duration_seconds?: number | null
          created_at?: string
          id?: string
          notes?: string | null
          rep_index?: number
          step_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "endurance_step_reps_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "endurance_steps"
            referencedColumns: ["id"]
          },
        ]
      }
      endurance_steps: {
        Row: {
          actual_avg_hr: number | null
          actual_avg_rpe: number | null
          actual_distance_m: number | null
          actual_duration_seconds: number | null
          created_at: string
          discipline: Database["public"]["Enums"]["endurance_discipline"] | null
          duration_seconds: number | null
          id: string
          is_group: boolean
          notes: string | null
          order_index: number
          parent_id: string | null
          repeat_count: number
          session_id: string
          target_hr_bpm: number | null
          target_pace_seconds_per_km: number | null
          target_rpe: number | null
        }
        ComputedFields: never
        Insert: {
          actual_avg_hr?: number | null
          actual_avg_rpe?: number | null
          actual_distance_m?: number | null
          actual_duration_seconds?: number | null
          created_at?: string
          discipline?:
            | Database["public"]["Enums"]["endurance_discipline"]
            | null
          duration_seconds?: number | null
          id?: string
          is_group?: boolean
          notes?: string | null
          order_index?: number
          parent_id?: string | null
          repeat_count?: number
          session_id: string
          target_hr_bpm?: number | null
          target_pace_seconds_per_km?: number | null
          target_rpe?: number | null
        }
        Update: {
          actual_avg_hr?: number | null
          actual_avg_rpe?: number | null
          actual_distance_m?: number | null
          actual_duration_seconds?: number | null
          created_at?: string
          discipline?:
            | Database["public"]["Enums"]["endurance_discipline"]
            | null
          duration_seconds?: number | null
          id?: string
          is_group?: boolean
          notes?: string | null
          order_index?: number
          parent_id?: string | null
          repeat_count?: number
          session_id?: string
          target_hr_bpm?: number | null
          target_pace_seconds_per_km?: number | null
          target_rpe?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "endurance_steps_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "endurance_steps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "endurance_steps_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "endurance_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_aliases: {
        Row: {
          alias: string
          canonical: string
        }
        ComputedFields: never
        Insert: {
          alias: string
          canonical: string
        }
        Update: {
          alias?: string
          canonical?: string
        }
        Relationships: []
      }
      exercises: {
        Row: {
          builder_lift: string | null
          builder_step_kg: number | null
          category: string | null
          created_at: string
          created_by: string | null
          default_intensity_metric: Database["public"]["Enums"]["intensity_metric"]
          description: string | null
          id: string
          is_global: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          builder_lift?: string | null
          builder_step_kg?: number | null
          category?: string | null
          created_at?: string
          created_by?: string | null
          default_intensity_metric?: Database["public"]["Enums"]["intensity_metric"]
          description?: string | null
          id?: string
          is_global?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          builder_lift?: string | null
          builder_step_kg?: number | null
          category?: string | null
          created_at?: string
          created_by?: string | null
          default_intensity_metric?: Database["public"]["Enums"]["intensity_metric"]
          description?: string | null
          id?: string
          is_global?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      external_integrations: {
        Row: {
          access_token: string | null
          athlete_id: string
          connected_at: string
          created_at: string
          id: string
          last_sync_error: string | null
          last_synced_at: string | null
          provider: Database["public"]["Enums"]["external_provider"]
          provider_user_id: string | null
          refresh_token: string | null
          scope: string | null
          token_expires_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          athlete_id: string
          connected_at?: string
          created_at?: string
          id?: string
          last_sync_error?: string | null
          last_synced_at?: string | null
          provider: Database["public"]["Enums"]["external_provider"]
          provider_user_id?: string | null
          refresh_token?: string | null
          scope?: string | null
          token_expires_at?: string | null
          updated_at?: string
        }
        Update: {
          access_token?: string | null
          athlete_id?: string
          connected_at?: string
          created_at?: string
          id?: string
          last_sync_error?: string | null
          last_synced_at?: string | null
          provider?: Database["public"]["Enums"]["external_provider"]
          provider_user_id?: string | null
          refresh_token?: string | null
          scope?: string | null
          token_expires_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      function_tests: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          patient_id: string
          recorded_by: string | null
          side: string
          test_type: string
          tested_at: string
          unit: string
          updated_at: string
          value_numeric: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          patient_id: string
          recorded_by?: string | null
          side?: string
          test_type: string
          tested_at?: string
          unit: string
          updated_at?: string
          value_numeric: number
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          patient_id?: string
          recorded_by?: string | null
          side?: string
          test_type?: string
          tested_at?: string
          unit?: string
          updated_at?: string
          value_numeric?: number
        }
        Relationships: []
      }
      mesocycles: {
        Row: {
          athlete_id: string
          coach_id: string
          created_at: string
          days_per_week: number
          generator_version: string | null
          goal: string | null
          id: string
          name: string
          notes: string | null
          rules_version: string | null
          start_date: string
          status: Database["public"]["Enums"]["cycle_status"]
          template_id: string | null
          total_weeks: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          coach_id: string
          created_at?: string
          days_per_week?: number
          generator_version?: string | null
          goal?: string | null
          id?: string
          name: string
          notes?: string | null
          rules_version?: string | null
          start_date: string
          status?: Database["public"]["Enums"]["cycle_status"]
          template_id?: string | null
          total_weeks: number
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          coach_id?: string
          created_at?: string
          days_per_week?: number
          generator_version?: string | null
          goal?: string | null
          id?: string
          name?: string
          notes?: string | null
          rules_version?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["cycle_status"]
          template_id?: string | null
          total_weeks?: number
          updated_at?: string
        }
        Relationships: []
      }
      message_threads: {
        Row: {
          athlete_id: string
          coach_id: string
          created_at: string
          id: string
          last_message_at: string
          planned_session_id: string | null
          subject: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          coach_id: string
          created_at?: string
          id?: string
          last_message_at?: string
          planned_session_id?: string | null
          subject?: string | null
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          coach_id?: string
          created_at?: string
          id?: string
          last_message_at?: string
          planned_session_id?: string | null
          subject?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_threads_planned_session_id_fkey"
            columns: ["planned_session_id"]
            isOneToOne: false
            referencedRelation: "planned_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id: string
          thread_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          link: string | null
          metadata: Json | null
          read: boolean
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          metadata?: Json | null
          read?: boolean
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          metadata?: Json | null
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      patient_checkins: {
        Row: {
          created_at: string
          date: string
          id: string
          note: string | null
          patient_id: string
          stiffness: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date?: string
          id?: string
          note?: string | null
          patient_id: string
          stiffness: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          note?: string | null
          patient_id?: string
          stiffness?: number
          updated_at?: string
        }
        Relationships: []
      }
      patient_session_feedback: {
        Row: {
          comments: string | null
          created_at: string
          id: string
          pain_after: number | null
          patient_id: string
          session_id: string
          sleep_quality: number | null
          stiffness: number | null
          swelling: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comments?: string | null
          created_at?: string
          id?: string
          pain_after?: number | null
          patient_id: string
          session_id: string
          sleep_quality?: number | null
          stiffness?: number | null
          swelling?: number | null
          updated_at?: string
        }
        Update: {
          comments?: string | null
          created_at?: string
          id?: string
          pain_after?: number | null
          patient_id?: string
          session_id?: string
          sleep_quality?: number | null
          stiffness?: number | null
          swelling?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_session_feedback_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "rehab_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_reminder_schedules: {
        Row: {
          active: boolean
          athlete_id: string
          created_at: string
          created_by: string
          id: string
          service: string
          start_date: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          athlete_id: string
          created_at?: string
          created_by?: string
          id?: string
          service: string
          start_date: string
        }
        Update: {
          active?: boolean
          athlete_id?: string
          created_at?: string
          created_by?: string
          id?: string
          service?: string
          start_date?: string
        }
        Relationships: []
      }
      physio_patients: {
        Row: {
          created_at: string
          id: string
          patient_id: string
          physio_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          patient_id: string
          physio_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          patient_id?: string
          physio_id?: string
          status?: string
        }
        Relationships: []
      }
      plan_template_exercises: {
        Row: {
          exercise: string
          exercise_id: string | null
          id: string
          notes: string | null
          order_index: number
          target_reps: number
          target_rpe: number | null
          target_sets: number
          target_weight_kg: number | null
          template_session_id: string
          variation: string | null
        }
        ComputedFields: never
        Insert: {
          exercise: string
          exercise_id?: string | null
          id?: string
          notes?: string | null
          order_index?: number
          target_reps: number
          target_rpe?: number | null
          target_sets: number
          target_weight_kg?: number | null
          template_session_id: string
          variation?: string | null
        }
        Update: {
          exercise?: string
          exercise_id?: string | null
          id?: string
          notes?: string | null
          order_index?: number
          target_reps?: number
          target_rpe?: number | null
          target_sets?: number
          target_weight_kg?: number | null
          template_session_id?: string
          variation?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "plan_template_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_template_exercises_template_session_id_fkey"
            columns: ["template_session_id"]
            isOneToOne: false
            referencedRelation: "plan_template_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_template_sessions: {
        Row: {
          day_of_week: number
          id: string
          notes: string | null
          template_id: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          day_of_week: number
          id?: string
          notes?: string | null
          template_id: string
          title?: string | null
        }
        Update: {
          day_of_week?: number
          id?: string
          notes?: string | null
          template_id?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "plan_template_sessions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "plan_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_templates: {
        Row: {
          coach_id: string
          created_at: string
          description: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          coach_id: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          coach_id?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      planned_exercises: {
        Row: {
          builder_lift: string | null
          created_at: string
          exercise: string
          exercise_id: string | null
          generator_version: string | null
          id: string
          intensity_metric: Database["public"]["Enums"]["intensity_metric"]
          is_technique: boolean
          last_set_max_reps: boolean
          last_set_to_failure: boolean
          lengthened_partials: boolean
          notes: string | null
          order_index: number
          plan_e1rm_used: number | null
          planned_session_id: string
          prescription_revision: number
          push_block_start: number | null
          push_lift: string | null
          push_load_pct: number | null
          push_main: boolean
          push_terminal_reason: string | null
          rpe_cap: number | null
          rules_version: string | null
          target_pct: number | null
          target_reps: number
          target_reps_max: number | null
          target_rir: number | null
          target_rpe: number | null
          target_sets: number
          target_weight_kg: number | null
          variation: string | null
          weight_step_kg: number | null
        }
        ComputedFields: never
        Insert: {
          builder_lift?: string | null
          created_at?: string
          exercise: string
          exercise_id?: string | null
          generator_version?: string | null
          id?: string
          intensity_metric?: Database["public"]["Enums"]["intensity_metric"]
          is_technique?: boolean
          last_set_max_reps?: boolean
          last_set_to_failure?: boolean
          lengthened_partials?: boolean
          notes?: string | null
          order_index?: number
          plan_e1rm_used?: number | null
          planned_session_id: string
          prescription_revision?: number
          push_block_start?: number | null
          push_lift?: string | null
          push_load_pct?: number | null
          push_main?: boolean
          push_terminal_reason?: string | null
          rpe_cap?: number | null
          rules_version?: string | null
          target_pct?: number | null
          target_reps: number
          target_reps_max?: number | null
          target_rir?: number | null
          target_rpe?: number | null
          target_sets: number
          target_weight_kg?: number | null
          variation?: string | null
          weight_step_kg?: number | null
        }
        Update: {
          builder_lift?: string | null
          created_at?: string
          exercise?: string
          exercise_id?: string | null
          generator_version?: string | null
          id?: string
          intensity_metric?: Database["public"]["Enums"]["intensity_metric"]
          is_technique?: boolean
          last_set_max_reps?: boolean
          last_set_to_failure?: boolean
          lengthened_partials?: boolean
          notes?: string | null
          order_index?: number
          plan_e1rm_used?: number | null
          planned_session_id?: string
          prescription_revision?: number
          push_block_start?: number | null
          push_lift?: string | null
          push_load_pct?: number | null
          push_main?: boolean
          push_terminal_reason?: string | null
          rpe_cap?: number | null
          rules_version?: string | null
          target_pct?: number | null
          target_reps?: number
          target_reps_max?: number | null
          target_rir?: number | null
          target_rpe?: number | null
          target_sets?: number
          target_weight_kg?: number | null
          variation?: string | null
          weight_step_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "planned_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planned_exercises_planned_session_id_fkey"
            columns: ["planned_session_id"]
            isOneToOne: false
            referencedRelation: "planned_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      planned_sessions: {
        Row: {
          created_at: string
          day_of_week: number
          generator_version: string | null
          id: string
          notes: string | null
          rules_version: string | null
          title: string | null
          week_plan_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_week: number
          generator_version?: string | null
          id?: string
          notes?: string | null
          rules_version?: string | null
          title?: string | null
          week_plan_id: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          generator_version?: string | null
          id?: string
          notes?: string | null
          rules_version?: string | null
          title?: string | null
          week_plan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "planned_sessions_week_plan_id_fkey"
            columns: ["week_plan_id"]
            isOneToOne: false
            referencedRelation: "week_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          css_per_100m_seconds: number | null
          email_coach_invites_enabled: boolean
          email_messages_enabled: boolean
          ftp_watts: number | null
          full_name: string | null
          id: string
          max_hr: number | null
          resting_hr: number | null
          scoring_sex: string | null
          ten_k_pb_seconds: number | null
          updated_at: string
          weight_class: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          css_per_100m_seconds?: number | null
          email_coach_invites_enabled?: boolean
          email_messages_enabled?: boolean
          ftp_watts?: number | null
          full_name?: string | null
          id: string
          max_hr?: number | null
          resting_hr?: number | null
          scoring_sex?: string | null
          ten_k_pb_seconds?: number | null
          updated_at?: string
          weight_class?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          css_per_100m_seconds?: number | null
          email_coach_invites_enabled?: boolean
          email_messages_enabled?: boolean
          ftp_watts?: number | null
          full_name?: string | null
          id?: string
          max_hr?: number | null
          resting_hr?: number | null
          scoring_sex?: string | null
          ten_k_pb_seconds?: number | null
          updated_at?: string
          weight_class?: string | null
        }
        Relationships: []
      }
      push_log: {
        Row: {
          athlete_id: string
          changes: NonNullable<Json>
          created_at: string
          created_by: string
          decision: string
          decision_date: string
          evidence: NonNullable<Json>
          exercise_id: string | null
          generator_version: string
          id: string
          lift: string
          mesocycle_id: string | null
          misses_after: number
          misses_before: number
          plan_e1rm_after: number
          plan_e1rm_before: number
          reason: string
          rules_version: string
          session_id: string | null
          state_version: number
          undone_at: string | null
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          changes?: NonNullable<Json>
          created_at?: string
          created_by: string
          decision: string
          decision_date?: string
          evidence?: NonNullable<Json>
          exercise_id?: string | null
          generator_version?: string
          id?: string
          lift: string
          mesocycle_id?: string | null
          misses_after: number
          misses_before: number
          plan_e1rm_after: number
          plan_e1rm_before: number
          reason: string
          rules_version?: string
          session_id?: string | null
          state_version: number
          undone_at?: string | null
        }
        Update: {
          athlete_id?: string
          changes?: NonNullable<Json>
          created_at?: string
          created_by?: string
          decision?: string
          decision_date?: string
          evidence?: NonNullable<Json>
          exercise_id?: string | null
          generator_version?: string
          id?: string
          lift?: string
          mesocycle_id?: string | null
          misses_after?: number
          misses_before?: number
          plan_e1rm_after?: number
          plan_e1rm_before?: number
          reason?: string
          rules_version?: string
          session_id?: string | null
          state_version?: number
          undone_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_log_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_log_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: true
            referencedRelation: "planned_exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_log_mesocycle_id_fkey"
            columns: ["mesocycle_id"]
            isOneToOne: false
            referencedRelation: "mesocycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_log_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "planned_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      push_state: {
        Row: {
          athlete_id: string
          eak_pause_released_at: string | null
          enabled: boolean
          last_decision_at: string | null
          lift: string
          main_pct: number | null
          main_reps: number
          main_rpe: number
          main_sets: number
          miss_streak: number
          paused_reason: string | null
          plan_e1rm: number
          push_type: string
          rounding_kg: number
          rpe_cap: number
          step_pct: number
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          eak_pause_released_at?: string | null
          enabled?: boolean
          last_decision_at?: string | null
          lift: string
          main_pct?: number | null
          main_reps?: number
          main_rpe?: number
          main_sets?: number
          miss_streak?: number
          paused_reason?: string | null
          plan_e1rm: number
          push_type?: string
          rounding_kg?: number
          rpe_cap?: number
          step_pct: number
          updated_at?: string
          version?: number
        }
        Update: {
          athlete_id?: string
          eak_pause_released_at?: string | null
          enabled?: boolean
          last_decision_at?: string | null
          lift?: string
          main_pct?: number | null
          main_reps?: number
          main_rpe?: number
          main_sets?: number
          miss_streak?: number
          paused_reason?: string | null
          plan_e1rm?: number
          push_type?: string
          rounding_kg?: number
          rpe_cap?: number
          step_pct?: number
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "push_state_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      readiness_surveys: {
        Row: {
          athlete_id: string
          bodyweight_kg: number | null
          created_at: string
          daily_form: number
          date: string
          fatigue: number
          id: string
          life_stress: number
          motivation: number | null
          notes: string | null
          nutrition: number | null
          sleep_hours: number | null
          sleep_quality: number | null
          soreness: number | null
          stiffness: number | null
          updated_at: string
          work_stress: number
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          bodyweight_kg?: number | null
          created_at?: string
          daily_form: number
          date: string
          fatigue: number
          id?: string
          life_stress: number
          motivation?: number | null
          notes?: string | null
          nutrition?: number | null
          sleep_hours?: number | null
          sleep_quality?: number | null
          soreness?: number | null
          stiffness?: number | null
          updated_at?: string
          work_stress: number
        }
        Update: {
          athlete_id?: string
          bodyweight_kg?: number | null
          created_at?: string
          daily_form?: number
          date?: string
          fatigue?: number
          id?: string
          life_stress?: number
          motivation?: number | null
          notes?: string | null
          nutrition?: number | null
          sleep_hours?: number | null
          sleep_quality?: number | null
          soreness?: number | null
          stiffness?: number | null
          updated_at?: string
          work_stress?: number
        }
        Relationships: []
      }
      rebound_tests: {
        Row: {
          athlete_id: string
          created_at: string
          deload_week_start: string
          id: string
          lift: string
          passed: boolean
          r_value: number | null
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          created_at?: string
          deload_week_start: string
          id?: string
          lift: string
          passed?: boolean
          r_value?: number | null
        }
        Update: {
          athlete_id?: string
          created_at?: string
          deload_week_start?: string
          id?: string
          lift?: string
          passed?: boolean
          r_value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "rebound_tests_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rehab_chart_preferences: {
        Row: {
          injured_side: string | null
          pain_limit: number | null
          patient_id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          injured_side?: string | null
          pain_limit?: number | null
          patient_id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          injured_side?: string | null
          pain_limit?: number | null
          patient_id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "rehab_chart_preferences_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rehab_exercises: {
        Row: {
          band_id: string | null
          band_max_kg: number | null
          band_min_kg: number | null
          created_at: string
          hold_seconds: number | null
          id: string
          load_kg: number | null
          name: string
          notes: string | null
          order_index: number
          pain_rating: number | null
          perceived_exertion: number | null
          reps: number | null
          resistance_band: string | null
          rom_notes: string | null
          session_id: string
          sets: number | null
          tolerance: string | null
        }
        ComputedFields: never
        Insert: {
          band_id?: string | null
          band_max_kg?: number | null
          band_min_kg?: number | null
          created_at?: string
          hold_seconds?: number | null
          id?: string
          load_kg?: number | null
          name: string
          notes?: string | null
          order_index?: number
          pain_rating?: number | null
          perceived_exertion?: number | null
          reps?: number | null
          resistance_band?: string | null
          rom_notes?: string | null
          session_id: string
          sets?: number | null
          tolerance?: string | null
        }
        Update: {
          band_id?: string | null
          band_max_kg?: number | null
          band_min_kg?: number | null
          created_at?: string
          hold_seconds?: number | null
          id?: string
          load_kg?: number | null
          name?: string
          notes?: string | null
          order_index?: number
          pain_rating?: number | null
          perceived_exertion?: number | null
          reps?: number | null
          resistance_band?: string | null
          rom_notes?: string | null
          session_id?: string
          sets?: number | null
          tolerance?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rehab_exercises_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "resistance_bands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rehab_exercises_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "rehab_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      rehab_plan_sessions: {
        Row: {
          created_at: string
          day_of_week: number
          id: string
          materialized_session_id: string | null
          plan_id: string
          template_id: string | null
          title: string | null
          week_index: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_week: number
          id?: string
          materialized_session_id?: string | null
          plan_id: string
          template_id?: string | null
          title?: string | null
          week_index: number
        }
        Update: {
          created_at?: string
          day_of_week?: number
          id?: string
          materialized_session_id?: string | null
          plan_id?: string
          template_id?: string | null
          title?: string | null
          week_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "rehab_plan_sessions_materialized_session_id_fkey"
            columns: ["materialized_session_id"]
            isOneToOne: false
            referencedRelation: "rehab_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rehab_plan_sessions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "rehab_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rehab_plan_sessions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "rehab_plan_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      rehab_plan_template_exercises: {
        Row: {
          band_id: string | null
          band_label: string | null
          band_max_kg: number | null
          band_min_kg: number | null
          created_at: string
          hold_seconds: number | null
          id: string
          load_kg: number | null
          name: string
          notes: string | null
          order_index: number
          reps: number | null
          sets: number | null
          template_id: string
        }
        ComputedFields: never
        Insert: {
          band_id?: string | null
          band_label?: string | null
          band_max_kg?: number | null
          band_min_kg?: number | null
          created_at?: string
          hold_seconds?: number | null
          id?: string
          load_kg?: number | null
          name: string
          notes?: string | null
          order_index?: number
          reps?: number | null
          sets?: number | null
          template_id: string
        }
        Update: {
          band_id?: string | null
          band_label?: string | null
          band_max_kg?: number | null
          band_min_kg?: number | null
          created_at?: string
          hold_seconds?: number | null
          id?: string
          load_kg?: number | null
          name?: string
          notes?: string | null
          order_index?: number
          reps?: number | null
          sets?: number | null
          template_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rehab_plan_template_exercises_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "resistance_bands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rehab_plan_template_exercises_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "rehab_plan_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      rehab_plan_templates: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          physio_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          physio_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          physio_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      rehab_plans: {
        Row: {
          created_at: string
          id: string
          name: string
          notes: string | null
          patient_id: string
          physio_id: string
          start_date: string
          status: string
          updated_at: string
          weeks: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          patient_id: string
          physio_id: string
          start_date: string
          status?: string
          updated_at?: string
          weeks?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          patient_id?: string
          physio_id?: string
          start_date?: string
          status?: string
          updated_at?: string
          weeks?: number
        }
        Relationships: []
      }
      rehab_sessions: {
        Row: {
          created_at: string
          id: string
          objective_notes: string | null
          overall_pain: number | null
          patient_id: string
          physio_id: string
          session_date: string
          status: string
          subjective_notes: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          objective_notes?: string | null
          overall_pain?: number | null
          patient_id: string
          physio_id: string
          session_date?: string
          status?: string
          subjective_notes?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          objective_notes?: string | null
          overall_pain?: number | null
          patient_id?: string
          physio_id?: string
          session_date?: string
          status?: string
          subjective_notes?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      resistance_bands: {
        Row: {
          color: string
          created_at: string
          created_by: string | null
          id: string
          label: string
          max_kg: number
          min_kg: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color: string
          created_at?: string
          created_by?: string | null
          id?: string
          label: string
          max_kg: number
          min_kg: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string
          max_kg?: number
          min_kg?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      routine_completions: {
        Row: {
          athlete_id: string
          completed_at: string
          id: string
          routine: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          completed_at?: string
          id?: string
          routine: string
        }
        Update: {
          athlete_id?: string
          completed_at?: string
          id?: string
          routine?: string
        }
        Relationships: []
      }
      session_schedule_overrides: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          confirmed_at: string | null
          created_at: string
          id: string
          owner_id: string
          scheduled_date: string
          source_id: string
          source_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          id?: string
          owner_id: string
          scheduled_date: string
          source_id: string
          source_type: string
          updated_at?: string
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          id?: string
          owner_id?: string
          scheduled_date?: string
          source_id?: string
          source_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      strength_session_feedback: {
        Row: {
          athlete_id: string
          created_at: string
          date: string
          duration_min: number | null
          id: string
          session_rpe: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          created_at?: string
          date: string
          duration_min?: number | null
          id?: string
          session_rpe?: number | null
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          created_at?: string
          date?: string
          duration_min?: number | null
          id?: string
          session_rpe?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      taper_followups: {
        Row: {
          athlete_id: string
          attempts: NonNullable<Json>
          competition_date: string
          flags: NonNullable<Json>
          frozen_at: string | null
          frozen_baselines: Json | null
          mesocycle_id: string
          openers: NonNullable<Json>
          planned_attempts: NonNullable<Json>
          result_deadlift_style: string | null
          settings: NonNullable<Json>
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          attempts?: NonNullable<Json>
          competition_date: string
          flags?: NonNullable<Json>
          frozen_at?: string | null
          frozen_baselines?: Json | null
          mesocycle_id: string
          openers?: NonNullable<Json>
          planned_attempts?: NonNullable<Json>
          result_deadlift_style?: string | null
          settings?: NonNullable<Json>
          updated_at?: string
          updated_by: string
        }
        Update: {
          athlete_id?: string
          attempts?: NonNullable<Json>
          competition_date?: string
          flags?: NonNullable<Json>
          frozen_at?: string | null
          frozen_baselines?: Json | null
          mesocycle_id?: string
          openers?: NonNullable<Json>
          planned_attempts?: NonNullable<Json>
          result_deadlift_style?: string | null
          settings?: NonNullable<Json>
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "taper_followups_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "taper_followups_mesocycle_id_fkey"
            columns: ["mesocycle_id"]
            isOneToOne: true
            referencedRelation: "mesocycles"
            referencedColumns: ["id"]
          },
        ]
      }
      training_logs: {
        Row: {
          actively_confirmed: boolean
          athlete_id: string
          comment: string | null
          created_at: string
          date: string
          edited_by_athlete_at: string | null
          exercise: string
          form_score: number | null
          generator_version: string | null
          id: string
          is_technique: boolean
          is_warmup_reference: boolean
          lengthened_partials: boolean
          original_reps: number | null
          original_rpe: number | null
          planned_exercise_id: string | null
          prescribed_reps: number | null
          prescribed_weight_kg: number | null
          prescription_revision: number | null
          prescription_snapshot: Json | null
          reps: number
          rir: number | null
          rpe: number | null
          rules_version: string | null
          set_number: number
          to_failure: boolean
          variation: string | null
          weight_kg: number
        }
        ComputedFields: never
        Insert: {
          actively_confirmed?: boolean
          athlete_id: string
          comment?: string | null
          created_at?: string
          date: string
          edited_by_athlete_at?: string | null
          exercise: string
          form_score?: number | null
          generator_version?: string | null
          id?: string
          is_technique?: boolean
          is_warmup_reference?: boolean
          lengthened_partials?: boolean
          original_reps?: number | null
          original_rpe?: number | null
          planned_exercise_id?: string | null
          prescribed_reps?: number | null
          prescribed_weight_kg?: number | null
          prescription_revision?: number | null
          prescription_snapshot?: Json | null
          reps: number
          rir?: number | null
          rpe?: number | null
          rules_version?: string | null
          set_number: number
          to_failure?: boolean
          variation?: string | null
          weight_kg: number
        }
        Update: {
          actively_confirmed?: boolean
          athlete_id?: string
          comment?: string | null
          created_at?: string
          date?: string
          edited_by_athlete_at?: string | null
          exercise?: string
          form_score?: number | null
          generator_version?: string | null
          id?: string
          is_technique?: boolean
          is_warmup_reference?: boolean
          lengthened_partials?: boolean
          original_reps?: number | null
          original_rpe?: number | null
          planned_exercise_id?: string | null
          prescribed_reps?: number | null
          prescribed_weight_kg?: number | null
          prescription_revision?: number | null
          prescription_snapshot?: Json | null
          reps?: number
          rir?: number | null
          rpe?: number | null
          rules_version?: string | null
          set_number?: number
          to_failure?: boolean
          variation?: string | null
          weight_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "training_logs_planned_exercise_fk"
            columns: ["planned_exercise_id"]
            isOneToOne: false
            referencedRelation: "planned_exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      week_plans: {
        Row: {
          athlete_id: string
          coach_id: string
          created_at: string
          id: string
          is_deload: boolean
          mesocycle_id: string | null
          notes: string | null
          status: Database["public"]["Enums"]["plan_status"]
          training_phase: string | null
          updated_at: string
          week_index: number | null
          week_start_date: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          coach_id: string
          created_at?: string
          id?: string
          is_deload?: boolean
          mesocycle_id?: string | null
          notes?: string | null
          status?: Database["public"]["Enums"]["plan_status"]
          training_phase?: string | null
          updated_at?: string
          week_index?: number | null
          week_start_date: string
        }
        Update: {
          athlete_id?: string
          coach_id?: string
          created_at?: string
          id?: string
          is_deload?: boolean
          mesocycle_id?: string | null
          notes?: string | null
          status?: Database["public"]["Enums"]["plan_status"]
          training_phase?: string | null
          updated_at?: string
          week_index?: number | null
          week_start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "week_plans_mesocycle_id_fkey"
            columns: ["mesocycle_id"]
            isOneToOne: false
            referencedRelation: "mesocycles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_athlete_diagnostics: {
        Args: { _query?: string }
        Returns: {
          coaches: string[]
          email: string
          full_name: string
          id: string
          last_training_date: string
          plan_count: number
          training_set_count: number
        }[]
      }
      admin_grant_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: undefined
      }
      admin_inspect_athlete: { Args: { _athlete_id: string }; Returns: Json }
      admin_list_users: {
        Args: { _query?: string }
        Returns: {
          email: string
          full_name: string
          id: string
          roles: string[]
        }[]
      }
      admin_revoke_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: undefined
      }
      competition_best_kg: {
        Args: { _attempts: Json; _lift: string }
        Returns: number
      }
      configure_push: {
        Args: {
          _athlete: string
          _enabled: boolean
          _lift: string
          _plan: number
          _reps: number
          _resume?: boolean
          _rounding: number
          _rpe: number
          _sets: number
          _step: number
        }
        Returns: undefined
      }
      configure_push_type: {
        Args: {
          _athlete: string
          _cap: number
          _lift: string
          _pct: number
          _type: string
        }
        Returns: undefined
      }
      decide_baseline_max: {
        Args: {
          _approve: boolean
          _baseline_exercise?: string
          _log_id: string
        }
        Returns: undefined
      }
      decide_push: { Args: { _exercise: string }; Returns: Json }
      finish_push_with_outcome: {
        Args: { _exercise: string; _outcome?: string }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_accepted_athlete_of: {
        Args: { _athlete_id: string; _coach_id: string }
        Returns: boolean
      }
      is_coach_of: {
        Args: { _athlete_id: string; _coach_id: string }
        Returns: boolean
      }
      is_physio_of: {
        Args: { _patient_id: string; _physio_id: string }
        Returns: boolean
      }
      postpone_deload_checkpoint: {
        Args: { _week_id: string }
        Returns: undefined
      }
      push_lift_for_baseline: { Args: { _exercise: string }; Returns: string }
      push_rts_pct: { Args: { _reps: number; _rpe: number }; Returns: number }
      save_competition_attempts: {
        Args: { _attempts: Json; _mesocycle_id: string }
        Returns: undefined
      }
      search_athlete_profiles: {
        Args: { _query: string }
        Returns: {
          full_name: string
          id: string
        }[]
      }
      search_patient_profiles: {
        Args: { _query: string }
        Returns: {
          full_name: string
          id: string
        }[]
      }
      shift_mesocycle: {
        Args: { _cycle: string; _days: number; _from_week: number }
        Returns: number
      }
      split_planned_session: {
        Args: { _session_id: string; _target_date: string }
        Returns: string
      }
      undo_push: { Args: { _id: string }; Returns: undefined }
      volume_bench_back_up: {
        Args: { _mesocycle: string; _steps?: number }
        Returns: number
      }
    }
    Enums: {
      app_role: "coach" | "athlete" | "physio" | "patient" | "admin"
      cycle_status: "draft" | "active" | "archived"
      endurance_discipline: "run" | "bike" | "swim" | "other"
      endurance_mode: "quick" | "structured"
      external_provider: "garmin" | "strava"
      intensity_metric: "rpe" | "rir"
      plan_status: "draft" | "published"
      unavailability_reason: "sick" | "injured" | "other"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["coach", "athlete", "physio", "patient", "admin"],
      cycle_status: ["draft", "active", "archived"],
      endurance_discipline: ["run", "bike", "swim", "other"],
      endurance_mode: ["quick", "structured"],
      external_provider: ["garmin", "strava"],
      intensity_metric: ["rpe", "rir"],
      plan_status: ["draft", "published"],
      unavailability_reason: ["sick", "injured", "other"],
    },
  },
} as const
