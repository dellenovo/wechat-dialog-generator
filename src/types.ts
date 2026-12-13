export interface ChatUser {
  id: number;
  name: string;
  avatar: string | null;
}

export type MessageType = 'text' | 'time' | 'image' | 'voice' | 'redpacket' | 'transfer' | 'location';

export interface ChatMessage {
  id: number;
  type: MessageType;
  senderId: number;
  content: string;
  params: {
    duration?: number;
    transcript?: string;
    amount?: string;
    remark?: string;
    /** Location share: POI / place name shown on the card. */
    title?: string;
    /** Location share: secondary address line. */
    address?: string;
    /** Optional WGS/GCJ latitude for future static-map APIs. */
    lat?: number;
    /** Optional WGS/GCJ longitude for future static-map APIs. */
    lng?: number;
    /** Static map preview image (data URL or same-origin path). Not a live map. */
    mapImage?: string;
  };
}

export interface PhoneSettings {
  platform: 'ios' | 'android';
  time: string;
  signal: number;
  secondarySignal: number;
  simMode: 'single' | 'dual';
  wifiEnabled: boolean;
  battery: number;
  contactName: string;
  unreadCount: number;
  selfBubbleColor: string;
  otherBubbleColor: string;
  backgroundColor: string;
  backgroundImage: string | null;
}
