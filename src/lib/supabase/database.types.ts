export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type TicketOutcome = "completed" | "pending" | "cancelled";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string;
          email: string;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      workspaces: {
        Row: {
          id: string;
          name: string;
          slug: string;
          owner_id: string;
          license: "trial" | "pro" | "enterprise";
          status: "active" | "archived";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          owner_id: string;
          license?: "trial" | "pro" | "enterprise";
          status?: "active" | "archived";
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          owner_id?: string;
          license?: "trial" | "pro" | "enterprise";
          status?: "active" | "archived";
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      workspace_members: {
        Row: {
          id: string;
          workspace_id: string;
          user_id: string;
          role_preset: string;
          status: "active" | "pending" | "disabled";
          invited_by: string | null;
          invited_at: string | null;
          joined_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          user_id: string;
          role_preset?: string;
          status?: "active" | "pending" | "disabled";
          invited_by?: string | null;
          invited_at?: string | null;
          joined_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          user_id?: string;
          role_preset?: string;
          status?: "active" | "pending" | "disabled";
          invited_by?: string | null;
          invited_at?: string | null;
          joined_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      workspace_member_permissions: {
        Row: {
          workspace_member_id: string;
          permission: string;
        };
        Insert: {
          workspace_member_id: string;
          permission: string;
        };
        Update: {
          workspace_member_id?: string;
          permission?: string;
        };
        Relationships: [];
      };
      workspace_clients: {
        Row: {
          id: string;
          workspace_id: string;
          data: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          data?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          data?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      workspace_tickets: {
        Row: {
          id: string;
          workspace_id: string;
          data: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          data?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          data?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      workspace_nps: {
        Row: {
          id: string;
          workspace_id: string;
          data: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          data?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          data?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      workspace_implantation_cards: {
        Row: {
          id: string;
          workspace_id: string;
          data: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          data?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          data?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      import_jobs: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          file_name: string;
          source_type: "csv" | "xlsx";
          status: string;
          total_rows: number;
          processed_rows: number;
          success_rows: number;
          failed_rows: number;
          options: Json;
          error_summary: string | null;
          started_at: string | null;
          finished_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          created_by: string;
          file_name: string;
          source_type: "csv" | "xlsx";
          status?: string;
          total_rows?: number;
          processed_rows?: number;
          success_rows?: number;
          failed_rows?: number;
          options?: Json;
          error_summary?: string | null;
          started_at?: string | null;
          finished_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          file_name?: string;
          source_type?: "csv" | "xlsx";
          status?: string;
          total_rows?: number;
          processed_rows?: number;
          success_rows?: number;
          failed_rows?: number;
          options?: Json;
          error_summary?: string | null;
          started_at?: string | null;
          finished_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          id: string;
          workspace_id: string | null;
          actor_user_id: string | null;
          entity_type: string;
          entity_id: string;
          action: string;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id?: string | null;
          actor_user_id?: string | null;
          entity_type: string;
          entity_id: string;
          action: string;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string | null;
          actor_user_id?: string | null;
          entity_type?: string;
          entity_id?: string;
          action?: string;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      whatsapp_connections: {
        Row: {
          workspace_id: string;
          api_url: string;
          instance_name: string;
          status: "disconnected" | "connecting" | "connected";
          phone_number: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          workspace_id: string;
          api_url: string;
          instance_name: string;
          status?: "disconnected" | "connecting" | "connected";
          phone_number?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          workspace_id?: string;
          api_url?: string;
          instance_name?: string;
          status?: "disconnected" | "connecting" | "connected";
          phone_number?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      chat_conversations: {
        Row: {
          id: string;
          workspace_id: string;
          remote_jid: string;
          contact_name: string;
          contact_phone: string;
          is_group: boolean;
          last_message_at: string;
          last_message_preview: string;
          unread_count: number;
          current_ticket_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          remote_jid: string;
          contact_name?: string;
          contact_phone?: string;
          is_group?: boolean;
          last_message_at?: string;
          last_message_preview?: string;
          unread_count?: number;
          current_ticket_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          remote_jid?: string;
          contact_name?: string;
          contact_phone?: string;
          is_group?: boolean;
          last_message_at?: string;
          last_message_preview?: string;
          unread_count?: number;
          current_ticket_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      chat_messages: {
        Row: {
          id: string;
          workspace_id: string;
          conversation_id: string;
          ticket_id: string | null;
          external_id: string | null;
          direction: "in" | "out";
          body: string;
          media_type: string | null;
          media_path: string | null;
          media_mime: string | null;
          sender_name: string | null;
          status: "pending" | "sent" | "delivered" | "read" | "failed";
          sent_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          conversation_id: string;
          ticket_id?: string | null;
          external_id?: string | null;
          direction: "in" | "out";
          body?: string;
          media_type?: string | null;
          media_path?: string | null;
          media_mime?: string | null;
          sender_name?: string | null;
          status?: "pending" | "sent" | "delivered" | "read" | "failed";
          sent_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          conversation_id?: string;
          ticket_id?: string | null;
          external_id?: string | null;
          direction?: "in" | "out";
          body?: string;
          media_type?: string | null;
          media_path?: string | null;
          media_mime?: string | null;
          sender_name?: string | null;
          status?: "pending" | "sent" | "delivered" | "read" | "failed";
          sent_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      chat_tickets: {
        Row: {
          id: string;
          workspace_id: string;
          conversation_id: string;
          number: number;
          status: "open" | "pending" | "resolved";
          assigned_to: string | null;
          opened_at: string;
          first_response_at: string | null;
          resolved_at: string | null;
          resolved_by: string | null;
          outcome: TicketOutcome | null;
          closing_note: string | null;
          closed_at: string | null;
          board_column_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          conversation_id: string;
          number?: number;
          status?: "open" | "pending" | "resolved";
          assigned_to?: string | null;
          opened_at?: string;
          first_response_at?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          outcome?: TicketOutcome | null;
          closing_note?: string | null;
          closed_at?: string | null;
          board_column_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          conversation_id?: string;
          number?: number;
          status?: "open" | "pending" | "resolved";
          assigned_to?: string | null;
          opened_at?: string;
          first_response_at?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          outcome?: TicketOutcome | null;
          closing_note?: string | null;
          closed_at?: string | null;
          board_column_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      chat_board_columns: {
        Row: {
          id: string;
          workspace_id: string;
          name: string;
          color: string;
          position: number;
          outcome: TicketOutcome | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          name: string;
          color?: string;
          position?: number;
          outcome?: TicketOutcome | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          name?: string;
          color?: string;
          position?: number;
          outcome?: TicketOutcome | null;
          created_at?: string;
        };
        Relationships: [];
      };
      chat_tags: {
        Row: {
          id: string;
          workspace_id: string;
          name: string;
          color: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          name: string;
          color?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          name?: string;
          color?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      chat_ticket_tags: {
        Row: { ticket_id: string; tag_id: string; workspace_id: string };
        Insert: { ticket_id: string; tag_id: string; workspace_id: string };
        Update: { ticket_id?: string; tag_id?: string; workspace_id?: string };
        Relationships: [];
      };
      chat_ticket_events: {
        Row: {
          id: string;
          workspace_id: string;
          ticket_id: string;
          event_type:
            | "opened"
            | "assigned"
            | "unassigned"
            | "closed"
            | "pending"
            | "reopened"
            | "resumed"
            | "moved"
            | "tag_added"
            | "tag_removed";
          actor_id: string | null;
          target_user_id: string | null;
          outcome: string | null;
          note: string | null;
          from_value: string | null;
          to_value: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_workspace_with_owner: {
        Args: {
          workspace_name: string;
          workspace_license?: string;
        };
        Returns: string;
      };
      is_workspace_member: {
        Args: { target_workspace_id: string };
        Returns: boolean;
      };
      member_has_permission: {
        Args: { target_workspace_id: string; target_permission: string };
        Returns: boolean;
      };
      chat_close_ticket: {
        Args: { p_ticket_id: string; p_outcome: string; p_note?: string | null };
        Returns: undefined;
      };
      chat_move_card: {
        Args: { p_ticket_id: string; p_column_id: string };
        Returns: undefined;
      };
      chat_ensure_board: {
        Args: { p_workspace_id: string };
        Returns: undefined;
      };
      chat_ticket_metrics: {
        Args: { p_workspace_id: string; p_from: string; p_to: string; p_tz?: string };
        Returns: Json;
      };
      chat_assign_ticket: {
        Args: { p_ticket_id: string; p_user_id: string | null };
        Returns: undefined;
      };
      chat_resolve_ticket: {
        Args: { p_ticket_id: string };
        Returns: undefined;
      };
      chat_reopen_ticket: {
        Args: { p_ticket_id: string };
        Returns: undefined;
      };
      is_workspace_owner: {
        Args: { target_workspace_id: string };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
