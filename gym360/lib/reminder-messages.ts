// Message templates for one-tap WhatsApp / SMS reminders
export const GYM = { name: "B FIT ZONE", phone: "97912 75748" };

export type Kind = "EXPIRING" | "EXPIRED" | "PAYMENT_DUE" | "BIRTHDAY" | "ABSENT" | "ENQUIRY_FOLLOWUP";
export type Lang = "en" | "ta";

export const KIND_LABEL: Record<Kind, string> = {
  EXPIRING: "Expiring soon",
  EXPIRED: "Expired",
  PAYMENT_DUE: "Payment pending",
  BIRTHDAY: "Birthday",
  ABSENT: "Not coming",
  ENQUIRY_FOLLOWUP: "Enquiry follow-up",
};

type Vars = { name: string; isMinor: boolean; date?: string; amount?: string };

export function buildMessage(kind: Kind, lang: Lang, v: Vars): string {
  const sign = `– ${GYM.name} (${GYM.phone})`;

  if (lang === "ta") {
    const hi = v.isMinor ? `${v.name} அவர்களின் பெற்றோருக்கு வணக்கம்,` : `வணக்கம் ${v.name},`;
    const your = v.isMinor ? `${v.name} அவர்களின்` : "உங்கள்";
    switch (kind) {
      case "EXPIRING":
        return `${hi} ${your} ${GYM.name} உறுப்பினர் சேர்க்கை ${v.date} அன்று முடிவடைகிறது. தொடர்ந்து பயிற்சி செய்ய தயவுசெய்து புதுப்பிக்கவும். ${sign}`;
      case "EXPIRED":
        return `${hi} ${your} உறுப்பினர் சேர்க்கை ${v.date} அன்று முடிவடைந்தது. மீண்டும் ஜிம்மில் பார்க்க ஆவலாக உள்ளோம்! ${sign}`;
      case "PAYMENT_DUE":
        return `${hi} ${your} நிலுவைத் தொகை ${v.amount}. வசதியான நேரத்தில் செலுத்தவும். நன்றி! ${sign}`;
      case "BIRTHDAY":
        return v.isMinor
          ? `${hi} ${v.name}-க்கு இனிய பிறந்தநாள் வாழ்த்துகள்! 🎂 ${sign}`
          : `இனிய பிறந்தநாள் வாழ்த்துகள் ${v.name}! 🎂 ஆரோக்கியமும் மகிழ்ச்சியும் நிறைந்த ஆண்டாக அமையட்டும். ${sign}`;
      case "ABSENT":
        return `${hi} சில நாட்களாக ${v.isMinor ? v.name + "-ஐ" : "உங்களை"} ஜிம்மில் காணவில்லை. நலமாக இருக்கிறீர்களா? விரைவில் வாருங்கள்! ${sign}`;
      case "ENQUIRY_FOLLOWUP":
        return `${hi} ${GYM.name} பற்றி விசாரித்ததற்கு நன்றி. சேர ஏதேனும் உதவி தேவையா? ${sign}`;
    }
  }

  const hi = v.isMinor ? `Dear parent of ${v.name},` : `Hi ${v.name},`;
  const your = v.isMinor ? `${v.name}'s` : "your";
  switch (kind) {
    case "EXPIRING":
      return `${hi} ${your} ${GYM.name} membership ends on ${v.date}. Please renew to keep training without a break. ${sign}`;
    case "EXPIRED":
      return `${hi} ${your} membership ended on ${v.date}. We'd love to see ${v.isMinor ? v.name : "you"} back at the gym! ${sign}`;
    case "PAYMENT_DUE":
      return `${hi} a balance of ${v.amount} is pending on ${your} membership. Please pay at your convenience. Thank you! ${sign}`;
    case "BIRTHDAY":
      return v.isMinor
        ? `${hi} wishing ${v.name} a very happy birthday! 🎂 ${sign}`
        : `Happy birthday ${v.name}! 🎂 Wishing you a healthy and happy year ahead. ${sign}`;
    case "ABSENT":
      return `${hi} we haven't seen ${v.isMinor ? v.name : "you"} at the gym for a few days. Hope all is well. See you soon! ${sign}`;
    case "ENQUIRY_FOLLOWUP":
      return `${hi} thank you for your enquiry at ${GYM.name}. Can we help you join? ${sign}`;
  }
}

/** WhatsApp link with the message already typed */
export function whatsappLink(mobile: string, text: string) {
  return `https://wa.me/91${mobile}?text=${encodeURIComponent(text)}`;
}

/** SMS link with the message already typed (works on phones) */
export function smsLink(mobile: string, text: string) {
  return `sms:+91${mobile}?body=${encodeURIComponent(text)}`;
}