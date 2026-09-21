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
      companies: {
        Row: {
          created_at: string
          description: string
          id: string
          industry: string
          logo_url: string | null
          name: string
          website: string | null
        }
        Insert: {
          created_at?: string
          description?: string
          id?: string
          industry?: string
          logo_url?: string | null
          name: string
          website?: string | null
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          industry?: string
          logo_url?: string | null
          name?: string
          website?: string | null
        }
        Relationships: []
      }
      company_members: {
        Row: {
          company_id: string
          created_at: string
          employer_id: string
          role: string
          title: string
        }
        Insert: {
          company_id: string
          created_at?: string
          employer_id: string
          role?: string
          title?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          employer_id?: string
          role?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_members_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      connections: {
        Row: {
          created_at: string
          field: string
          id: string
          introduced_by_id: string | null
          name: string
          role: string
          school: string
          tech_stack: string[]
          user_id: string
        }
        Insert: {
          created_at?: string
          field: string
          id?: string
          introduced_by_id?: string | null
          name: string
          role: string
          school?: string
          tech_stack?: string[]
          user_id: string
        }
        Update: {
          created_at?: string
          field?: string
          id?: string
          introduced_by_id?: string | null
          name?: string
          role?: string
          school?: string
          tech_stack?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "connections_introduced_by_id_fkey"
            columns: ["introduced_by_id"]
            isOneToOne: false
            referencedRelation: "connections"
            referencedColumns: ["id"]
          },
        ]
      }
      employer_saved_candidates: {
        Row: {
          candidate_id: string
          created_at: string
          employer_id: string
        }
        Insert: {
          candidate_id: string
          created_at?: string
          employer_id: string
        }
        Update: {
          candidate_id?: string
          created_at?: string
          employer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employer_saved_candidates_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      internships: {
        Row: {
          category: string
          company_name: string
          created_at: string
          description: string
          id: string
          is_exclusive: boolean
          location: string
          major_match: string[]
          posted: string | null
          required_skills: string[]
          role_title: string
          tags: string[]
          updated_at: string
        }
        Insert: {
          category: string
          company_name: string
          created_at?: string
          description?: string
          id: string
          is_exclusive?: boolean
          location?: string
          major_match?: string[]
          posted?: string | null
          required_skills?: string[]
          role_title: string
          tags?: string[]
          updated_at?: string
        }
        Update: {
          category?: string
          company_name?: string
          created_at?: string
          description?: string
          id?: string
          is_exclusive?: boolean
          location?: string
          major_match?: string[]
          posted?: string | null
          required_skills?: string[]
          role_title?: string
          tags?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      orbit_layout: {
        Row: {
          snapshot: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          snapshot?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          snapshot?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      orbit_presets: {
        Row: {
          created_at: string
          field: string
          id: string
          name: string
          payload: Json
          user_id: string
        }
        Insert: {
          created_at?: string
          field: string
          id?: string
          name: string
          payload?: Json
          user_id: string
        }
        Update: {
          created_at?: string
          field?: string
          id?: string
          name?: string
          payload?: Json
          user_id?: string
        }
        Relationships: []
      }
      orbit_share_tokens: {
        Row: {
          created_at: string
          display_name: string
          enabled: boolean
          token: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name?: string
          enabled?: boolean
          token?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          enabled?: boolean
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          account_type: string
          age_range: string
          avatar_src: string | null
          banner_src: string | null
          bio: string
          certs: string
          created_at: string
          discoverable: boolean
          gpa: string
          grad_year: string
          id: string
          major: string
          name: string
          projects: Json
          soft_skills: Json
          status_text: string
          tagline: string
          technical_skills: Json
          university: string
          updated_at: string
          years_exp: string
        }
        Insert: {
          account_type?: string
          age_range?: string
          avatar_src?: string | null
          banner_src?: string | null
          bio?: string
          certs?: string
          created_at?: string
          discoverable?: boolean
          gpa?: string
          grad_year?: string
          id: string
          major?: string
          name?: string
          projects?: Json
          soft_skills?: Json
          status_text?: string
          tagline?: string
          technical_skills?: Json
          university?: string
          updated_at?: string
          years_exp?: string
        }
        Update: {
          account_type?: string
          age_range?: string
          avatar_src?: string | null
          banner_src?: string | null
          bio?: string
          certs?: string
          created_at?: string
          discoverable?: boolean
          gpa?: string
          grad_year?: string
          id?: string
          major?: string
          name?: string
          projects?: Json
          soft_skills?: Json
          status_text?: string
          tagline?: string
          technical_skills?: Json
          university?: string
          updated_at?: string
          years_exp?: string
        }
        Relationships: []
      }
      resume_experience: {
        Row: {
          bullets: string[]
          company: string
          created_at: string
          dates: string
          id: string
          location: string
          order_index: number
          resume_id: string
          title: string
          user_id: string
        }
        Insert: {
          bullets?: string[]
          company?: string
          created_at?: string
          dates?: string
          id?: string
          location?: string
          order_index?: number
          resume_id: string
          title?: string
          user_id: string
        }
        Update: {
          bullets?: string[]
          company?: string
          created_at?: string
          dates?: string
          id?: string
          location?: string
          order_index?: number
          resume_id?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resume_experience_resume_id_fkey"
            columns: ["resume_id"]
            isOneToOne: false
            referencedRelation: "resumes"
            referencedColumns: ["id"]
          },
        ]
      }
      resume_projects: {
        Row: {
          created_at: string
          dates: string
          description: string
          id: string
          name: string
          order_index: number
          resume_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          dates?: string
          description?: string
          id?: string
          name?: string
          order_index?: number
          resume_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          dates?: string
          description?: string
          id?: string
          name?: string
          order_index?: number
          resume_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resume_projects_resume_id_fkey"
            columns: ["resume_id"]
            isOneToOne: false
            referencedRelation: "resumes"
            referencedColumns: ["id"]
          },
        ]
      }
      resumes: {
        Row: {
          certifications: string
          coursework: string
          created_at: string
          degree: string
          email: string
          full_name: string
          gpa: string
          grad_date: string
          high_school: string
          hs_grad_year: string
          id: string
          linkedin: string
          location: string
          phone: string
          school: string
          skills: string[]
          summary: string
          updated_at: string
          user_id: string
        }
        Insert: {
          certifications?: string
          coursework?: string
          created_at?: string
          degree?: string
          email?: string
          full_name?: string
          gpa?: string
          grad_date?: string
          high_school?: string
          hs_grad_year?: string
          id?: string
          linkedin?: string
          location?: string
          phone?: string
          school?: string
          skills?: string[]
          summary?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          certifications?: string
          coursework?: string
          created_at?: string
          degree?: string
          email?: string
          full_name?: string
          gpa?: string
          grad_date?: string
          high_school?: string
          hs_grad_year?: string
          id?: string
          linkedin?: string
          location?: string
          phone?: string
          school?: string
          skills?: string[]
          summary?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      roadmap_state: {
        Row: {
          state: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          state?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          state?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      skill_gap_analyses: {
        Row: {
          company: string
          created_at: string
          fingerprint: string
          jd_text: string
          job_title: string
          result: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          company?: string
          created_at?: string
          fingerprint: string
          jd_text: string
          job_title?: string
          result: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          company?: string
          created_at?: string
          fingerprint?: string
          jd_text?: string
          job_title?: string
          result?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      stella_conversations: {
        Row: {
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      stella_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stella_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "stella_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_quotas: {
        Row: {
          bucket: string
          last_used_at: string
          used: number
          user_id: string
          window_day: string
        }
        Insert: {
          bucket: string
          last_used_at?: string
          used?: number
          user_id: string
          window_day: string
        }
        Update: {
          bucket?: string
          last_used_at?: string
          used?: number
          user_id?: string
          window_day?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      consume_daily_quota: {
        Args: { p_bucket: string; p_daily_cap: number }
        Returns: boolean
      }
      get_public_orbit: {
        Args: { p_token: string }
        Returns: {
          created_at: string
          field: string
          id: string
          introduced_by_id: string
          name: string
          role: string
          school: string
          tech_stack: string[]
          user_id: string
        }[]
      }
      is_company_admin: {
        Args: { target_company_id: string }
        Returns: boolean
      }
      is_employer: { Args: never; Returns: boolean }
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
