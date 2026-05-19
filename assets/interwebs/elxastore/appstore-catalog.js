// =======================================
// ELXASTORE APP CATALOG — Data Only
// =======================================
// To add a new app:
// 1. Push a new entry to window.ELXASTORE_CATALOG (or add to array below)
// 2. Each entry needs: id, name, description, shortDesc, price, priceDisplay,
//    icon (MDI class), author, version, rating, reviewCount, category, tags,
//    features, installerData
// 3. The installerData.gameData.type must match a case in SimpleGame or
//    a registered program launcher in installer-service.js
// =======================================

window.ELXASTORE_CATALOG = [
    // ============================================
    //  SnakeTunes — Music Player
    // ============================================
    {
        id: 'snaketunes',
        name: 'SnakeTunes',
        description: 'The ultimate music player for Snakesia! Browse the SnakeTunes Store to purchase songs and albums from your favorite soundtracks. Build your personal library, create playlists, and enjoy crystal-clear MIDI playback right from your desktop. Published by SnakeBite Entertainment.',
        shortDesc: 'Buy, collect, and play your favorite music.',
        price: 2.995,
        priceDisplay: '5.99 snakes',
        icon: 'mdi-music',
        author: 'SnakeBite Entertainment',
        version: '1.0',
        rating: 4.7,
        reviewCount: 2841,
        category: 'Entertainment',
        tags: ['Music', 'Player', 'Store', 'Playlists', 'MIDI'],
        heroColor: '#c62828',
        features: [
            'Browse and purchase from 12 albums with 430+ tracks',
            'Buy individual songs or full albums at a discount',
            'Build and manage custom playlists',
            'Now Playing bar with playback controls',
            'Crystal-clear soundfont MIDI playback'
        ],
        screenshots: [],
        reviews: [
            { author: 'Remi', rating: 5, text: 'Finally I can listen to music on my computer!! The FF7 soundtrack is amazing.', helpful: 127 },
            { author: 'Mrs. Snake-e', rating: 4, text: 'Very nice app. I wish there were more albums from Snakesian artists though.', helpful: 84 },
            { author: 'Sal', rating: 5, text: 'One Winged Angel on repeat all day. 10/10 would buy again.', helpful: 203 }
        ],
        installerData: {
            id: 'snaketunes',
            name: 'SnakeTunes',
            description: 'Music player and store by SnakeBite Entertainment',
            icon: 'mdi-music',
            version: '1.0',
            author: 'SnakeBite Entertainment',
            source: 'elxastore',
            gameData: { type: 'snaketunes' }
        }
    },
    // ============================================
    //  ElxaCalendar — Desktop Calendar App
    // ============================================
    {
        id: 'elxacalendar',
        name: 'ElxaCalendar',
        description: 'A beautiful calendar app for organizing your life in Snakesia! Switch between Month, Week, and Day views. Create events with color-coded categories like School, Fun, Family, Sports, and Friends. Click any time slot to quickly add an event, and see your whole schedule at a glance. Published by ElxaCorp Software.',
        shortDesc: 'Plan your days with a beautiful calendar.',
        price: 1.995,
        priceDisplay: '3.99 snakes',
        icon: 'mdi-calendar-month',
        author: 'ElxaCorp Software',
        version: '1.0',
        rating: 4.9,
        reviewCount: 1847,
        category: 'Productivity',
        tags: ['Calendar', 'Planner', 'Schedule', 'Events', 'Organizer'],
        heroColor: '#1565c0',
        features: [
            'Month, Week, and Day views with smooth navigation',
            '6 color-coded categories: School, Fun, Family, Sports, Friends, Other',
            'Click any time slot to quickly create events',
            'All-day events for holidays and special occasions',
            'Mini-month navigator and category filters in sidebar',
            'Red "now" line shows current time in Week and Day views'
        ],
        screenshots: [],
        reviews: [
            { author: 'Remi', rating: 5, text: 'Finally I can keep track of all my stuff! The week view is so cool.', helpful: 156 },
            { author: 'Rita', rating: 5, text: 'I love the color categories. Everything looks so organized and pretty!', helpful: 112 },
            { author: 'Mrs. Snake-e', rating: 5, text: 'Very useful for keeping the family schedule. The day view is wonderful.', helpful: 89 }
        ],
        installerData: {
            id: 'elxacalendar',
            name: 'ElxaCalendar',
            description: 'Calendar app by ElxaCorp Software',
            icon: 'mdi-calendar-month',
            version: '1.0',
            author: 'ElxaCorp Software',
            source: 'elxastore',
            gameData: { type: 'elxacalendar' }
        }
    },
    // ============================================
    //  Pixel Studio — Pixel Art Editor
    // ============================================
    {
        id: 'pixel-studio',
        name: 'Pixel Studio',
        description: 'A powerful pixel art editor right on your desktop! Draw with precision tools, work with multiple layers, choose from 10+ curated color palettes (PICO-8, NES, GameBoy, and more), and preview your art as seamless tiles. You can even set your creations as your ElxaOS wallpaper! Published by ElxaCorp Creative Labs.',
        shortDesc: 'Draw pixel art with layers, palettes, and tile preview.',
        price: 3.995,
        priceDisplay: '7.99 snakes',
        icon: 'mdi-palette',
        author: 'ElxaCorp Creative Labs',
        version: '1.0',
        rating: 4.8,
        reviewCount: 1523,
        category: 'Creative',
        tags: ['Art', 'Pixel', 'Drawing', 'Editor', 'Creative'],
        heroColor: '#6a1b9a',
        features: [
            'Full drawing toolset: pencil, eraser, fill, line, rectangle, ellipse',
            '10+ curated palettes including PICO-8, NES, GameBoy, and Endesga',
            'Up to 8 layers with opacity and visibility controls',
            'Tile preview mode — see your art repeat in real-time',
            'Set your pixel art as your ElxaOS desktop wallpaper',
            'Export as PNG at multiple scales (1x to 16x)',
            'Canvas sizes from 8x8 to 128x128'
        ],
        screenshots: [],
        reviews: [
            { author: 'Remi', rating: 5, text: 'I made a little snake sprite and set it as my wallpaper!! This is so cool.', helpful: 89 },
            { author: 'Rita', rating: 5, text: 'The PICO-8 palette is chef\'s kiss. Finally a real art tool for ElxaOS.', helpful: 156 },
            { author: 'Pato Jr.', rating: 4, text: 'Pretty good! I drew a car. The tile mode is addicting.', helpful: 42 }
        ],
        installerData: {
            id: 'pixel-studio',
            name: 'Pixel Studio',
            description: 'Pixel art editor by ElxaCorp Creative Labs',
            icon: 'mdi-palette',
            version: '1.0',
            author: 'ElxaCorp Creative Labs',
            source: 'elxastore',
            gameData: { type: 'pixel-studio' }
        }
    },
];

// ============================================
//  COMING SOON APPS — shown but not installable
// ============================================
window.ELXASTORE_COMING_SOON = [
    {
        id: 'coming_elxanotes',
        name: 'ElxaNotes Pro',
        shortDesc: 'Rich note-taking with folders, tags, and search.',
        icon: 'mdi-notebook-edit',
        category: 'Productivity',
        author: 'ElxaCorp Software',
        heroColor: '#2e7d32'
    },

];
