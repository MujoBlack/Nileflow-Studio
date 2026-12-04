export interface Review {
  id: string;
  quote: string;
  name: string;
  role: string;
  initials: string;
  rating: number;
  /** short line lifted word for word from the quote, shown big in the spotlight */
  excerpt?: string;
  /** the words of the excerpt to colour teal */
  highlight?: string;
  /** small context tag next to the name */
  tag?: string;
  placeholder?: boolean;
}

export const reviews: Review[] = [
  {
    id: "r1",
    quote:
      "As a first time in the studio recording my first song, all I can say is that they are so good. The producer is so calm and he can literally create any type of beat, so I think my musical career begins here 👍",
    name: "Camilla Gonzo",
    role: "Google review",
    initials: "CG",
    rating: 5,
    excerpt: "The producer is so calm and he can literally create any type of beat",
    highlight: "any type of beat",
    tag: "First song",
  },
  {
    id: "r2",
    quote:
      "Had a great experience at Nile Flow House! TJ is seriously talented at what he does, and you can tell he knows his craft. Great creative space for anything audio. Definitely recommend checking it out!",
    name: "Calvin",
    role: "Google review",
    initials: "C",
    rating: 5,
    excerpt: "TJ is seriously talented at what he does, and you can tell he knows his craft",
    highlight: "seriously talented",
    tag: "Studio session",
  },
  {
    id: "r3",
    quote:
      "War mein erstes Mal vor nem Podcast-Mikro und ich war ehrlich gesagt ziemlich nervös. Die Jungs waren aber super entspannt und haben mir direkt die Nervosität genommen. Der Sound war echt gut und sie haben mir auch noch ein paar Tips gegeben, wie ich am besten ins Mikro spreche. Hat richtig Spass gemacht, komme auf jeden Fall wieder!",
    name: "Keshia P",
    role: "Google review",
    initials: "KP",
    rating: 5,
    excerpt: "Die Jungs waren aber super entspannt und haben mir direkt die Nervosität genommen",
    highlight: "super entspannt",
    tag: "Podcast",
  },
];

/** short lines from the reviews for the slow strip under the spotlight */
export const reviewPhrases: { lead: string; accent: string }[] = [
  { lead: "So", accent: "calm" },
  { lead: "Any type of", accent: "beat" },
  { lead: "Seriously", accent: "talented" },
  { lead: "Knows his", accent: "craft" },
  { lead: "My career", accent: "begins here" },
];
