/**
 * The three sites named under each page on the home screen, all FMHY picks. FMHY's own order puts helper
 * entries first on several pages ("Status", "Enhancements"), so the names are chosen here. A name that
 * upstream drops is filled from FMHY's order at build time.
 */
export const FEATURED: Record<string, readonly string[]> = {
  video: ["Movy", "Cinejoy", "PopcornMovies"],
  audio: ["YouTube Music", "Monochrome", "SoundCloud"],
  reading: ["Anna's Archive", "Z-Library", "Library Genesis"],
  educational: ["Khan Academy", "edX", "Documentary+"],
  "non-english": ["EgyDead", "WitAnime", "BiliBili"],
  gaming: ["CS.RIN.RU", "SteamRIP", "AnkerGames"],
  "gaming-tools": ["Playnite", "HowLongToBeat", "Moonlight"],
  ai: ["DeepSeek", "Google AI Studio", "Open WebUI"],
  "developer-tools": ["StackOverflow", "DevDocs", "DevToys"],
  "image-tools": ["Photopea", "GIMP", "Upscayl"],
  "video-tools": ["OBS Studio", "HandBrake", "Shutter Encoder"],
  "text-tools": ["TextFixer", "PrivateBin", "GitHub Gists"],
  "file-tools": ["JDownloader", "NanaZip", "File Converter"],
  privacy: ["uBlock Origin", "SponsorBlock", "AdGuard"],
  "internet-tools": ["Bitwarden", "KeePassXC", "Bypass Paywalls Clean"],
  "social-media-tools": ["LibRedirect", "Vencord", "SocialBlade"],
  mobile: ["F-Droid", "Mobilism", "Droid-ify"],
  "linux-macos": ["ArchWiki", "DistroChooser", "Bottles"],
  "system-tools": ["PowerToys", "Sysinternals", "Bulk Crap Uninstaller"],
  downloading: ["AlternativeTo", "FluentStore", "LRepacks"],
  torrenting: ["qBittorrent", "Knaben", "RuTracker"],
  misc: ["IsThereAnyDeal", "r/InternetIsBeautiful", "r/PiratedGames Megathread"],
  storage: ["draw.io", "RAWGraphs", "Quad9"],
};
