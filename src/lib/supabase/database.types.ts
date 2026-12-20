
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "calendar_tokens": {
                  Row: {
                    "created_at": string,"token": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"token"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"token"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "calendar_tokens_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"event_comments": {
                  Row: {
                    "body": string,"created_at": string,"event_id": string,"group_id": string,"id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"event_id": string,"group_id": string,"id"?: string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"event_id"?: string,"group_id"?: string,"id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_comments_event_id_group_id_fkey"
      columns: ["event_id","group_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id","group_id"]
    },{
      foreignKeyName: "event_comments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"event_date_options": {
                  Row: {
                    "created_at": string,"end_date": string,"event_id": string,"group_id": string,"id": string,"start_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"end_date": string,"event_id": string,"group_id": string,"id"?: string,"start_date": string
                  }
                  Update: {
                    "created_at"?: string,"end_date"?: string,"event_id"?: string,"group_id"?: string,"id"?: string,"start_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_date_options_event_id_group_id_fkey"
      columns: ["event_id","group_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id","group_id"]
    }
                  ]
                },"event_date_votes": {
                  Row: {
                    "event_id": string,"group_id": string,"option_id": string,"response": Database["public"]['Enums']["rsvp_response"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id": string,"group_id": string,"option_id": string,"response": Database["public"]['Enums']["rsvp_response"],"user_id": string
                  }
                  Update: {
                    "event_id"?: string,"group_id"?: string,"option_id"?: string,"response"?: Database["public"]['Enums']["rsvp_response"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_date_votes_event_id_group_id_fkey"
      columns: ["event_id","group_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id","group_id"]
    },{
      foreignKeyName: "event_date_votes_option_id_event_id_fkey"
      columns: ["option_id","event_id"]
isOneToOne: false
      referencedRelation: "event_date_options"
      referencedColumns: ["id","event_id"]
    },{
      foreignKeyName: "event_date_votes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"event_photos": {
                  Row: {
                    "created_at": string,"event_id": string,"group_id": string,"id": string,"storage_path": string,"uploaded_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_id": string,"group_id": string,"id"?: string,"storage_path": string,"uploaded_by": string
                  }
                  Update: {
                    "created_at"?: string,"event_id"?: string,"group_id"?: string,"id"?: string,"storage_path"?: string,"uploaded_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_photos_event_id_group_id_fkey"
      columns: ["event_id","group_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id","group_id"]
    },{
      foreignKeyName: "event_photos_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"event_program_items": {
                  Row: {
                    "day": string,"description": string,"event_id": string,"group_id": string,"id": string,"is_alternative": boolean,"position": number,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"description"?: string,"event_id": string,"group_id": string,"id"?: string,"is_alternative"?: boolean,"position"?: number,"title": string
                  }
                  Update: {
                    "day"?: string,"description"?: string,"event_id"?: string,"group_id"?: string,"id"?: string,"is_alternative"?: boolean,"position"?: number,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_program_items_event_id_group_id_fkey"
      columns: ["event_id","group_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id","group_id"]
    }
                  ]
                },"event_rsvps": {
                  Row: {
                    "event_id": string,"group_id": string,"response": Database["public"]['Enums']["rsvp_response"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id": string,"group_id": string,"response": Database["public"]['Enums']["rsvp_response"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "event_id"?: string,"group_id"?: string,"response"?: Database["public"]['Enums']["rsvp_response"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_rsvps_event_id_group_id_fkey"
      columns: ["event_id","group_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id","group_id"]
    },{
      foreignKeyName: "event_rsvps_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "cover_image": string | null,"cover_photo_id": string | null,"created_at": string,"created_by": string,"description": string,"end_date": string | null,"end_time": string | null,"group_id": string,"id": string,"location_text": string | null,"location_url": string | null,"start_date": string | null,"start_time": string | null,"status": Database["public"]['Enums']["event_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cover_image"?: string | null,"cover_photo_id"?: string | null,"created_at"?: string,"created_by": string,"description"?: string,"end_date"?: string | null,"end_time"?: string | null,"group_id": string,"id"?: string,"location_text"?: string | null,"location_url"?: string | null,"start_date"?: string | null,"start_time"?: string | null,"status"?: Database["public"]['Enums']["event_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "cover_image"?: string | null,"cover_photo_id"?: string | null,"created_at"?: string,"created_by"?: string,"description"?: string,"end_date"?: string | null,"end_time"?: string | null,"group_id"?: string,"id"?: string,"location_text"?: string | null,"location_url"?: string | null,"start_date"?: string | null,"start_time"?: string | null,"status"?: Database["public"]['Enums']["event_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_cover_photo_fk"
      columns: ["cover_photo_id","id"]
isOneToOne: false
      referencedRelation: "event_photos"
      referencedColumns: ["id","event_id"]
    },{
      foreignKeyName: "events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"dutch_games": {
                  Row: {
                    "created_at": string,"created_by": string,"group_id": string,"id": string,"target_score": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"group_id": string,"id"?: string,"target_score"?: number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"group_id"?: string,"id"?: string,"target_score"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "dutch_games_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dutch_games_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"dutch_players": {
                  Row: {
                    "game_id": string,"group_id": string,"guest_name": string | null,"id": string,"position": number,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "game_id": string,"group_id": string,"guest_name"?: string | null,"id"?: string,"position": number,"user_id"?: string | null
                  }
                  Update: {
                    "game_id"?: string,"group_id"?: string,"guest_name"?: string | null,"id"?: string,"position"?: number,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "dutch_players_game_id_group_id_fkey"
      columns: ["game_id","group_id"]
isOneToOne: false
      referencedRelation: "dutch_games"
      referencedColumns: ["id","group_id"]
    },{
      foreignKeyName: "dutch_players_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"dutch_rounds": {
                  Row: {
                    "created_at": string,"created_by": string,"game_id": string,"group_id": string,"round_number": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"game_id": string,"group_id": string,"round_number": number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"game_id"?: string,"group_id"?: string,"round_number"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "dutch_rounds_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dutch_rounds_game_id_group_id_fkey"
      columns: ["game_id","group_id"]
isOneToOne: false
      referencedRelation: "dutch_games"
      referencedColumns: ["id","group_id"]
    }
                  ]
                },"dutch_scores": {
                  Row: {
                    "game_id": string,"group_id": string,"player_id": string,"points": number,"round_number": number
                  }
                  ComputedFields: never
                  Insert: {
                    "game_id": string,"group_id": string,"player_id": string,"points": number,"round_number": number
                  }
                  Update: {
                    "game_id"?: string,"group_id"?: string,"player_id"?: string,"points"?: number,"round_number"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "dutch_scores_game_id_group_id_fkey"
      columns: ["game_id","group_id"]
isOneToOne: false
      referencedRelation: "dutch_games"
      referencedColumns: ["id","group_id"]
    },{
      foreignKeyName: "dutch_scores_game_id_player_id_fkey"
      columns: ["game_id","player_id"]
isOneToOne: false
      referencedRelation: "dutch_players"
      referencedColumns: ["game_id","id"]
    },{
      foreignKeyName: "dutch_scores_game_id_round_number_fkey"
      columns: ["game_id","round_number"]
isOneToOne: false
      referencedRelation: "dutch_rounds"
      referencedColumns: ["game_id","round_number"]
    }
                  ]
                },"flip7_games": {
                  Row: {
                    "created_at": string,"created_by": string,"group_id": string,"id": string,"target_score": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"group_id": string,"id"?: string,"target_score"?: number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"group_id"?: string,"id"?: string,"target_score"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "flip7_games_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "flip7_games_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"flip7_players": {
                  Row: {
                    "game_id": string,"group_id": string,"guest_name": string | null,"id": string,"position": number,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "game_id": string,"group_id": string,"guest_name"?: string | null,"id"?: string,"position": number,"user_id"?: string | null
                  }
                  Update: {
                    "game_id"?: string,"group_id"?: string,"guest_name"?: string | null,"id"?: string,"position"?: number,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "flip7_players_game_id_group_id_fkey"
      columns: ["game_id","group_id"]
isOneToOne: false
      referencedRelation: "flip7_games"
      referencedColumns: ["id","group_id"]
    },{
      foreignKeyName: "flip7_players_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"flip7_rounds": {
                  Row: {
                    "created_at": string,"created_by": string,"game_id": string,"group_id": string,"round_number": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"game_id": string,"group_id": string,"round_number": number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"game_id"?: string,"group_id"?: string,"round_number"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "flip7_rounds_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "flip7_rounds_game_id_group_id_fkey"
      columns: ["game_id","group_id"]
isOneToOne: false
      referencedRelation: "flip7_games"
      referencedColumns: ["id","group_id"]
    }
                  ]
                },"flip7_scores": {
                  Row: {
                    "game_id": string,"group_id": string,"player_id": string,"points": number,"round_number": number
                  }
                  ComputedFields: never
                  Insert: {
                    "game_id": string,"group_id": string,"player_id": string,"points": number,"round_number": number
                  }
                  Update: {
                    "game_id"?: string,"group_id"?: string,"player_id"?: string,"points"?: number,"round_number"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "flip7_scores_game_id_group_id_fkey"
      columns: ["game_id","group_id"]
isOneToOne: false
      referencedRelation: "flip7_games"
      referencedColumns: ["id","group_id"]
    },{
      foreignKeyName: "flip7_scores_game_id_player_id_fkey"
      columns: ["game_id","player_id"]
isOneToOne: false
      referencedRelation: "flip7_players"
      referencedColumns: ["game_id","id"]
    },{
      foreignKeyName: "flip7_scores_game_id_round_number_fkey"
      columns: ["game_id","round_number"]
isOneToOne: false
      referencedRelation: "flip7_rounds"
      referencedColumns: ["game_id","round_number"]
    }
                  ]
                },"group_invites": {
                  Row: {
                    "created_at": string,"created_by": string,"expires_at": string,"group_id": string,"id": string,"revoked_at": string | null,"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"expires_at"?: string,"group_id": string,"id"?: string,"revoked_at"?: string | null,"token"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"expires_at"?: string,"group_id"?: string,"id"?: string,"revoked_at"?: string | null,"token"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_invites_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_invites_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"group_members": {
                  Row: {
                    "group_id": string,"joined_at": string,"role": Database["public"]['Enums']["group_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"joined_at"?: string,"role"?: Database["public"]['Enums']["group_role"],"user_id": string
                  }
                  Update: {
                    "group_id"?: string,"joined_at"?: string,"role"?: Database["public"]['Enums']["group_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_members_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "created_at": string,"created_by": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "groups_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"photo_likes": {
                  Row: {
                    "created_at": string,"group_id": string,"photo_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"group_id": string,"photo_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"group_id"?: string,"photo_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "photo_likes_photo_id_fkey"
      columns: ["photo_id"]
isOneToOne: false
      referencedRelation: "event_photos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "photo_likes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"pinboard_posts": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"group_id": string,"id": string,"pinned": boolean,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"body"?: string,"created_at"?: string,"group_id": string,"id"?: string,"pinned"?: boolean,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"group_id"?: string,"id"?: string,"pinned"?: boolean,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pinboard_posts_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pinboard_posts_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"poll_options": {
                  Row: {
                    "group_id": string,"id": string,"label": string,"poll_id": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"id"?: string,"label": string,"poll_id": string,"position": number
                  }
                  Update: {
                    "group_id"?: string,"id"?: string,"label"?: string,"poll_id"?: string,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "poll_options_poll_id_group_id_fkey"
      columns: ["poll_id","group_id"]
isOneToOne: false
      referencedRelation: "polls"
      referencedColumns: ["id","group_id"]
    }
                  ]
                },"poll_votes": {
                  Row: {
                    "created_at": string,"group_id": string,"option_id": string,"poll_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"group_id": string,"option_id": string,"poll_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"group_id"?: string,"option_id"?: string,"poll_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "poll_votes_option_id_poll_id_fkey"
      columns: ["option_id","poll_id"]
isOneToOne: false
      referencedRelation: "poll_options"
      referencedColumns: ["id","poll_id"]
    },{
      foreignKeyName: "poll_votes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"polls": {
                  Row: {
                    "closed": boolean,"created_at": string,"created_by": string,"group_id": string,"id": string,"multiple": boolean,"question": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed"?: boolean,"created_at"?: string,"created_by": string,"group_id": string,"id"?: string,"multiple"?: boolean,"question": string
                  }
                  Update: {
                    "closed"?: boolean,"created_at"?: string,"created_by"?: string,"group_id"?: string,"id"?: string,"multiple"?: boolean,"question"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "polls_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "polls_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"display_name": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"display_name": string,"id": string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"display_name"?: string,"id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"trips": {
                  Row: {
                    "created_at": string,"created_by": string,"group_id": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"group_id": string,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"group_id"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: []
                },"trip_members": {
                  Row: {
                    "group_id": string,"trip_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"trip_id": string,"user_id": string
                  }
                  Update: {
                    "group_id"?: string,"trip_id"?: string,"user_id"?: string
                  }
                  Relationships: []
                },"expenses": {
                  Row: {
                    "amount_cents": number,"category": string,"created_at": string,"created_by": string,"description": string,"expense_date": string,"needs_review": boolean,"note": string | null,"group_id": string,"id": string,"paid_by": string,"trip_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"category"?: string,"created_at"?: string,"created_by": string,"description": string,"expense_date"?: string,"needs_review"?: boolean,"note"?: string | null,"group_id": string,"id"?: string,"paid_by": string,"trip_id"?: string | null
                  }
                  Update: {
                    "amount_cents"?: number,"category"?: string,"created_at"?: string,"created_by"?: string,"description"?: string,"expense_date"?: string,"needs_review"?: boolean,"note"?: string | null,"group_id"?: string,"id"?: string,"paid_by"?: string,"trip_id"?: string | null
                  }
                  Relationships: []
                },"expense_shares": {
                  Row: {
                    "expense_id": string,"group_id": string,"share_cents": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "expense_id": string,"group_id": string,"share_cents": number,"user_id": string
                  }
                  Update: {
                    "expense_id"?: string,"group_id"?: string,"share_cents"?: number,"user_id"?: string
                  }
                  Relationships: []
                },"expense_comments": {
                  Row: {
                    "body": string,"created_at": string,"expense_id": string,"group_id": string,"id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"expense_id": string,"group_id": string,"id"?: string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"expense_id"?: string,"group_id"?: string,"id"?: string,"user_id"?: string
                  }
                  Relationships: []
                },"expense_activity": {
                  Row: {
                    "actor_id": string | null,"amount_cents": number | null,"created_at": string,"group_id": string,"id": string,"kind": string,"summary": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"amount_cents"?: number | null,"created_at"?: string,"group_id": string,"id"?: string,"kind": string,"summary": string
                  }
                  Update: {
                    "actor_id"?: string | null,"amount_cents"?: number | null,"created_at"?: string,"group_id"?: string,"id"?: string,"kind"?: string,"summary"?: string
                  }
                  Relationships: []
                },"settlements": {
                  Row: {
                    "amount_cents": number,"created_at": string,"created_by": string,"from_user": string,"group_id": string,"id": string,"to_user": string,"trip_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"created_by": string,"from_user": string,"group_id": string,"id"?: string,"to_user": string,"trip_id"?: string | null
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"created_by"?: string,"from_user"?: string,"group_id"?: string,"id"?: string,"to_user"?: string,"trip_id"?: string | null
                  }
                  Relationships: []
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_expense_comment":
{ Args: { "p_body": string,"p_expense_id": string }; Returns: string
                           },
"update_expense":
{ Args: { "p_amounts": (number)[],"p_amount_cents": number,"p_category"?: string,"p_description": string,"p_expense_date": string,"p_expense_id": string,"p_note"?: string | null,"p_paid_by": string,"p_user_ids": (string)[] }; Returns: undefined
                           },
"update_trip":
{ Args: { "p_member_ids": (string)[],"p_name": string,"p_trip_id": string }; Returns: undefined
                           },
"create_trip":
{ Args: { "p_group_id": string,"p_member_ids": (string)[],"p_name": string }; Returns: string
                           },
"create_expense":
{ Args: { "p_amounts": (number)[],"p_amount_cents": number,"p_category"?: string,"p_note"?: string | null,"p_description": string,"p_expense_date": string,"p_group_id": string,"p_paid_by": string,"p_trip_id": string | null,"p_user_ids": (string)[] }; Returns: string
                           },
"create_settlement":
{ Args: { "p_amount_cents": number,"p_from_user": string,"p_group_id": string,"p_to_user": string,"p_trip_id": string | null }; Returns: string
                           },
"accept_invite":
{ Args: { "p_token": string }; Returns: string
                           },
"add_dutch_round":
{ Args: { "p_game_id": string,"p_scores": Json }; Returns: number
                           },
"add_flip7_round":
{ Args: { "p_game_id": string,"p_scores": Json }; Returns: number
                           },
"calendar_feed_events":
{ Args: { "p_token": string }; Returns: {
              "description": string,"end_date": string,"end_time": string,"group_name": string,"id": string,"location_text": string,"location_url": string,"start_date": string,"start_time": string,"title": string,"updated_at": string
            }[]
                           },
"can_manage_event":
{ Args: { "p_event_id": string }; Returns: boolean
                           },
"cast_poll_vote":
{ Args: { "p_option_id": string,"p_selected": boolean }; Returns: undefined
                           },
"confirm_event_date":
{ Args: { "p_option_id": string }; Returns: undefined
                           },
"create_dutch_game":
{ Args: { "p_group_id": string,"p_guest_names": (string)[],"p_member_ids": (string)[],"p_target_score"?: number }; Returns: string
                           },
"create_flip7_game":
{ Args: { "p_group_id": string,"p_guest_names": (string)[],"p_member_ids": (string)[],"p_target_score"?: number }; Returns: string
                           },
"create_group":
{ Args: { "p_name": string }; Returns: string
                           },
"create_poll":
{ Args: { "p_group_id": string,"p_multiple": boolean,"p_options": (string)[],"p_question": string }; Returns: string
                           },
"delete_last_dutch_round":
{ Args: { "p_game_id": string }; Returns: undefined
                           },
"delete_last_flip7_round":
{ Args: { "p_game_id": string }; Returns: undefined
                           },
"get_calendar_token":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"get_invite_preview":
{ Args: { "p_token": string }; Returns: {
              "already_member": boolean,"group_id": string,"group_name": string
            }[]
                           },
"is_group_admin":
{ Args: { "p_group_id": string }; Returns: boolean
                           },
"is_group_member":
{ Args: { "p_group_id": string }; Returns: boolean
                           },
"is_group_orga":
{ Args: { "p_group_id": string }; Returns: boolean
                           },
"is_member_of_group":
{ Args: { "p_group_id": string,"p_user_id": string }; Returns: boolean
                           },
"replace_last_dutch_round":
{ Args: { "p_game_id": string,"p_scores": Json }; Returns: number
                           },
"replace_last_flip7_round":
{ Args: { "p_game_id": string,"p_scores": Json }; Returns: number
                           },
"rotate_calendar_token":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"set_member_role":
{ Args: { "p_group_id": string,"p_role": Database["public"]['Enums']["group_role"],"p_user_id": string }; Returns: undefined
                           },
"shares_group_with":
{ Args: { "p_user_id": string }; Returns: boolean
                           },
"storage_path_group":
{ Args: { "p_name": string }; Returns: string
                           }
          }
          Enums: {
            "event_status": "planning"|"confirmed","group_role": "owner"|"admin"|"member"|"orga","rsvp_response": "yes"|"maybe"|"no"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "event_status": ["planning", "confirmed"],"group_role": ["owner", "admin", "member", "orga"],"rsvp_response": ["yes", "maybe", "no"]
          }
        }
} as const
