import { colors } from '../theme/tokens';

export interface Track {
  id: string;
  title: string;
  artist: string;
  artistId: string;
  album: string;
  genre: string;
  durationSec: number;
  image: string;
  plays: string;
  lyrics: string[];
  file_id?: string;
  file_unique_id?: string;
  created_at?: string;
}

export interface ArtistRelease {
  id: string;
  title: string;
  sub: string;
  image: string;
  trackId: string;
}

export interface ArtistProfile {
  id: string;
  name: string;
  monthlyListeners: string;
  verified: boolean;
  heroImage: string;
  avatarImage: string;
  bio: string;
  popularTrackIds: string[];
  albums: ArtistRelease[];
  singles: ArtistRelease[];
}

export interface PlaylistCard {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  category: 'music' | 'podcasts';
  isLikedSongs?: boolean;
  trackIds: string[];
}

export interface PodcastShow {
  id: string;
  title: string;
  host: string;
  episodeTitle: string;
  duration: string;
  image: string;
  trackId: string;
}

export interface LibraryItem {
  id: string;
  name: string;
  subtitle: string;
  type: 'playlist' | 'artist' | 'album';
  downloaded: boolean;
  pinned?: boolean;
  recentOrder: number;
  image?: string;
  isLikedSongs?: boolean;
  artistId?: string;
  trackIds?: string[];
}

export interface BrowseCategory {
  id: string;
  title: string;
  color: string;
  image: string;
  genres: string[];
}

export interface AudioDevice {
  id: string;
  name: string;
  type: 'phone' | 'earbuds' | 'speaker' | 'car';
  detail: string;
}

export const IMAGES = {
  profile:
    'https://lh3.googleusercontent.com/aida/ALJJyrDmr3Be7d-YCpLDN99xelWN4ncufEVMz10p7h50TiNZIPeVFHddGlq0kKJhGqwJl8Xojkbv2ZccwTQ2Qgl9bRiIbjYOdCUtaOu98QWEKo9S6oz1DySbfSPVpSJjgs3jP-scQPYX17O_OVj2H-buU8fGbmb4biiLgWcjUxQAk-72ZXS0spDDZzcktBfqS1ygs8B9zjeIn1f2HPPBqtmp4FGjQPDVIcTPBTcyT5F9sGYsVfeMDPYn',
  midnightEchoes:
    'https://lh3.googleusercontent.com/aida/ALJJyrBo6x17YVWZM8I_bgPCR1Afl3PltNsWMTXNfTzVuq086FNER08fZ3VToP350Fe3MzxjBBI-GQ9IWc0Ou7yeRxXqhFUEyl4sB7J3JONEuxYvH8CD1D_3pP5QS_onvuV99Sz38h8BuTE2mo8j4fM88U_FoQPV1NEskoI-7VadybkRQSgGvRFHsCgudaBphXPoALTTOf8I8OEY6rhCs82dyuztg8GvJO4cksqVZuaorTlk-86kbfJwDRlVNZ2xowQNVA',
  lofiRain:
    'https://lh3.googleusercontent.com/aida/ALJJyrAoQE7l456H97PJj6MDD8GTsD2V3LgWaxlnJv6v_UASwsQu5WxhYYEdq15rToob380oTYdfjrwQlj41g_z6kj57PEUstZY-bX-KS5lYDsNV3RyktI_xN2bsVAI8a1hBM00Ho8MKqd9FDwRDXalPXcEjIbTImu62UEmfTG_qq5iWiOxlfDFpmxxSOyqeN4zGjuSyKAEFaQ6qh9WnaZxud0ScKLeT7KhgozWSGbYShddtKay5RezO989k2w',
  velvetHorizon:
    'https://lh3.googleusercontent.com/aida/ALJJyrCwJ0T5_ATB2ykL4x7vT8TW2k5IGcE6X87uOE_6e7tbLUmbZQWMMDX5vQxqnKvDt46ZLkQtYSrhJsN1n8FJhMC2ymis4AzhfwP1y0tSGb-5cWV8exB9yW4rFyRJhfWjDM156aoVTO4LH64lusDGnH5yspUGpvKz1xTrIVQA_iYz-H6qMqIfbJuoOs5fk8J57MJlmQr65vW1fRMlOkyl8G4J5ti2AVvx_n2OMw3fIVonSTu_DpA89C4zF88I74m4DA',
  tamilAcoustic:
    'https://lh3.googleusercontent.com/aida/ALJJyrCs0HI5m2u7578cyGf68LHEKL1qa2vhW1nZsIYiM7P_e00OAJ4Cv07UF-CB25mRu6-CB9V9ZD4Q3C9JBH_Iwzac6hJZ94O6-QuNpik-KL8ilymQn-gQK2_GMCQ1h3SyHN7WfAv9NHobxR9figGvsqFjhUFNnhy6xLrFffdV8CMXdAutl7J4jCo2d7--yhu-nJccwBpiz7McFpNIGKkywZFKOLn0Wqo95SRoWdNq2ZL9T6KfGu1CvdMFk1za2g',
  crimsonTide:
    'https://lh3.googleusercontent.com/aida/ALJJyrBH_WrTRp-ekax2X6pMPhNfEGh8yKfkJiTsZIOI_TfzgSneP5uVkHCoVK38LPXqASd17Kpi5Wcr6acc6-GI2j0isu9erJ0dfnz_8NPEv7YjCAq37GuSAnfBmgXSD8Knr9tkc53u625ln2Z5P1bpAIqnpSvY_iiuoYvEOBxg42sk2YH1TheFycWsTbDWObWb0WhKH43QdP1PYpIDoc4eSKmu2LryLE7CJfNBCt242LPPPXaHDuvV2jAKWTxj_xo',
  releaseRadar:
    'https://lh3.googleusercontent.com/aida/ALJJyrCjkexe75yZKz03MeF1kNpmJtMkGeHGREKnl8BX5ErMBRgbthXYaaba-H_BB9so7jaP87kUxWQCzh1WEJ6e79sUHbwkQSJdxAioFdG5DvPgUFoR47TKH2PdVaGfP12cgzsoF5aLcNmhm8kI8vhiQiELMzQ0vfQCJ9ko3T5_IqcggdTfRxNKs9rs_ZOwfZtIJNsJZQfnbwnpOmkqodcSEzERyl86rzpDob_whcmrSQ0TdG0V4Mw42LnMN2cjf14',
  midnightJazz:
    'https://lh3.googleusercontent.com/aida/ALJJyrC_Oe_n0t3zkVZxYnbGrIl_GtDSAu-LdPDBBI3Z9hrDRFoFpVWesg62oHll_K-5frBvPhrA-myMgdr6DaAsitzWsCnZl4T2g3QlZb1vL4KVoZ1wsvj24b6ZZ7r4KRVi70cGqA_lgjWzz63ZyKplEmA_aDn2ZbwJyKZh3-zGmbyVELXzysEnjsj9ADG48Hx_HYPLh6lf7MQyoroYvQIBG4OV8Pd1ATN-TnOh8Zx-IWL0yy39I0Um3lfinSw',
  kairoBliss:
    'https://lh3.googleusercontent.com/aida/ALJJyrACDaF-JloR-EZiuRgazE7gX7JEEBguJyRcS25RnC7g2H8IElwn6QBh6Eh-9T4ujD3hwe6gft2R-MHUjLZ6FigOaj-T7_OiYaslOMy6HpzahPNBI5gPIyanjLhMcuxjAssNXa7blDvEMlAjR_J_2PZ9h63l-phhcDN4dmzZhs9WdcypTtxhpDAIrcxCNlLWXtSpnPCluZHXaeENXMVtCwLA4qkM4-n7XUZfwyhsOcBxEjDG-INd31SM32UNuQ',
  kairoHero:
    'https://lh3.googleusercontent.com/aida/ALJJyrAS_dJsyFnczI8bSXzkOCxSrnk6uZzZQv51lkQPYA64AciAl-yRH_6YqBj3_7HxoTGClX_kETAUokevh9yOiHDyWfkuqFjPolDJ11oX48kAN60RC0ZxY3_gqUlJLW3DLo4g4YxDG-ltgIZ6UWqU_fkdGc9p5aAx3osvNQl433mkhMh3xYe9D1R_ZrKLMYc_454cCc0a9kNn6tvWSLa78K9WdxY-p9ko61xSaAMfgKI6V2k9DuteTvYGKLkL6A',
  ariaVance:
    'https://lh3.googleusercontent.com/aida/ALJJyrD-V_VQb2Eaq1MvRYI6XhALaPhgdBN4dTURP_BS3Lz4YzhRH78ZtjcfZbyEfpJzM-9QVXdpIS6L3PqLNM3NjwnSBqaj_sUqXC5x7HbZUGexhG4qtWKw_5Qh9_crumJ2dckg-JQcbp6SicpsgUXDavCRuuq0QbOZYdJSr85yDravRfO1PsvylRHxld8BSWGg-slzWlEJSfmAqL51LVFz6Voko22a1V7EBcfDTgBMfQHJLeLLtrijrazP1qog-A',
  vikramSen:
    'https://lh3.googleusercontent.com/aida/ALJJyrDu0TaLbcby6xs0YM3fqlcPVfB2OAEC-Zss0vgAHf6OPcihrI491cxmTCTPZX4a1QmIDR98rkf5Od4jaY1mrQYUlAtIz_96VDFRG8f7E2fyfJKvJ9dhaSlm6X_3Tmbj-uNM7aRy6Fh2jSq7a0K197mgDhfdSdRiBkbjeMlfqPH6VoXI2H4yQsgCt7MQ6MY1oyOd-u1_vUl220oORExpt1bd1FHqDztUgjEdZU8PmZUbcRGRINImAHlzXFhi6w',
};

export const TRACKS: Track[] = [
  {
    id: 't1',
    title: 'Midnight Echoes',
    artist: 'Kairo Bliss',
    artistId: 'kairo-bliss',
    album: 'Late Night Synth',
    genre: 'English',
    durationSec: 222,
    image: IMAGES.midnightEchoes,
    plays: '418,920,114',
    lyrics: [
      'Neon reflections on the avenue',
      'Chasing the rhythm till the morning comes',
      'Static hums softly through the midnight air',
      'Every heartbeat syncing with the bassline',
      'City lights blur beneath the velvet sky',
      'Hold onto the echo as the night rolls by',
    ],
  },
  {
    id: 't2',
    title: 'Velvet Horizon',
    artist: 'Aria Vance',
    artistId: 'aria-vance',
    album: 'Velvet Horizon',
    genre: 'Pop',
    durationSec: 204,
    image: IMAGES.velvetHorizon,
    plays: '294,105,882',
    lyrics: [
      'Gold dust settling on the ocean floor',
      'We kept the melody behind the door',
      'Drifting slowly past the twilight line',
      'Every note feels suspended in time',
    ],
  },
  {
    id: 't3',
    title: 'Rain Over Shibuya',
    artist: 'Kairo Bliss',
    artistId: 'kairo-bliss',
    album: 'Tokyo Rain EP',
    genre: 'Lo-fi',
    durationSec: 185,
    image: IMAGES.lofiRain,
    plays: '142,310,400',
    lyrics: [
      'Umbrellas bloom across the crossing street',
      'Warm vinyl crackle underneath my feet',
      'Soft piano keys against the windowpane',
      'Finding quiet peace inside the pouring rain',
    ],
  },
  {
    id: 't4',
    title: 'Crimson Tide',
    artist: 'The Echoes',
    artistId: 'the-echoes',
    album: 'Crimson Tide',
    genre: 'Rock',
    durationSec: 238,
    image: IMAGES.crimsonTide,
    plays: '183,440,510',
    lyrics: [
      'Thunder rolling off the western ridge',
      'Headlights burning on the iron bridge',
      'Turn the amp up till the rafters shake',
      'Every shadow bends before we break',
    ],
  },
  {
    id: 't5',
    title: 'Kaveri Breeze',
    artist: 'Vikram Sen',
    artistId: 'vikram-sen',
    album: 'Tamil Acoustic',
    genre: 'Tamil',
    durationSec: 249,
    image: IMAGES.tamilAcoustic,
    plays: '112,870,004',
    lyrics: [
      'Morning mist across the river bend',
      'Strings of acoustic warmth that never end',
      'Banyan shadows dancing in the breeze',
      'Timeless melodies beneath the trees',
    ],
  },
  {
    id: 't6',
    title: 'Acoustic Dawn',
    artist: 'Aria Vance',
    artistId: 'aria-vance',
    album: 'Release Radar',
    genre: 'Classical',
    durationSec: 196,
    image: IMAGES.releaseRadar,
    plays: '96,420,810',
    lyrics: [
      'First pale glimmer on the bedroom wall',
      'Distant sparrows answering the call',
      'Gentle arpeggios wake the quiet room',
      'Daylight rising through the fading gloom',
    ],
  },
  {
    id: 't7',
    title: 'Blue Note Reverie',
    artist: 'Vikram Sen',
    artistId: 'vikram-sen',
    album: 'Midnight Jazz',
    genre: 'Jazz',
    durationSec: 264,
    image: IMAGES.midnightJazz,
    plays: '74,115,320',
    lyrics: [
      'Brass and velvet in a smoky room',
      'Upright basslines chasing out the gloom',
      'Quarter notes drifting past the candle flame',
      'Every midnight solo feels the same',
    ],
  },
  {
    id: 't8',
    title: 'Neon Pulse',
    artist: 'Kairo Bliss',
    artistId: 'kairo-bliss',
    album: 'Midnight Echoes',
    genre: 'Hip-Hop',
    durationSec: 212,
    image: IMAGES.kairoBliss,
    plays: '294,105,882',
    lyrics: [
      '808s knocking through the concrete floor',
      'Synth arpeggios behind the studio door',
      'Midnight frequency locked on the dial',
      'Running through the skyline mile by mile',
    ],
  },
  {
    id: 't9',
    title: 'Monsoon Letters',
    artist: 'Vikram Sen',
    artistId: 'vikram-sen',
    album: 'Chennai Essentials',
    genre: 'Hindi',
    durationSec: 230,
    image: IMAGES.vikramSen,
    plays: '158,390,210',
    lyrics: [
      'Paper boats sailing down the evening street',
      'Tablas echoing a distant heartbeat',
      'Ink and raindrop memories remain',
      'Singing softly through the monsoon rain',
    ],
  },
  {
    id: 't10',
    title: 'Soundscapes Weekly Ep. 42',
    artist: 'Music Vault Originals',
    artistId: 'aria-vance',
    album: 'Soundscapes Podcast',
    genre: 'Podcasts',
    durationSec: 1420,
    image: IMAGES.ariaVance,
    plays: '1,240,000',
    lyrics: [
      'Welcome back to Soundscapes Weekly.',
      'Today we explore how analog synths shaped modern lo-fi production.',
      'Featuring interviews with Kairo Bliss and Aria Vance.',
    ],
  },
];

export const ARTISTS: Record<string, ArtistProfile> = {
  'kairo-bliss': {
    id: 'kairo-bliss',
    name: 'Kairo Bliss',
    monthlyListeners: '42.8M monthly listeners',
    verified: true,
    heroImage: IMAGES.kairoHero,
    avatarImage: IMAGES.kairoBliss,
    bio: 'Blending analog synthwave, nocturnal R&B, and lo-fi textures into cinematic midnight soundtracks.',
    popularTrackIds: ['t1', 't8', 't3', 't4'],
    albums: [
      { id: 'ka1', title: 'Midnight Echoes', sub: '2025 • Album', image: IMAGES.midnightEchoes, trackId: 't1' },
      { id: 'ka2', title: 'Velvet Horizon', sub: '2023 • Album', image: IMAGES.velvetHorizon, trackId: 't2' },
      { id: 'ka3', title: 'Crimson Tide', sub: '2021 • Album', image: IMAGES.crimsonTide, trackId: 't4' },
    ],
    singles: [
      { id: 'ks1', title: 'Tokyo Rain', sub: '2026 • EP', image: IMAGES.lofiRain, trackId: 't3' },
      { id: 'ks2', title: 'Blue Hour', sub: '2024 • Single', image: IMAGES.midnightJazz, trackId: 't7' },
    ],
  },
  'aria-vance': {
    id: 'aria-vance',
    name: 'Aria Vance',
    monthlyListeners: '28.4M monthly listeners',
    verified: true,
    heroImage: IMAGES.ariaVance,
    avatarImage: IMAGES.ariaVance,
    bio: 'Dream-pop vocalist and producer crafting luminous harmonies and acoustic minimalism.',
    popularTrackIds: ['t2', 't6', 't1', 't10'],
    albums: [
      { id: 'aa1', title: 'Velvet Horizon', sub: '2025 • Album', image: IMAGES.velvetHorizon, trackId: 't2' },
      { id: 'aa2', title: 'Acoustic Dawn', sub: '2024 • Album', image: IMAGES.releaseRadar, trackId: 't6' },
    ],
    singles: [
      { id: 'as1', title: 'Soundscapes Live', sub: '2026 • EP', image: IMAGES.ariaVance, trackId: 't10' },
    ],
  },
  'vikram-sen': {
    id: 'vikram-sen',
    name: 'Vikram Sen',
    monthlyListeners: '19.1M monthly listeners',
    verified: true,
    heroImage: IMAGES.vikramSen,
    avatarImage: IMAGES.vikramSen,
    bio: 'Composer bridging South Indian acoustic traditions, jazz improvisation, and cinematic scores.',
    popularTrackIds: ['t5', 't9', 't7', 't6'],
    albums: [
      { id: 'va1', title: 'Tamil Acoustic', sub: '2025 • Album', image: IMAGES.tamilAcoustic, trackId: 't5' },
      { id: 'va2', title: 'Chennai Essentials', sub: '2023 • Album', image: IMAGES.vikramSen, trackId: 't9' },
    ],
    singles: [
      { id: 'vs1', title: 'Blue Note Reverie', sub: '2025 • Single', image: IMAGES.midnightJazz, trackId: 't7' },
    ],
  },
  'the-echoes': {
    id: 'the-echoes',
    name: 'The Echoes',
    monthlyListeners: '15.6M monthly listeners',
    verified: true,
    heroImage: IMAGES.crimsonTide,
    avatarImage: IMAGES.crimsonTide,
    bio: 'Alternative indie-rock quartet known for driving guitars and arena anthems.',
    popularTrackIds: ['t4', 't1', 't2', 't8'],
    albums: [
      { id: 'ea1', title: 'Crimson Tide', sub: '2024 • Album', image: IMAGES.crimsonTide, trackId: 't4' },
    ],
    singles: [
      { id: 'es1', title: 'Midnight Echoes (Remix)', sub: '2025 • Single', image: IMAGES.midnightEchoes, trackId: 't1' },
    ],
  },
};

export const QUICK_ACCESS_ITEMS: PlaylistCard[] = [
  { id: 'qa1', title: 'Liked Songs', subtitle: '142 songs', image: IMAGES.midnightEchoes, category: 'music', isLikedSongs: true, trackIds: ['t1', 't2', 't3', 't5'] },
  { id: 'qa2', title: 'Midnight Echoes', subtitle: 'Kairo Bliss', image: IMAGES.midnightEchoes, category: 'music', trackIds: ['t1', 't8', 't3'] },
  { id: 'qa3', title: 'Lo-Fi Rain', subtitle: 'Playlist', image: IMAGES.lofiRain, category: 'music', trackIds: ['t3', 't6', 't1'] },
  { id: 'qa4', title: 'Velvet Horizon', subtitle: 'Aria Vance', image: IMAGES.velvetHorizon, category: 'music', trackIds: ['t2', 't6'] },
  { id: 'qa5', title: 'Tamil Acoustic', subtitle: 'Playlist', image: IMAGES.tamilAcoustic, category: 'music', trackIds: ['t5', 't9', 't7'] },
  { id: 'qa6', title: 'Crimson Tide', subtitle: 'The Echoes', image: IMAGES.crimsonTide, category: 'music', trackIds: ['t4', 't8'] },
];

export const MADE_FOR_YOU: PlaylistCard[] = [
  { id: 'mfy1', title: 'Daily Mix 1', subtitle: 'Kairo Bliss, Aria Vance and more', image: IMAGES.midnightEchoes, category: 'music', trackIds: ['t1', 't2', 't8'] },
  { id: 'mfy2', title: 'Discover Weekly', subtitle: 'Your weekly mixtape of fresh music', image: IMAGES.velvetHorizon, category: 'music', trackIds: ['t2', 't6', 't7'] },
  { id: 'mfy3', title: 'Release Radar', subtitle: 'Catch all the latest music from artists', image: IMAGES.releaseRadar, category: 'music', trackIds: ['t6', 't3', 't9'] },
];

export const RECENTLY_PLAYED_PLAYLISTS: PlaylistCard[] = [
  { id: 'rp1', title: 'Late Night Synth', subtitle: 'Playlist • 48 songs', image: IMAGES.lofiRain, category: 'music', trackIds: ['t1', 't3', 't8'] },
  { id: 'rp2', title: 'Midnight Jazz', subtitle: 'Playlist • 32 songs', image: IMAGES.midnightJazz, category: 'music', trackIds: ['t7', 't5', 't6'] },
  { id: 'rp3', title: 'Chennai Essentials', subtitle: 'Playlist • 55 songs', image: IMAGES.tamilAcoustic, category: 'music', trackIds: ['t5', 't9', 't6'] },
];

export const TRENDING_MUSIC: PlaylistCard[] = [
  { id: 'tm1', title: 'Crimson Tide', subtitle: 'The Echoes', image: IMAGES.crimsonTide, category: 'music', trackIds: ['t4', 't1'] },
  { id: 'tm2', title: 'Velvet Horizon', subtitle: 'Aria Vance', image: IMAGES.velvetHorizon, category: 'music', trackIds: ['t2', 't6'] },
  { id: 'tm3', title: 'Midnight Echoes', subtitle: 'Kairo Bliss', image: IMAGES.midnightEchoes, category: 'music', trackIds: ['t1', 't8'] },
];

export const PODCAST_SHOWS: PodcastShow[] = [
  {
    id: 'pod1',
    title: 'Soundscapes Weekly',
    host: 'Music Vault Originals',
    episodeTitle: 'Ep. 42: Analog Synths & Lo-Fi Textures',
    duration: '23 min',
    image: IMAGES.ariaVance,
    trackId: 't10',
  },
  {
    id: 'pod2',
    title: 'Behind the Mix',
    host: 'Kairo Bliss & Guests',
    episodeTitle: 'Ep. 18: Recording Midnight Echoes',
    duration: '34 min',
    image: IMAGES.kairoBliss,
    trackId: 't1',
  },
  {
    id: 'pod3',
    title: 'Raga & Rhythm',
    host: 'Vikram Sen',
    episodeTitle: 'Ep. 09: Acoustic Storytelling in Chennai',
    duration: '28 min',
    image: IMAGES.vikramSen,
    trackId: 't5',
  },
];

export const BROWSE_CATEGORIES: BrowseCategory[] = [
  { id: 'c1', title: 'Pop', color: colors.catPop, image: IMAGES.velvetHorizon, genres: ['Pop'] },
  { id: 'c2', title: 'Hip-Hop', color: colors.catHiphop, image: IMAGES.kairoBliss, genres: ['Hip-Hop'] },
  { id: 'c3', title: 'Rock', color: colors.catRock, image: IMAGES.crimsonTide, genres: ['Rock'] },
  { id: 'c4', title: 'Classical', color: colors.catClassical, image: IMAGES.releaseRadar, genres: ['Classical'] },
  { id: 'c5', title: 'Tamil', color: colors.catTamil, image: IMAGES.tamilAcoustic, genres: ['Tamil'] },
  { id: 'c6', title: 'English', color: colors.catEnglish, image: IMAGES.midnightEchoes, genres: ['English'] },
  { id: 'c7', title: 'Hindi', color: colors.catHindi, image: IMAGES.vikramSen, genres: ['Hindi'] },
  { id: 'c8', title: 'Lo-fi', color: colors.catLofi, image: IMAGES.lofiRain, genres: ['Lo-fi'] },
  { id: 'c9', title: 'Jazz', color: colors.catJazz, image: IMAGES.midnightJazz, genres: ['Jazz'] },
  { id: 'c10', title: 'Podcasts', color: colors.catPodcasts, image: IMAGES.ariaVance, genres: ['Podcasts'] },
];

export const INITIAL_LIBRARY_ITEMS: LibraryItem[] = [
  { id: 'lib1', name: 'Liked Songs', subtitle: 'Playlist • 4 songs', type: 'playlist', downloaded: true, pinned: true, recentOrder: 1, isLikedSongs: true, trackIds: ['t1', 't2', 't3', 't5'] },
  { id: 'lib2', name: 'Kairo Bliss', subtitle: 'Artist', type: 'artist', downloaded: false, recentOrder: 2, image: IMAGES.kairoBliss, artistId: 'kairo-bliss' },
  { id: 'lib3', name: 'Midnight Echoes', subtitle: 'Album • Kairo Bliss', type: 'album', downloaded: true, recentOrder: 3, image: IMAGES.midnightEchoes, trackIds: ['t1', 't8', 't3'] },
  { id: 'lib4', name: 'Lo-Fi Rain', subtitle: 'Playlist • Music Vault', type: 'playlist', downloaded: true, recentOrder: 4, image: IMAGES.lofiRain, trackIds: ['t3', 't6'] },
  { id: 'lib5', name: 'Aria Vance', subtitle: 'Artist', type: 'artist', downloaded: false, recentOrder: 5, image: IMAGES.ariaVance, artistId: 'aria-vance' },
  { id: 'lib6', name: 'Velvet Horizon', subtitle: 'Album • Aria Vance', type: 'album', downloaded: false, recentOrder: 6, image: IMAGES.velvetHorizon, trackIds: ['t2', 't6'] },
  { id: 'lib7', name: 'Vikram Sen', subtitle: 'Artist', type: 'artist', downloaded: false, recentOrder: 7, image: IMAGES.vikramSen, artistId: 'vikram-sen' },
];

export const AUDIO_DEVICES: AudioDevice[] = [
  { id: 'dev1', name: 'Pixel Buds Pro', type: 'earbuds', detail: 'Bluetooth • Connected' },
  { id: 'dev2', name: 'This Phone', type: 'phone', detail: 'Device Speaker' },
  { id: 'dev3', name: 'Living Room Studio', type: 'speaker', detail: 'Wi-Fi • Ready to cast' },
  { id: 'dev4', name: 'Car Audio', type: 'car', detail: 'Bluetooth • Available' },
];
