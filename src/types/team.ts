// 产品成员相关类型定义

export interface User {
  id: number;
  username: string;
  email: string;
  avatar?: string;
  github_id?: string;
  is_admin: boolean;
  is_banned: boolean;
  last_login_at?: string;
  created_at: string;
  updated_at: string;
}

export interface ProductMember {
  id: number;
  product_id: number;
  user_id: number;
  role: string; // 'owner' | 'member' | 'admin'
  created_at: string;
  updated_at: string;
  user: User;
}

export interface ProductInvitation {
  id: number;
  uuid: string;
  product_id: number;
  inviter_id: number;
  invitee_email: string;
  invitee_id?: number;
  role: string;
  status: 'pending' | 'accepted' | 'rejected' | 'expired' | 'canceled';
  message?: string;
  expires_at: string;
  accepted_at?: string;
  rejected_at?: string;
  created_at: string;
  updated_at: string;
  product: {
    id: number;
    name: string;
    description?: string;
  };
  inviter: User;
  invitee?: User;
}

export interface Message {
  id: number;
  type: 'product_invitation' | 'system' | 'notification';
  sender_id?: number;
  receiver_id: number;
  title: string;
  content: string;
  status: 'unread' | 'read';
  related_id?: number;
  related_type?: string;
  extra_data?: string;
  expires_at?: string;
  created_at: string;
  updated_at: string;
  sender?: User;
  receiver: User;
}

export interface InviteMemberFormData {
  inviteeEmail: string;
  role: string;
  message?: string;
}

export interface TeamManagementProps {
  productId: number;
  isOwner: boolean;
}
