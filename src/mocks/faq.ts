export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const faq: FaqItem[] = [
  {
    id: "first-time",
    question: "Never been in a studio. Is that okay?",
    answer:
      "Yes. Most of our sessions are with people recording for the first time. We'll show you around, set the levels and guide every take.",
  },
  {
    id: "bring",
    question: "What should I bring?",
    answer:
      "Your lyrics, your reference tracks on your phone, and any instrument you want to play. Drinks and all studio gear are here.",
  },
  {
    id: "payment",
    question: "How does payment work?",
    answer:
      "Nothing is paid online. You pay at the studio at the end of your session, in cash or by TWINT.",
  },
  {
    id: "reschedule",
    question: "Can I move or cancel my booking?",
    answer:
      "Yes. It's free up to 48 hours before your start time. Just reply to your confirmation email or message us on WhatsApp.",
  },
  {
    id: "find-us",
    question: "How do I find you?",
    answer:
      "Dolderstrasse 71, 8032 Zürich. The studio is in the attic — follow the path to the door and ring the bell.",
  },
];