export const SOURCE_LABEL = {
  WALK_IN: "Walk-in",
  PHONE: "Phone call",
  WHATSAPP: "WhatsApp",
  INSTAGRAM: "Instagram",
  FACEBOOK: "Facebook",
  GOOGLE: "Google",
  REFERRAL: "Referral",
  OTHER: "Other",
} as const;

export const ENQ_STATUS_LABEL = {
  NEW: "New",
  FOLLOW_UP: "Follow-up",
  JOINED: "Joined",
  NOT_INTERESTED: "Not interested",
} as const;

export const ENQ_STATUS_STYLE: Record<keyof typeof ENQ_STATUS_LABEL, string> = {
  NEW: "bg-sky-500/15 text-sky-300",
  FOLLOW_UP: "bg-yellow-500/15 text-yellow-300",
  JOINED: "bg-green-500/15 text-green-300",
  NOT_INTERESTED: "bg-neutral-500/20 text-neutral-400",
};

export const CHANNEL_LABEL = {
  CALL: "Call",
  WHATSAPP: "WhatsApp",
  VISIT: "Visit",
  SMS: "SMS",
  OTHER: "Other",
} as const;

export type SourceKey = keyof typeof SOURCE_LABEL;
export type EnqStatusKey = keyof typeof ENQ_STATUS_LABEL;
export type ChannelKey = keyof typeof CHANNEL_LABEL;

export const OPEN_STATUSES = ["NEW", "FOLLOW_UP"] as const;