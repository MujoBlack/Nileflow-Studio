export interface TeamMember {
  id: string;
  name: string;
  role: string;
  bio: string;
  asset: string | null;
  icon: string;
  links: { label: string; href: string }[];
  group: "core" | "players";
  instrument?: string;
  /** Short label shown on the photo. */
  tag?: string;
}

export const team: TeamMember[] = [
  {
    id: "tom",
    name: "Tee J",
    tag: "Producer",
    role: "Founder · Producer & Mix Engineer",
    bio: "The mind behind the Nile Flow House sound: he builds the beat, produces the vocal and mixes every record until it hits.",
    asset: "team",
    icon: "ri-user-star-line",
    links: [
      { label: "Spotify", href: "https://open.spotify.com/artist/2KC4q2DkXcvCtx4jMEuck8" },
      { label: "Instagram", href: "https://www.instagram.com/tee.j.beatz/" },
      { label: "YouTube", href: "https://www.youtube.com/@tee_j_beatz" },
    ],
    group: "core",
  },
  {
    id: "elena",
    name: "Jenva Eyo",
    tag: "Artist",
    role: "Founder · Dancehall & Afrobeat Artist",
    bio: "A celebrated dancehall and Afrobeat voice in Uganda and Switzerland, with shows in more than 11 cities around the world.",
    asset: "teamJenva",
    icon: "ri-user-voice-line",
    links: [
      { label: "Spotify", href: "https://open.spotify.com/artist/1pWcaVS7oJ3XLjKMk3dm11" },
      { label: "Instagram", href: "https://www.instagram.com/jenvaa_/" },
      { label: "YouTube", href: "https://www.youtube.com/@JenvaEyo" },
    ],
    group: "core",
  },
  {
    id: "coco",
    name: "Cocothefruit",
    tag: "Songwriter",
    role: "Singer · Songwriter",
    bio: "Songs that start with a feeling and end with a hook. Coco writes and sings her own music, and helps artists in the room find the words and the melody.",
    asset: "teamCoco",
    icon: "ri-mic-line",
    links: [
      { label: "Instagram", href: "https://www.instagram.com/cocothefruit/" },
      { label: "TikTok", href: "https://www.tiktok.com/@cocothefruit" },
    ],
    group: "core",
  },
  {
    id: "player-guitar",
    name: "Sandro Keller",
    role: "Session guitarist",
    bio: "Fingerstyle, ambient textures and tight funk rhythm parts, tracked in-house.",
    asset: null,
    icon: "ri-music-2-line",
    links: [{ label: "Instagram", href: "https://instagram.com/" }],
    group: "players",
    instrument: "Guitar",
  },
  {
    id: "player-keys",
    name: "Nadia Vogel",
    role: "Session keys & strings",
    bio: "Piano, Rhodes and string arrangements for artists who want a warmer record.",
    asset: null,
    icon: "ri-album-line",
    links: [{ label: "Spotify", href: "https://open.spotify.com/" }],
    group: "players",
    instrument: "Keys",
  },
  {
    id: "player-drums",
    name: "Tomas Frei",
    role: "Session drummer",
    bio: "Live drums and percussion, tracked in the room or programmed to match your reference.",
    asset: null,
    icon: "ri-equalizer-line",
    links: [{ label: "YouTube", href: "https://youtube.com/" }],
    group: "players",
    instrument: "Drums",
  },
];